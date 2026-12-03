import { schema } from '@toppo-tracker/db';
import { statisticDashboardRequestSchema } from '@toppo-tracker/shared';
import { eq } from 'drizzle-orm';
import { resolveProject } from '../../../platform/auth/project-access.ts';
import { defineCommand } from '../../../platform/cqrs/cqrs.ts';
import { statisticPropertyOf } from '../utils/statistic-properties.util.ts';
import { assertReadsStatistics } from '../utils/statistic-scope.util.ts';

const { statisticWidgets } = schema;

/**
 * Saves the caller's charts whole, in the order given: none brings the default charts back. Each
 * is checked as it would be asked: pinned to a project they see statistics in, on properties
 * that project (or the instance) has. Only questions are kept, never figures.
 */
export const saveStatisticDashboard = defineCommand({
  name: 'statistics.saveDashboard',
  access: 'authenticated',
  input: statisticDashboardRequestSchema,
  async handler({ tx, actor }, { widgets }): Promise<void> {
    await assertReadsStatistics(tx, actor);
    const projectIds = new Map<string, string>();
    const pinnedTo = async (projectKey: string | null) => {
      if (projectKey === null) {
        return null;
      }
      const known = projectIds.get(projectKey);
      const id = known ?? (await resolveProject(tx, actor, projectKey, 'stats.read')).id;
      projectIds.set(projectKey, id);
      return id;
    };
    const rows: (typeof statisticWidgets.$inferInsert)[] = [];
    for (const [position, { title, projectKey, shape, question }] of widgets.entries()) {
      const projectId = await pinnedTo(projectKey);
      if (question.property !== undefined) {
        await statisticPropertyOf(tx, projectId, question.property, 'measure');
      }
      if (question.groupProperty !== undefined) {
        await statisticPropertyOf(tx, projectId, question.groupProperty, 'group');
      }
      rows.push({ userId: actor.id, position, title, projectId, shape, question });
    }
    await tx.delete(statisticWidgets).where(eq(statisticWidgets.userId, actor.id));
    if (rows.length > 0) {
      await tx.insert(statisticWidgets).values(rows);
    }
  },
});
