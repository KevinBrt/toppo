import { foldStatistic } from '@toppo-tracker/core';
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
import { and, count, eq, isNotNull, isNull, type SQL, sql } from 'drizzle-orm';
import { alias, type PgColumn } from 'drizzle-orm/pg-core';
import { defineQuery } from '../../../platform/cqrs/cqrs.ts';
import { statisticPropertyOf } from '../utils/statistic-properties.util.ts';
import { statisticScopeOf } from '../utils/statistic-scope.util.ts';

const { issueCategories, issues, priorities, projects, propertyOptions, statuses, users } = schema;
/** Whoever a person property names, as issues are grouped by it. */
const named = alias(users, 'named');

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

/** The value of the property issues are grouped by, one row for each choice of an issue. */
const CHOICE = sql`choice.value`;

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
  // An option by its name, a person by theirs; a box has none: the screen says ticked or not.
  property: {
    key: CHOICE,
    label: sql`coalesce(${propertyOptions.name}, case when ${named.deletedAt} is null then ${named.name} end)`,
    color: sql`${propertyOptions.color}`,
  },
};

const isWeekGroup = (groupBy: StatisticGroup | undefined) =>
  groupBy !== undefined && (STATISTIC_WEEK_GROUPS as readonly string[]).includes(groupBy);

/**
 * Each choice an issue has of the property it is grouped by, as text: one row for a list, a
 * person or a box, one for each choice of a multiple choice, and one of no value for none (an
 * empty multiple choice too), so that issues without it are counted. One row of nothing when no
 * property groups.
 */
function choicesOf(propertyId: string | undefined): SQL {
  if (propertyId === undefined) {
    return sql`(select null::text as value) as choice`;
  }
  const value = sql`${issues.properties} -> ${propertyId}::text`;
  const several = sql`jsonb_typeof(${value}) = 'array'`;
  return sql`lateral (
    select chosen.value from jsonb_array_elements_text(
      case when ${several} then ${value} else jsonb_build_array(${value}) end
    ) as chosen(value)
    union all
    select null where ${several} and jsonb_array_length(${value}) = 0
  ) as choice`;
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

function assigneeIs(assignee: StatisticsQuery['assignee'], callerId: string): SQL | undefined {
  if (assignee === undefined) {
    return undefined;
  }
  return assignee === 'none'
    ? isNull(issues.assigneeId)
    : eq(issues.assigneeId, assignee === 'me' ? callerId : assignee);
}

/** What the query asks of the issues themselves: their state, how far back, whose and which. */
function filtersOf(query: StatisticsQuery, callerId: string): (SQL | undefined)[] {
  const { measure, groupBy, state, days, priority, category, assignee } = query;
  // What is about closing reads issues by when they closed, the rest by when they were created.
  const byClosing = measure === 'resolutionTime' || groupBy === 'closedWeek';
  const moment = byClosing ? issues.closedAt : issues.createdAt;
  const back = days ?? (isWeekGroup(groupBy) ? STATISTIC_WEEKS_DEFAULT * 7 : undefined);
  return [
    byClosing ? isNotNull(issues.closedAt) : undefined,
    state === 'open' ? isNull(issues.closedAt) : undefined,
    state === 'closed' ? isNotNull(issues.closedAt) : undefined,
    back === undefined ? undefined : sql`${moment} >= ${startOf(back, isWeekGroup(groupBy))}`,
    priority === undefined ? undefined : eq(issues.priorityId, priority),
    category === undefined ? undefined : eq(issues.categoryId, category),
    assigneeIs(assignee, callerId),
  ];
}

/**
 * What is added up over the issues of a group, and which issues have it: the seconds they took
 * to close, or their value of a number property, those without one left out of its average.
 */
function addedUp(propertyId: string | undefined): { sum: SQL; having?: SQL } {
  if (propertyId === undefined) {
    return { sum: sql`extract(epoch from ${issues.closedAt} - ${issues.createdAt})` };
  }
  const value = sql`${issues.properties} -> ${propertyId}::text`;
  return { sum: sql`(${value})::numeric`, having: sql`jsonb_typeof(${value}) = 'number'` };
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
 * there are, how long they took to close on average, or the sum or average of a number property
 * of theirs; in one project or in all of theirs; grouped by a field, a property, the project or
 * the week when asked. Aggregated by PostgreSQL in one query, within bounds: the first groups
 * apart and the rest together, two years back at most.
 */
export const getStatistics = defineQuery({
  name: 'statistics.get',
  access: 'authenticated',
  input: statisticsQuerySchema,
  async handler({ db, actor }, query): Promise<StatisticsResponse> {
    const { measure, groupBy, projectKey, days, property, groupProperty } = query;
    const scope = await statisticScopeOf(db, actor, projectKey);
    if (property !== undefined) {
      await statisticPropertyOf(db, scope.projectId, property, 'measure');
    }
    if (groupProperty !== undefined) {
      await statisticPropertyOf(db, scope.projectId, groupProperty, 'group');
    }
    const grouping = groupBy === undefined ? undefined : GROUPINGS[groupBy];
    const { sum, having } = addedUp(property);
    const counted = await db
      .select({
        key: sql<string | null>`${grouping?.key ?? NOTHING}`.as('key'),
        label: sql<string | null>`min(${grouping?.label ?? NOTHING})`,
        color: sql<
          StatisticsResponse['groups'][number]['color']
        >`min(${grouping?.color ?? NOTHING})`,
        count: count(),
        sum: sql<number>`coalesce(sum(${sum}), 0)::float8`,
      })
      .from(issues)
      .innerJoin(projects, eq(projects.id, issues.projectId))
      .innerJoin(statuses, eq(statuses.id, issues.statusId))
      .innerJoin(priorities, eq(priorities.id, issues.priorityId))
      .innerJoin(issueCategories, eq(issueCategories.id, issues.categoryId))
      .leftJoin(users, eq(users.id, issues.assigneeId))
      .innerJoin(choicesOf(groupProperty), sql`true`)
      .leftJoin(propertyOptions, sql`${propertyOptions.id}::text = ${CHOICE}`)
      .leftJoin(named, sql`${named.id}::text = ${CHOICE}`)
      .where(and(scope.issues, having, ...filtersOf(query, actor.id)))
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
