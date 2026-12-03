import { queryOptions } from '@tanstack/react-query';
import { type StatisticQuery, Statistics } from '../api/statistics.api.ts';

/** Cached statistics. Keys start with `statistics`. */
export const StatisticsQueries = {
  all: ['statistics'] as const,
  get: (query: StatisticQuery) =>
    queryOptions({
      queryKey: ['statistics', query],
      queryFn: () => Statistics.get(query),
    }),
};
