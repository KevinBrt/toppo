import type { ChartPoint } from '../models/chart.model.ts';

/** A ring shows this many slices at most: past them, no color tells a slice from another. */
export const SLICES_MAX = 6;

/**
 * The points of a whole, cut down to `most`: the largest keep their place, in their order, and
 * the others are added up into one last point, with those already counted together. Only for
 * figures that add up (a count, a sum), and of one series.
 */
export function foldedTo(
  points: readonly ChartPoint[],
  most: number,
  restLabel: (groups: number) => string,
): ChartPoint[] {
  if (points.length <= most) {
    return [...points];
  }
  const figureOf = ({ values }: ChartPoint) => values[0] ?? 0;
  const kept = new Set(
    points
      .filter(({ rest }) => rest === undefined)
      .toSorted((one, other) => figureOf(other) - figureOf(one))
      .slice(0, most - 1),
  );
  const folded = points.filter((point) => !kept.has(point));
  const groups = folded.reduce((sum, { rest }) => sum + (rest ?? 1), 0);
  return [
    ...points.filter((point) => kept.has(point)),
    {
      key: 'others',
      label: restLabel(groups),
      values: [folded.reduce((sum, point) => sum + figureOf(point), 0)],
      rest: groups,
    },
  ];
}
