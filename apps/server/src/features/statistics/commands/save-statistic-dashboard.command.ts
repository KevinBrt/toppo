import { schema, uuidv7 } from '@toppo-tracker/db';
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
 * that project (or the instance) has. Only questions are kept, never figures. A chart sent with
 * the id it has stays the same chart, so that what shows it need not draw it anew; any other id
 * (another person's, one sent twice) makes a new one.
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
    const kept = new Map(
      (
        await tx
          .select({ id: statisticWidgets.id, createdAt: statisticWidgets.createdAt })
          .from(statisticWidgets)
          .where(eq(statisticWidgets.userId, actor.id))
      ).map(({ id, createdAt }) => [id, createdAt]),
    );
    /** The chart's own id and age, once; a new chart's otherwise. */
    const identityOf = (id: string | undefined) => {
      const createdAt = id === undefined ? undefined : kept.get(id);
      if (id === undefined || createdAt === undefined) {
        return { id: uuidv7() };
      }
      kept.delete(id);
      return { id, createdAt };
    };
    const rows: (typeof statisticWidgets.$inferInsert)[] = [];
    for (const [position, widget] of widgets.entries()) {
      const { id, title, projectKey, shape, width, height, question } = widget;
      const projectId = await pinnedTo(projectKey);
      if (question.property !== undefined) {
        await statisticPropertyOf(tx, projectId, question.property, 'measure');
      }
      if (question.groupProperty !== undefined) {
        await statisticPropertyOf(tx, projectId, question.groupProperty, 'group');
      }
      rows.push({
        ...identityOf(id),
        userId: actor.id,
        position,
        title,
        projectId,
        shape,
        width,
        height,
        question,
      });
    }
    await tx.delete(statisticWidgets).where(eq(statisticWidgets.userId, actor.id));
    if (rows.length > 0) {
      await tx.insert(statisticWidgets).values(rows);
    }
  },
});
