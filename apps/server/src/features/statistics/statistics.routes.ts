import { statisticsQuerySchema, statisticsResponseSchema } from '@toppo-tracker/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from '../../platform/http/zod.ts';
import { getStatistics } from './queries/get-statistics.query.ts';

/** Counts and averages of the issues the caller reads, where they see statistics. */
export function registerStatisticsRoutes(app: FastifyInstance): void {
  app.withTypeProvider<ZodTypeProvider>().get(
    '/api/v1/statistics',
    {
      config: { access: getStatistics.access },
      schema: { querystring: statisticsQuerySchema, response: { 200: statisticsResponseSchema } },
    },
    (request) => getStatistics.execute(request.executionContext, request.query),
  );
}
