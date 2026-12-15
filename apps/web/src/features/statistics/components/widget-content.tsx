import { useQuery } from '@tanstack/react-query';
import type { StatisticFieldsResponse, StatisticsResponse } from '@toppo-tracker/shared';
import { lazy, type ReactNode, Suspense } from 'react';
import { useI18n } from '../../../shared/i18n/i18n-provider.tsx';
import type { StatisticQuery } from '../api/statistics.api.ts';
import type { ChartPoint } from '../models/chart.model.ts';
import type { Widget } from '../models/widget.model.ts';
import { StatisticsQueries } from '../queries/statistics.queries.ts';
import { foldedTo, SLICES_MAX } from '../utils/chart-points.util.ts';
import { formatDuration } from '../utils/duration.util.ts';

/** What draws comes when there is a chart to draw: no other page carries it. */
const DrawnChart = lazy(async () => {
  const { DrawnChart: chart } = await import('./charts/drawn-chart.tsx');
  return { default: chart };
});

type Property = StatisticFieldsResponse['properties'][number];

/** Words while a statistic loads, when it failed, and when there is no issue to count. */
function Answered({
  queries,
  children,
}: {
  queries: readonly {
    data: StatisticsResponse | undefined;
    isPending: boolean;
    isError: boolean;
  }[];
  children: (statistics: StatisticsResponse[]) => ReactNode;
}) {
  const { t } = useI18n();
  if (queries.some(({ isError }) => isError)) {
    return (
      <p role="alert" className="text-sm text-danger">
        {t('statistics.failed')}
      </p>
    );
  }
  const answers = queries.flatMap(({ data }) => (data ? [data] : []));
  if (answers.length < queries.length) {
    return <p className="text-sm text-muted-foreground">{t('statistics.loading')}</p>;
  }
  return answers.every(({ count }) => count === 0) ? (
    <p className="text-sm text-muted-foreground">{t('statistics.empty')}</p>
  ) : (
    children(answers)
  );
}

/**
 * What a chart shows: its question asked of the project it is pinned to, or of the page's, and
 * drawn as its shape says. Figures read as their measure does: a count, a time, or a property's
 * own unit.
 */
export function WidgetContent({
  widget,
  pageProjectKey,
}: {
  widget: Widget;
  /** The project the page shows; every project when absent. */
  pageProjectKey: string | undefined;
}) {
  const { t, locale } = useI18n();
  const { shape, question, title } = widget;
  const projectKey = widget.projectKey ?? pageProjectKey;
  const asked: StatisticQuery = { ...question, ...(projectKey ? { projectKey } : {}) };
  const flow = shape === 'flow';
  const first = useQuery(
    StatisticsQueries.get(flow ? { ...asked, groupBy: 'createdWeek' } : asked),
  );
  const second = useQuery({
    ...StatisticsQueries.get({ ...asked, groupBy: 'closedWeek' }),
    enabled: flow,
  });
  // Properties are named by id: how they read comes with the fields of the chart's scope.
  const onProperty = question.property !== undefined || question.groupProperty !== undefined;
  const fields = useQuery({ ...StatisticsQueries.fields(projectKey), enabled: onProperty });
  const propertyOf = (id: string | undefined): Property | undefined =>
    fields.data?.properties.find((property) => property.id === id);

  const number = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  const format = (value: number) => {
    if (question.measure === 'resolutionTime') {
      return formatDuration(locale, value);
    }
    // A duration is kept in minutes.
    return propertyOf(question.property)?.display === 'duration'
      ? formatDuration(locale, value * 60)
      : number(value);
  };
  const nameless = (key: string | null): string => {
    const box = propertyOf(question.groupProperty)?.type === 'checkbox';
    if (box) {
      return key === null ? t('statistics.notTicked') : t('statistics.ticked');
    }
    if (key !== null) {
      return t('statistics.erased');
    }
    return question.groupBy === 'assignee' ? t('statistics.unassigned') : t('statistics.noValue');
  };
  const restLabel = (count: number) => t('statistics.others', { count });
  const groupsOf = ({ groups, others }: StatisticsResponse): ChartPoint[] => [
    ...groups.map(({ key, label, color, value }) => ({
      key: key ?? 'none',
      label: label ?? nameless(key),
      values: [value],
      color,
    })),
    ...(others
      ? [
          {
            key: 'others',
            label: restLabel(others.groups),
            values: [others.value],
            rest: others.groups,
          },
        ]
      : []),
  ];
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const weeksOf = (statistics: StatisticsResponse[], read: 'count' | 'value'): ChartPoint[] =>
    (statistics[0]?.groups ?? []).map(({ key }, at) => {
      const monday = day.format(new Date(`${key}T00:00:00Z`));
      return {
        key: key ?? String(at),
        label: t('statistics.weekOf', { date: monday }),
        tick: monday,
        values: statistics.map(({ groups }) => groups[at]?.[read] ?? 0),
      };
    });
  const byWeek = question.groupBy === 'createdWeek' || question.groupBy === 'closedWeek';
  /** What the points are, for those who hear the chart. */
  const heading = () => {
    if (flow || byWeek || question.groupBy === undefined) {
      return t('statistics.week');
    }
    return question.groupBy === 'property'
      ? (propertyOf(question.groupProperty)?.name ?? t('statistics.groups.property'))
      : t(`statistics.groups.${question.groupBy}`);
  };

  if (widget.lost) {
    return <p className="text-sm text-muted-foreground">{t('statistics.lost')}</p>;
  }
  return (
    <Answered queries={flow ? [first, second] : [first]}>
      {(statistics) => {
        const [statistic] = statistics;
        if (!statistic) {
          return null;
        }
        if (shape === 'number') {
          return (
            <p className="m-0 text-4xl font-semibold tracking-tight text-foreground tabular-nums">
              {format(statistic.value ?? 0)}
            </p>
          );
        }
        const grouped = byWeek ? weeksOf(statistics, 'value') : groupsOf(statistic);
        return (
          <Suspense
            fallback={<p className="text-sm text-muted-foreground">{t('statistics.loading')}</p>}
          >
            {flow ? (
              <DrawnChart
                shape="flow"
                title={title}
                heading={heading()}
                series={[t('statistics.created'), t('statistics.closed')]}
                points={weeksOf(statistics, 'count')}
                format={number}
                whole
              />
            ) : (
              <DrawnChart
                shape={shape}
                title={title}
                heading={heading()}
                series={[title]}
                // A ring tells a few slices apart: the smallest are counted together.
                points={shape === 'donut' ? foldedTo(grouped, SLICES_MAX, restLabel) : grouped}
                format={format}
                whole={(question.measure ?? 'count') === 'count'}
              />
            )}
          </Suspense>
        );
      }}
    </Answered>
  );
}
