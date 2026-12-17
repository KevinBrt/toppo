import { schema } from '@toppo-tracker/db';
import { type StatisticFieldsResponse, statisticFieldsQuerySchema } from '@toppo-tracker/shared';
import { asc, desc } from 'drizzle-orm';
import { resolveProject } from '../../../platform/auth/project-access.ts';
import { defineQuery } from '../../../platform/cqrs/cqrs.ts';
import { statisticProperties } from '../utils/statistic-properties.util.ts';
import { assertReadsStatistics } from '../utils/statistic-scope.util.ts';

const { issueCategories, priorities } = schema;

/**
 * What a chart may be made of, for whoever sees statistics: the properties issues are grouped by
 * or measured on (a project's when it is named, the instance's otherwise), and the priorities and
 * categories they are filtered by. Small lists, bounded by the settings.
 */
export const getStatisticFields = defineQuery({
  name: 'statistics.getFields',
  access: 'authenticated',
  input: statisticFieldsQuerySchema,
  async handler({ db, actor }, { projectKey }): Promise<StatisticFieldsResponse> {
    const project =
      projectKey === undefined ? null : await resolveProject(db, actor, projectKey, 'stats.read');
    if (!project) {
      await assertReadsStatistics(db, actor);
    }
    return {
      properties: await statisticProperties(db, project?.id ?? null),
      priorities: await db
        .select({ id: priorities.id, name: priorities.name })
        .from(priorities)
        .orderBy(desc(priorities.level)),
      categories: await db
        .select({ id: issueCategories.id, name: issueCategories.name })
        .from(issueCategories)
        .orderBy(asc(issueCategories.position), asc(issueCategories.id)),
    };
  },
});
