import {
  statisticDashboardRequestSchema,
  statisticDashboardResponseSchema,
  statisticFieldsQuerySchema,
  statisticFieldsResponseSchema,
  statisticProjectsQuerySchema,
  statisticProjectsResponseSchema,
  statisticsQuerySchema,
  statisticsResponseSchema,
} from '@toppo-tracker/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ZodTypeProvider } from '../../platform/http/zod.ts';
import { saveStatisticDashboard } from './commands/save-statistic-dashboard.command.ts';
import { getStatisticDashboard } from './queries/get-statistic-dashboard.query.ts';
import { getStatisticFields } from './queries/get-statistic-fields.query.ts';
import { getStatistics } from './queries/get-statistics.query.ts';
import { listStatisticProjects } from './queries/list-statistic-projects.query.ts';

/**
 * Counts and averages of the issues the caller reads, where they see statistics; the projects and
 * fields charts may be made of; and the caller's own charts.
 */
export function registerStatisticsRoutes(app: FastifyInstance): void {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get(
    '/api/v1/statistics',
    {
      config: { access: getStatistics.access },
      schema: { querystring: statisticsQuerySchema, response: { 200: statisticsResponseSchema } },
    },
    (request) => getStatistics.execute(request.executionContext, request.query),
  );

  routes.get(
    '/api/v1/statistics/fields',
    {
      config: { access: getStatisticFields.access },
      schema: {
        querystring: statisticFieldsQuerySchema,
        response: { 200: statisticFieldsResponseSchema },
      },
    },
    (request) => getStatisticFields.execute(request.executionContext, request.query),
  );

  routes.get(
    '/api/v1/statistics/projects',
    {
      config: { access: listStatisticProjects.access },
      schema: {
        querystring: statisticProjectsQuerySchema,
        response: { 200: statisticProjectsResponseSchema },
      },
    },
    (request) => listStatisticProjects.execute(request.executionContext, request.query),
  );

  routes.get(
    '/api/v1/statistics/dashboard',
    {
      config: { access: getStatisticDashboard.access },
      schema: { response: { 200: statisticDashboardResponseSchema } },
    },
    (request) => getStatisticDashboard.execute(request.executionContext, {}),
  );

  routes.put(
    '/api/v1/statistics/dashboard',
    {
      config: { access: saveStatisticDashboard.access },
      // Answers `204 No Content`: the client refetches what it shows.
      schema: { body: statisticDashboardRequestSchema, response: { 204: z.void() } },
    },
    async (request, reply) => {
      await saveStatisticDashboard.execute(request.executionContext, request.body);
      return reply.status(204).send();
    },
  );
}
