import { foldStatistic, issueVisibilityOf } from '@toppo-tracker/core';
import { type Db, schema } from '@toppo-tracker/db';
import {
  STATISTIC_GROUPS_MAX,
  STATISTIC_WEEK_GROUPS,
  STATISTIC_WEEKS_DEFAULT,
  type StatisticGroup,
  type StatisticsQuery,
  type StatisticsResponse,
  statisticsQuerySchema,
} from '@toppo-tracker/shared';
import { and, count, eq, isNotNull, isNull, or, type SQL, sql } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { Actor } from '../../../platform/auth/actor.ts';
import { grantedIn, resolveProject } from '../../../platform/auth/project-access.ts';
import { defineQuery } from '../../../platform/cqrs/cqrs.ts';
import { HttpError } from '../../../platform/http/http-error.ts';

const { issueCategories, issues, priorities, projects, statuses, users } = schema;

/** A Monday as groups are keyed, `2026-11-30`: weeks are counted in UTC, as dates are stored. */
const mondayOf = (moment: SQL | PgColumn) =>
  sql<string>`to_char(date_trunc('week', ${moment} at time zone 'UTC'), 'YYYY-MM-DD')`;

/**
 * What names a group, how it reads and its color, each one value by group: issues are grouped by
 * the key alone, so that a status of one name counts as one across projects.
 */
interface Grouping {
  key: SQL;
  label: SQL;
  color: SQL;
  /** An order of its own, where the largest first would say less. */
  order?: SQL;
}

const NOTHING = sql`null`;

const GROUPINGS: Record<StatisticGroup, Grouping> = {
  // By name: a project's own statuses are other rows than the instance's.
  status: {
    key: sql`${statuses.name}`,
    label: sql`${statuses.name}`,
    color: sql`${statuses.color}`,
  },
  priority: {
    key: sql`${priorities.id}::text`,
    label: sql`${priorities.name}`,
    color: NOTHING,
    order: sql`max(${priorities.level}) desc`,
  },
  category: {
    key: sql`${issueCategories.id}::text`,
    label: sql`${issueCategories.name}`,
    color: sql`${issueCategories.color}`,
  },
  // Nobody, and someone erased, have no name: the screen says which.
  assignee: {
    key: sql`${issues.assigneeId}::text`,
    label: sql`case when ${users.deletedAt} is null then ${users.name} end`,
    color: NOTHING,
  },
  project: {
    key: sql`${projects.key}`,
    label: sql`${projects.name}`,
    color: sql`${projects.color}`,
  },
  createdWeek: { key: mondayOf(issues.createdAt), label: NOTHING, color: NOTHING },
  closedWeek: { key: mondayOf(issues.closedAt), label: NOTHING, color: NOTHING },
};

const isWeekGroup = (groupBy: StatisticGroup | undefined) =>
  groupBy !== undefined && (STATISTIC_WEEK_GROUPS as readonly string[]).includes(groupBy);

/**
 * The issues the caller reads where they see statistics: in one project, as they reach it, or in
 * every project that is not archived. Counted in the query itself: a total never tells of an
 * issue its reader may not open.
 */
async function readableIssues(db: Db, actor: Actor, projectKey: string | undefined): Promise<SQL> {
  if (projectKey !== undefined) {
    const project = await resolveProject(db, actor, projectKey, 'stats.read');
    const visibility = issueVisibilityOf(project.permissions);
    return (
      and(
        eq(issues.projectId, project.id),
        visibility === 'own' ? eq(issues.reporterId, actor.id) : undefined,
        visibility === 'none' ? sql`false` : undefined,
      ) ?? sql`false`
    );
  }
  const [somewhere] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(grantedIn(actor.id, ['stats.read']))
    .limit(1);
  if (!somewhere) {
    throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to do this');
  }
  return (
    and(
      isNull(projects.archivedAt),
      grantedIn(actor.id, ['stats.read']),
      or(
        grantedIn(actor.id, ['issue.read']),
        and(eq(issues.reporterId, actor.id), grantedIn(actor.id, ['issue.read.own'])),
      ),
    ) ?? sql`false`
  );
}

