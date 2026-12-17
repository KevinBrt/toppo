import { queryOptions } from '@tanstack/react-query';
import type { StatisticProjectsQuery } from '@toppo-tracker/shared';
import { type StatisticQuery, Statistics } from '../api/statistics.api.ts';

/** Cached statistics. Keys start with `statistics`. */
export const StatisticsQueries = {
  all: ['statistics'] as const,
  get: (query: StatisticQuery) =>
    queryOptions({
      queryKey: ['statistics', 'figures', query],
      queryFn: () => Statistics.get(query),
    }),
  projects: (query: StatisticProjectsQuery) =>
    queryOptions({
      queryKey: ['statistics', 'projects', query],
      queryFn: () => Statistics.projects(query),
    }),
  fields: (projectKey: string | undefined) =>
    queryOptions({
      queryKey: ['statistics', 'fields', projectKey ?? null],
      queryFn: () => Statistics.fields(projectKey),
    }),
  dashboard: queryOptions({
    queryKey: ['statistics', 'dashboard'],
    queryFn: () => Statistics.dashboard(),
  }),
};
