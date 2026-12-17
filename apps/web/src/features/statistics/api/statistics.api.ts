import {
  type StatisticDashboardRequest,
  type StatisticDashboardResponse,
  type StatisticFieldsResponse,
  type StatisticProjectsQuery,
  type StatisticProjectsResponse,
  type StatisticsQuery,
  type StatisticsResponse,
  statisticDashboardResponseSchema,
  statisticFieldsResponseSchema,
  statisticProjectsResponseSchema,
  statisticsResponseSchema,
} from '@toppo-tracker/shared';
import { z } from 'zod';
import { apiRequest } from '../../../shared/api/http.client.ts';

/** What the screen asks: every field optional, the server's defaults for the rest. */
export type StatisticQuery = Partial<Omit<StatisticsQuery, 'projectKey'>> & {
  projectKey?: string;
};

const searchOf = (query: object) => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) {
      params.set(name, String(value));
    }
  }
  return params.size > 0 ? `?${params}` : '';
};

/** Server calls about statistics: counts and averages of the issues the caller reads. */
export const Statistics = {
  /** One measure, in a project or in every project the caller sees statistics in. */
  async get(query: StatisticQuery): Promise<StatisticsResponse> {
    return await apiRequest(`/api/v1/statistics${searchOf(query)}`, {
      schema: statisticsResponseSchema,
    });
  },

  /** The projects the caller sees statistics in, searched, with the one already chosen. */
  async projects(query: StatisticProjectsQuery): Promise<StatisticProjectsResponse> {
    return await apiRequest(`/api/v1/statistics/projects${searchOf(query)}`, {
      schema: statisticProjectsResponseSchema,
    });
  },

  /** What a chart may be made of, in a project or in all. */
  async fields(projectKey: string | undefined): Promise<StatisticFieldsResponse> {
    return await apiRequest(`/api/v1/statistics/fields${searchOf({ projectKey })}`, {
      schema: statisticFieldsResponseSchema,
    });
  },

  /** The caller's own charts: none while they keep the default ones. */
  async dashboard(): Promise<StatisticDashboardResponse> {
    return await apiRequest('/api/v1/statistics/dashboard', {
      schema: statisticDashboardResponseSchema,
    });
  },

  /** Saves the caller's charts whole, in order; none brings the default ones back. */
  async saveDashboard(request: StatisticDashboardRequest): Promise<null> {
    return await apiRequest('/api/v1/statistics/dashboard', {
      method: 'PUT',
      body: request,
      schema: z.null(),
    });
  },
};
