import { issueVisibilityOf } from '@toppo-tracker/core';
import { type Db, schema } from '@toppo-tracker/db';
import { and, eq, isNull, or, type SQL, sql } from 'drizzle-orm';
import type { Actor } from '../../../platform/auth/actor.ts';
import { grantedIn, resolveProject } from '../../../platform/auth/project-access.ts';
import { HttpError } from '../../../platform/http/http-error.ts';

const { issues, projects } = schema;

/** Where a statistic reads: the issues its reader may count, and the project when it is one. */
export interface StatisticScope {
  /** A condition on `issues` joined to `projects`. */
  issues: SQL;
  /** The project named; `null` for every project the reader sees statistics in. */
  projectId: string | null;
}

/** Refuses whoever sees statistics in no project: there is nothing they may count. */
export async function assertReadsStatistics(db: Pick<Db, 'select'>, actor: Actor): Promise<void> {
  const [somewhere] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(grantedIn(actor.id, ['stats.read']))
    .limit(1);
  if (!somewhere) {
    throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to do this');
  }
}

/**
 * The issues the caller reads where they see statistics: in one project, as they reach it, or in
 * every project that is not archived. Counted in the query itself: a total never tells of an
 * issue its reader may not open.
 */
export async function statisticScopeOf(
  db: Db,
  actor: Actor,
  projectKey: string | undefined,
): Promise<StatisticScope> {
  if (projectKey !== undefined) {
    const project = await resolveProject(db, actor, projectKey, 'stats.read');
    const visibility = issueVisibilityOf(project.permissions);
    const readable = and(
      eq(issues.projectId, project.id),
      visibility === 'own' ? eq(issues.reporterId, actor.id) : undefined,
      visibility === 'none' ? sql`false` : undefined,
    );
    return { issues: readable ?? sql`false`, projectId: project.id };
  }
  await assertReadsStatistics(db, actor);
  const readable = and(
    isNull(projects.archivedAt),
    grantedIn(actor.id, ['stats.read']),
    or(
      grantedIn(actor.id, ['issue.read']),
      and(eq(issues.reporterId, actor.id), grantedIn(actor.id, ['issue.read.own'])),
    ),
  );
  return { issues: readable ?? sql`false`, projectId: null };
}
