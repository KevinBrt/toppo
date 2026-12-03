import { describe, expect, it } from 'vitest';
import { type CountedGroup, foldStatistic } from './statistics.ts';

const group = (key: string | null, count: number, sum = 0): CountedGroup => ({
  key,
  label: key,
  color: null,
  count,
  sum,
});

describe('foldStatistic', () => {
  it('answers the measure alone when nothing groups it', () => {
    expect(
      foldStatistic([group(null, 4)], { measure: 'count', grouped: false, max: 50 }),
    ).toStrictEqual({ count: 4, value: 4, groups: [], others: null });
    expect(
      foldStatistic([group(null, 4, 7200)], { measure: 'resolutionTime', grouped: false, max: 50 }),
    ).toMatchObject({ count: 4, value: 1800 });
  });

  it('has no average of no issue, and counts none as zero', () => {
    expect(foldStatistic([], { measure: 'resolutionTime', grouped: false, max: 50 })).toStrictEqual(
      { count: 0, value: null, groups: [], others: null },
    );
    expect(foldStatistic([], { measure: 'count', grouped: true, max: 50 })).toStrictEqual({
      count: 0,
      value: 0,
      groups: [],
      others: null,
    });
  });

  it('puts the largest groups first, those of one size by name, and counts the rest together', () => {
    const folded = foldStatistic(
      [group(null, 2), group('Waiting', 2), group('New', 5), group('Done', 2), group('Gone', 0)],
      { measure: 'count', grouped: true, max: 3 },
    );

    expect(folded.groups.map(({ key, value }) => [key, value])).toStrictEqual([
      ['New', 5],
      ['Done', 2],
      ['Waiting', 2],
    ]);
    // The group of no value comes after those of its size that have a name.
    expect(folded.others).toStrictEqual({ groups: 1, count: 2, value: 2 });
    expect(folded.count).toBe(11);
  });

  it('averages each group by its own issues, the rest by theirs', () => {
    const folded = foldStatistic(
      [group('ada', 2, 7200), group('grace', 1, 9000), group('alan', 3, 3000)],
      { measure: 'resolutionTime', grouped: true, max: 1 },
    );

    expect(folded.groups).toStrictEqual([
      { key: 'grace', label: 'grace', color: null, count: 1, value: 9000 },
    ]);
    expect(folded.others).toStrictEqual({ groups: 2, count: 5, value: 2040 });
    expect(folded.value).toBe(3200);
  });

  it('adds up or averages a property’s values', () => {
    const counted = [group('ada', 2, 90), group('grace', 1, 60)];

    expect(
      foldStatistic(counted, { measure: 'sum', grouped: true, max: 50 }).groups.map(
        ({ key, value }) => [key, value],
      ),
    ).toStrictEqual([
      ['ada', 90],
      ['grace', 60],
    ]);
    expect(foldStatistic(counted, { measure: 'average', grouped: true, max: 50 })).toMatchObject({
      value: 50,
      groups: [
        { key: 'grace', value: 60 },
        { key: 'ada', value: 45 },
      ],
    });
    expect(foldStatistic([], { measure: 'sum', grouped: false, max: 50 }).value).toBeNull();
  });

  it('keeps an order of its own when told, priorities by urgency', () => {
    const folded = foldStatistic([group('Urgent', 1), group('Normal', 9)], {
      measure: 'count',
      grouped: true,
      ordered: true,
      max: 50,
    });

    expect(folded.groups.map(({ key }) => key)).toStrictEqual(['Urgent', 'Normal']);
  });

  it('answers every week in order, the empty ones too', () => {
    const folded = foldStatistic([group('2026-11-16', 3), group('2026-11-30', 1)], {
      measure: 'count',
      grouped: true,
      max: 2,
      weeks: { first: '2026-11-09', last: '2026-11-30' },
    });

    expect(folded.groups.map(({ key, value }) => [key, value])).toStrictEqual([
      ['2026-11-09', 0],
      ['2026-11-16', 3],
      ['2026-11-23', 0],
      ['2026-11-30', 1],
    ]);
    expect(folded.others).toBeNull();
  });
});
