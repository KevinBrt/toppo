import { schema } from '@toppo-tracker/db';
import type { StatisticDashboardResponse } from '@toppo-tracker/shared';
import { asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { grantedIn } from '../../../platform/auth/project-access.ts';
import { defineQuery } from '../../../platform/cqrs/cqrs.ts';

const { projects, statisticWidgets } = schema;

/**
 * The caller's own charts, in order: none while they keep the default ones. A chart pinned to a
 * project they no longer see statistics in says so, without naming the project.
 */
export const getStatisticDashboard = defineQuery({
  name: 'statistics.getDashboard',
  access: 'authenticated',
  input: z.object({}),
  async handler({ db, actor }): Promise<StatisticDashboardResponse> {
    const rows = await db
      .select({
        id: statisticWidgets.id,
        title: statisticWidgets.title,
        shape: statisticWidgets.shape,
        width: statisticWidgets.width,
        height: statisticWidgets.height,
        question: statisticWidgets.question,
        pinned: sql<boolean>`${statisticWidgets.projectId} is not null`,
        reads: sql<boolean>`coalesce(${grantedIn(actor.id, ['stats.read'])}, false)`,
        project: { key: projects.key, name: projects.name },
      })
      .from(statisticWidgets)
      .leftJoin(projects, eq(projects.id, statisticWidgets.projectId))
      .where(eq(statisticWidgets.userId, actor.id))
      .orderBy(asc(statisticWidgets.position));
    return {
      widgets: rows.map(({ pinned, reads, project, ...widget }) => ({
        ...widget,
        project: pinned && reads ? project : null,
        lost: pinned && !reads,
      })),
    };
  },
});
