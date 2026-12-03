import {
  type StatisticsQuery,
  type StatisticsResponse,
  statisticsResponseSchema,
} from '@toppo-tracker/shared';
import { apiRequest } from '../../../shared/api/http.client.ts';

/** What the screen asks: every field optional, the server's defaults for the rest. */
export type StatisticQuery = Partial<Omit<StatisticsQuery, 'projectKey'>> & {
  projectKey?: string;
};

/** Server calls about statistics: counts and averages of the issues the caller reads. */
export const Statistics = {
  /** One measure, in a project or in every project the caller sees statistics in. */
  async get(query: StatisticQuery): Promise<StatisticsResponse> {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined) {
        params.set(name, String(value));
      }
    }
    const search = params.size > 0 ? `?${params}` : '';
    return await apiRequest(`/api/v1/statistics${search}`, { schema: statisticsResponseSchema });
  },
};
