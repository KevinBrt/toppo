import { describe, expect, it } from 'vitest';
import type { ChartPoint } from '../models/chart.model.ts';
import { foldedTo } from './chart-points.util.ts';

const point = (key: string, value: number, rest?: number): ChartPoint => ({
  key,
  label: key,
  values: [value],
  ...(rest === undefined ? {} : { rest }),
});
const others = (groups: number) => `Others (${groups})`;

describe('foldedTo', () => {
  it('keeps the points that fit as they are', () => {
    const points = [point('a', 1), point('b', 5)];

    expect(foldedTo(points, 2, others)).toEqual(points);
  });

  it('keeps the largest in their order and adds the others up, last', () => {
    const points = [point('a', 1), point('b', 5), point('c', 2), point('d', 9), point('e', 3)];

    expect(foldedTo(points, 3, others)).toEqual([
      point('b', 5),
      point('d', 9),
      { key: 'others', label: 'Others (3)', values: [6], rest: 3 },
    ]);
  });

  it('counts with the others those the server already counted together', () => {
    const points = [point('a', 4), point('b', 3), point('c', 2), point('others', 50, 12)];

    // What stands for others is never kept apart, however large.
    expect(foldedTo(points, 3, others)).toEqual([
      point('a', 4),
      point('b', 3),
      { key: 'others', label: 'Others (13)', values: [52], rest: 13 },
    ]);
  });
});
