import { describe, expect, it } from 'vitest';
import {
  STATISTIC_DAYS_MAX,
  STATISTIC_PROBLEMS,
  STATISTIC_WIDGET_PROBLEMS,
  STATISTIC_WIDGETS_MAX,
  statisticDashboardRequestSchema,
  statisticsQuerySchema,
  statisticWidgetDraftSchema,
} from './statistics.ts';

const PROPERTY = '01a1569b-9900-7000-8000-000000000401';

const problemsOf = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map(({ message }) => message) ?? [];

describe('statisticsQuerySchema', () => {
  it('counts every issue of every project unless told otherwise', () => {
    expect(statisticsQuerySchema.parse({})).toStrictEqual({ measure: 'count', state: 'all' });
  });

  it('reads a query as an address carries it', () => {
    const query = statisticsQuerySchema.parse({
      measure: 'sum',
      property: PROPERTY,
      groupBy: 'property',
      groupProperty: PROPERTY,
      projectKey: 'WEB',
      state: 'open',
      days: '30',
      assignee: 'me',
    });

    expect(query).toMatchObject({ days: 30, assignee: 'me', projectKey: 'WEB' });
  });

  it.each(['sum', 'average'])('wants the property a %s is taken on', (measure) => {
    expect(problemsOf(statisticsQuerySchema.safeParse({ measure }))).toEqual([
      STATISTIC_PROBLEMS.measureProperty,
    ]);
  });

  it('refuses a property no measure is taken on', () => {
    const result = statisticsQuerySchema.safeParse({ measure: 'count', property: PROPERTY });

    expect(problemsOf(result)).toEqual([STATISTIC_PROBLEMS.measureProperty]);
  });

  it('wants the property issues are grouped by, and only then', () => {
    expect(problemsOf(statisticsQuerySchema.safeParse({ groupBy: 'property' }))).toEqual([
      STATISTIC_PROBLEMS.groupProperty,
    ]);
    expect(
      problemsOf(statisticsQuerySchema.safeParse({ groupBy: 'status', groupProperty: PROPERTY })),
    ).toEqual([STATISTIC_PROBLEMS.groupProperty]);
  });

  it('reads back two years at most', () => {
    expect(statisticsQuerySchema.safeParse({ days: STATISTIC_DAYS_MAX }).success).toBe(true);
    expect(statisticsQuerySchema.safeParse({ days: STATISTIC_DAYS_MAX + 1 }).success).toBe(false);
    expect(statisticsQuerySchema.safeParse({ days: 0 }).success).toBe(false);
  });

  it('refuses an assignee that is neither a person, the caller nor nobody', () => {
    expect(statisticsQuerySchema.safeParse({ assignee: 'none' }).success).toBe(true);
    expect(statisticsQuerySchema.safeParse({ assignee: PROPERTY }).success).toBe(true);
    expect(statisticsQuerySchema.safeParse({ assignee: 'everyone' }).success).toBe(false);
  });
});

describe('statisticWidgetDraftSchema', () => {
  const draft = (shape: string, question: Record<string, unknown> = {}) => ({
    title: 'A chart',
    projectKey: null,
    shape,
    question,
  });

  it('keeps a chart with its title trimmed and its question filled in', () => {
    const kept = statisticWidgetDraftSchema.parse({
      ...draft('bars', { groupBy: 'status' }),
      title: '  By status ',
      projectKey: 'WEB',
    });

    expect(kept).toStrictEqual({
      title: 'By status',
      projectKey: 'WEB',
      shape: 'bars',
      question: { measure: 'count', state: 'all', groupBy: 'status' },
      // The size of its shape, none being given.
      width: 2,
      height: 2,
    });
  });

  it.each([
    ['number', {}],
    ['bars', { groupBy: 'assignee' }],
    ['bars', { groupBy: 'property', groupProperty: PROPERTY }],
    ['weeks', { groupBy: 'closedWeek' }],
    ['flow', { days: 84 }],
  ])('takes %s with the grouping it draws', (shape, question) => {
    expect(statisticWidgetDraftSchema.safeParse(draft(shape, question)).success).toBe(true);
  });

  it.each([
    ['number', { groupBy: 'status' }],
    ['bars', {}],
    ['bars', { groupBy: 'createdWeek' }],
    ['weeks', { groupBy: 'status' }],
    ['weeks', {}],
    ['flow', { groupBy: 'createdWeek' }],
  ])('refuses %s with a grouping it cannot draw', (shape, question) => {
    expect(problemsOf(statisticWidgetDraftSchema.safeParse(draft(shape, question)))).toEqual([
      STATISTIC_WIDGET_PROBLEMS.shapeGroup,
    ]);
  });

  it('takes the size given, within the grid, and keeps the id of the chart it is', () => {
    const sized = { ...draft('number'), id: PROPERTY, width: 4, height: 3 };

    expect(statisticWidgetDraftSchema.parse(sized)).toMatchObject({
      id: PROPERTY,
      width: 4,
      height: 3,
    });
    expect(statisticWidgetDraftSchema.parse(draft('flow', {}))).toMatchObject({
      width: 4,
      height: 2,
    });
    for (const size of [
      { width: 0 },
      { width: 5 },
      { height: 0 },
      { height: 5 },
      { height: 1.5 },
    ]) {
      expect(statisticWidgetDraftSchema.safeParse({ ...sized, ...size }).success).toBe(false);
    }
    expect(statisticWidgetDraftSchema.safeParse({ ...sized, id: 'one' }).success).toBe(false);
  });

  it('refuses a blank title, a title too long and a question that cannot be asked', () => {
    const titled = (title: string) => ({ ...draft('number'), title });

    expect(statisticWidgetDraftSchema.safeParse(titled('   ')).success).toBe(false);
    expect(statisticWidgetDraftSchema.safeParse(titled('a'.repeat(81))).success).toBe(false);
    expect(
      problemsOf(statisticWidgetDraftSchema.safeParse(draft('number', { measure: 'sum' }))),
    ).toEqual([STATISTIC_PROBLEMS.measureProperty]);
  });
});

describe('statisticDashboardRequestSchema', () => {
  const widget = { title: 'Open', projectKey: null, shape: 'number', question: {} };

  it('takes no chart, and as many as a dashboard holds', () => {
    const full = { widgets: Array.from({ length: STATISTIC_WIDGETS_MAX }, () => widget) };

    expect(statisticDashboardRequestSchema.safeParse({ widgets: [] }).success).toBe(true);
    expect(statisticDashboardRequestSchema.safeParse(full).success).toBe(true);
  });

  it('refuses one chart too many', () => {
    const tooMany = { widgets: Array.from({ length: STATISTIC_WIDGETS_MAX + 1 }, () => widget) };

    expect(statisticDashboardRequestSchema.safeParse(tooMany).success).toBe(false);
  });
});
