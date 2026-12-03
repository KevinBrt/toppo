import type {
  PaletteColor,
  StatisticGroupRow,
  StatisticMeasure,
  StatisticsResponse,
} from '@toppo-tracker/shared';

/** A group as the database counted it. */
export interface CountedGroup {
  key: string | null;
  label: string | null;
  color: PaletteColor | null;
  /** Issues in the group. */
  count: number;
  /** For a resolution time: the seconds its issues took to close, added up. */
  seconds: number;
}

const DAY_MS = 86_400_000;

const measureOf = (
  measure: StatisticMeasure,
  { count, seconds }: Pick<CountedGroup, 'count' | 'seconds'>,
) => (measure === 'count' ? count : seconds / count);

/** Every Monday from `first` to `last` (`2026-11-30`), both included. */
function mondaysBetween(first: string, last: string): string[] {
  const mondays: string[] = [];
  const end = Date.parse(last);
  for (let day = Date.parse(first); day <= end; day += 7 * DAY_MS) {
    mondays.push(new Date(day).toISOString().slice(0, 10));
  }
  return mondays;
}

/**
 * A statistic as it is answered, from the groups the database counted.
 * - `weeks`: the groups are weeks, answered in order from the first Monday to the last, those
 *   where nothing happened included, so that a chart shows them empty.
 * - `ordered`: the groups come in an order of their own (priorities by urgency), which is kept.
 * - Otherwise the largest come first, and those past `max` are counted together: a chart of
 *   hundreds of assignees says nothing.
 */
export function foldStatistic(
  counted: readonly CountedGroup[],
  options: {
    measure: StatisticMeasure;
    grouped: boolean;
    max: number;
    ordered?: boolean;
    weeks?: { first: string; last: string };
  },
): StatisticsResponse {
  const { measure } = options;
  const kept = counted.filter(({ count }) => count > 0);
  const count = kept.reduce((sum, group) => sum + group.count, 0);
  const seconds = kept.reduce((sum, group) => sum + group.seconds, 0);
  // An average of no issue is no number.
  const value = count === 0 && measure !== 'count' ? null : measureOf(measure, { count, seconds });
  const overall = { count, value };
  if (!options.grouped) {
    return { ...overall, groups: [], others: null };
  }
  const row = (group: CountedGroup): StatisticGroupRow => ({
    key: group.key,
    label: group.label,
    color: group.color,
    count: group.count,
    value: group.count === 0 ? 0 : measureOf(measure, group),
  });
  if (options.weeks) {
    const byWeek = new Map(kept.map((group) => [group.key, group]));
    return {
      ...overall,
      groups: mondaysBetween(options.weeks.first, options.weeks.last).map((monday) =>
        row(byWeek.get(monday) ?? { key: monday, label: null, color: null, count: 0, seconds: 0 }),
      ),
      others: null,
    };
  }
  const sorted = options.ordered
    ? kept
    : kept.toSorted(
        (left, right) =>
          measureOf(measure, right) - measureOf(measure, left) ||
          (left.label ?? '').localeCompare(right.label ?? ''),
      );
  const rest = sorted.slice(options.max);
  const restCount = rest.reduce((sum, group) => sum + group.count, 0);
  const restSeconds = rest.reduce((sum, group) => sum + group.seconds, 0);
  return {
    ...overall,
    groups: sorted.slice(0, options.max).map(row),
    others:
      rest.length === 0
        ? null
        : {
            groups: rest.length,
            count: restCount,
            value: measureOf(measure, { count: restCount, seconds: restSeconds }),
          },
  };
}