/**
 * The moment a statistic reads back to, `days` ago: for weeks, the Monday of that week, since a
 * week is whole or left out (its last days would otherwise count for all of it).
 */
function startOf(days: number, wholeWeeks: boolean): SQL {
  const then = sql`now() - make_interval(days => ${days}::int)`;
  return wholeWeeks
    ? sql`date_trunc('week', (${then}) at time zone 'UTC') at time zone 'UTC'`
    : then;
}

/** What the query asks of the issues themselves: their state, and how far back it reads. */
function filtersOf({ measure, groupBy, state, days }: StatisticsQuery): (SQL | undefined)[] {
  // What is about closing reads issues by when they closed, the rest by when they were created.
  const byClosing = measure === 'resolutionTime' || groupBy === 'closedWeek';
  const moment = byClosing ? issues.closedAt : issues.createdAt;
  const back = days ?? (isWeekGroup(groupBy) ? STATISTIC_WEEKS_DEFAULT * 7 : undefined);
  return [
    byClosing ? isNotNull(issues.closedAt) : undefined,
    state === 'open' ? isNull(issues.closedAt) : undefined,
    state === 'closed' ? isNotNull(issues.closedAt) : undefined,
    back === undefined ? undefined : sql`${moment} >= ${startOf(back, isWeekGroup(groupBy))}`,
  ];
}

/** The first and last Mondays a statistic by week answers. */
async function weeksOf(db: Db, days: number | undefined): Promise<{ first: string; last: string }> {
  const back = days ?? STATISTIC_WEEKS_DEFAULT * 7;
  const [weeks] = await db.execute<{ first: string; last: string }>(sql`
    select ${mondayOf(sql`(now() - make_interval(days => ${back}::int))`)} as first,
      ${mondayOf(sql`now()`)} as last
  `);
  if (!weeks) {
    throw new Error('The database told no date');
  }
  return weeks;
}

/**
 * One measure of the issues the caller reads, where they see statistics (`stats.read`): how many
 * there are, or how long they took to close on average, in one project or in all of theirs,
 * grouped by a field, by project or by week when asked. Aggregated by PostgreSQL in one query,
 * within bounds: the first groups apart and the rest together, two years back at most.
 */
export const getStatistics = defineQuery({
  name: 'statistics.get',
  access: 'authenticated',
  input: statisticsQuerySchema,
  async handler({ db, actor }, query): Promise<StatisticsResponse> {
    const { measure, groupBy, projectKey, days } = query;
    const readable = await readableIssues(db, actor, projectKey);
    const grouping = groupBy === undefined ? undefined : GROUPINGS[groupBy];
    const counted = await db
      .select({
        key: sql<string | null>`${grouping?.key ?? NOTHING}`.as('key'),
        label: sql<string | null>`min(${grouping?.label ?? NOTHING})`,
        color: sql<
          StatisticsResponse['groups'][number]['color']
        >`min(${grouping?.color ?? NOTHING})`,
        count: count(),
        seconds: sql<number>`coalesce(sum(extract(epoch from ${issues.closedAt} - ${issues.createdAt})), 0)::float8`,
      })
      .from(issues)
      .innerJoin(projects, eq(projects.id, issues.projectId))
      .innerJoin(statuses, eq(statuses.id, issues.statusId))
      .innerJoin(priorities, eq(priorities.id, issues.priorityId))
      .innerJoin(issueCategories, eq(issueCategories.id, issues.categoryId))
      .leftJoin(users, eq(users.id, issues.assigneeId))
      .where(and(readable, ...filtersOf(query)))
      // By the key, first of the columns: written twice, its parameters would make it two.
      .groupBy(sql`1`)
      .orderBy(grouping?.order ?? sql`1`);
    return foldStatistic(counted, {
      measure,
      grouped: grouping !== undefined,
      max: STATISTIC_GROUPS_MAX,
      ordered: grouping?.order !== undefined,
      ...(isWeekGroup(groupBy) ? { weeks: await weeksOf(db, days) } : {}),
    });
  },
});
