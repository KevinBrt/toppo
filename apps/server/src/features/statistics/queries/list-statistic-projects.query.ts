import { containsText, schema } from '@toppo-tracker/db';
import {
  STATISTIC_PROJECTS_MAX,
  type StatisticProjectsResponse,
  statisticProjectsQuerySchema,
} from '@toppo-tracker/shared';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { grantedIn } from '../../../platform/auth/project-access.ts';
import { defineQuery } from '../../../platform/cqrs/cqrs.ts';
import { assertReadsStatistics } from '../utils/statistic-scope.util.ts';

const { projects } = schema;

/**
 * The projects the caller sees statistics in, to choose one: those not archived, by name, searched
 * by the server and bounded (past the first ones, one searches). The project already chosen is
 * answered too, archived or out of the search, as long as they still see statistics in it.
 */
export const listStatisticProjects = defineQuery({
  name: 'statistics.listProjects',
  access: 'authenticated',
  input: statisticProjectsQuerySchema,
  async handler({ db, actor }, { search, include }): Promise<StatisticProjectsResponse> {
    await assertReadsStatistics(db, actor);
    const reads = grantedIn(actor.id, ['stats.read']);
    const found = await db
      .select({ key: projects.key, name: projects.name })
      .from(projects)
      .where(
        and(
          reads,
          isNull(projects.archivedAt),
          search ? containsText([projects.key, projects.name], search) : undefined,
        ),
      )
      .orderBy(asc(projects.name), asc(projects.key))
      .limit(STATISTIC_PROJECTS_MAX + 1);
    const listed = found.slice(0, STATISTIC_PROJECTS_MAX);
    const missing = include !== undefined && !listed.some(({ key }) => key === include);
    const included = missing
      ? await db
          .select({ key: projects.key, name: projects.name })
          .from(projects)
          .where(and(reads, eq(projects.key, include)))
      : [];
    return { projects: [...listed, ...included], more: found.length > STATISTIC_PROJECTS_MAX };
  },
});
