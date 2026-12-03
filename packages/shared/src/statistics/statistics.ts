import { z } from 'zod';
import { PALETTE_COLORS } from '../colors.ts';
import { projectKeySchema } from '../project-key.ts';

/** What a statistic measures: how many issues, or how long they took to close on average. */
export const STATISTIC_MEASURES = ['count', 'resolutionTime'] as const;

export type StatisticMeasure = (typeof STATISTIC_MEASURES)[number];

/** What issues are grouped by: one of their fields, their project, or a week of their life. */
export const STATISTIC_GROUPS = [
  'status',
  'priority',
  'category',
  'assignee',
  'project',
  'createdWeek',
  'closedWeek',
] as const;

export type StatisticGroup = (typeof STATISTIC_GROUPS)[number];

/** The groups that are weeks: answered in order, the empty ones included. */
export const STATISTIC_WEEK_GROUPS = [
  'createdWeek',
  'closedWeek',
] as const satisfies readonly StatisticGroup[];

export const STATISTIC_STATES = ['open', 'closed', 'all'] as const;

/** At most this many groups are answered apart, the largest first: the rest are counted together. */
export const STATISTIC_GROUPS_MAX = 50;

/** How far back a statistic reads at most, and how far a statistic by week reads unless told. */
export const STATISTIC_DAYS_MAX = 730;
export const STATISTIC_WEEKS_DEFAULT = 12;

/**
 * Query of `GET /api/v1/statistics`: one measure of the issues the caller reads, in every project
 * where they see statistics or in one, grouped or not.
 */
export const statisticsQuerySchema = z.object({
  measure: z.enum(STATISTIC_MEASURES).default('count'),
  groupBy: z.enum(STATISTIC_GROUPS).optional(),
  /** One project; every project where the caller sees statistics when absent. */
  projectKey: projectKeySchema.optional(),
  state: z.enum(STATISTIC_STATES).default('all'),
  /**
   * Only what happened in these last days: issues closed since then for a resolution time or a
   * count by week of closing, created since then otherwise.
   */
  days: z.coerce.number().int().min(1).max(STATISTIC_DAYS_MAX).optional(),
});

export type StatisticsQuery = z.infer<typeof statisticsQuerySchema>;

const statisticGroupSchema = z.object({
  /** What names the group: an id, a project's key, a status's name, a week's Monday; `null` for none. */
  key: z.string().nullable(),
  /** Its name as people read it; `null` for a week, for nobody, or for someone erased. */
  label: z.string().nullable(),
  color: z.enum(PALETTE_COLORS).nullable(),
  /** Issues in the group. */
  count: z.number().int(),
  /** What is measured: the count again, or seconds from creation to closing, on average. */
  value: z.number(),
});

export type StatisticGroupRow = z.infer<typeof statisticGroupSchema>;

/** Body of `GET /api/v1/statistics`. */
export const statisticsResponseSchema = z.object({
  /** Issues measured. */
  count: z.number().int(),
  /** The measure over all of them; `null` for an average of none. */
  value: z.number().nullable(),
  /** When grouped: the largest first, weeks in order, priorities from the most urgent. */
  groups: z.array(statisticGroupSchema).max(STATISTIC_DAYS_MAX),
  /** The groups past the first ones, counted together; `null` when there are none. */
  others: z
    .object({ groups: z.number().int(), count: z.number().int(), value: z.number() })
    .nullable(),
});

export type StatisticsResponse = z.infer<typeof statisticsResponseSchema>;
