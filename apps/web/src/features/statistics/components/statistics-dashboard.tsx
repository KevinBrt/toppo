import { useQuery } from '@tanstack/react-query';
import type { StatisticsResponse } from '@toppo-tracker/shared';
import { Select } from '@toppo-tracker/ui';
import { useId } from 'react';
import { useI18n } from '../../../shared/i18n/i18n-provider.tsx';
import type { StatisticQuery } from '../api/statistics.api.ts';
import { StatisticsQueries } from '../queries/statistics.queries.ts';
import { formatDuration } from '../utils/duration.util.ts';
import { BarList, type BarRow } from './charts/bar-list.tsx';
import { WeeksChart } from './charts/weeks-chart.tsx';
import { StatisticCard } from './statistic-card.tsx';

/** How far back the chart of issues created and closed reads, and the average time to close. */
const FLOW_WEEKS = 12;
const RESOLUTION_DAYS = 30;

/**
 * The statistics of every project the person sees them in, or of one: two figures, the open
 * issues by status, priority, assignee and project, and those created and closed week by week.
 * Counted by the server among the issues the person may read.
 */
export function StatisticsDashboard({
  projectKey,
  onProjectChange,
}: {
  /** The project shown; every project when absent. */
  projectKey: string | undefined;
  onProjectChange: (projectKey: string | undefined) => void;
}) {
  const { t, locale } = useI18n();
  const scopeId = useId();
  const flowId = useId();
  const scope: StatisticQuery = projectKey === undefined ? {} : { projectKey };
  const count = (value: number) => new Intl.NumberFormat(locale).format(value);
  // The projects one sees statistics in: those the server counts issues in.
  const projects = useQuery(StatisticsQueries.get({ groupBy: 'project' }));
  const flow = { ...scope, days: FLOW_WEEKS * 7 };
  const created = useQuery(StatisticsQueries.get({ ...flow, groupBy: 'createdWeek' }));
  const closed = useQuery(StatisticsQueries.get({ ...flow, groupBy: 'closedWeek' }));
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });

  const rowsOf = ({ groups, others }: StatisticsResponse, nobody?: string): BarRow[] => [
    ...groups.map(({ key, label, color, value }) => ({
      key: key ?? 'none',
      label: label ?? (key === null ? (nobody ?? '') : t('statistics.erased')),
      value,
      swatch: color,
    })),
    ...(others
      ? [
          {
            key: 'others',
            label: t('statistics.others', { count: others.groups }),
            value: others.value,
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5 sm:max-w-xs">
        <label htmlFor={scopeId} className="text-sm font-medium text-foreground">
          {t('statistics.scope')}
        </label>
        <Select
          id={scopeId}
          value={projectKey ?? ''}
          onChange={(event) => onProjectChange(event.target.value || undefined)}
        >
          <option value="">{t('statistics.allProjects')}</option>
          {projects.data?.groups.map(({ key, label }) => (
            <option key={key} value={key ?? ''}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatisticCard title={t('statistics.open')} query={{ ...scope, state: 'open' }}>
          {(statistic) => (
            <p className="text-3xl font-semibold text-foreground tabular-nums">
              {count(statistic.count)}
            </p>
          )}
        </StatisticCard>
        <StatisticCard
          title={t('statistics.resolution', { days: RESOLUTION_DAYS })}
          query={{ ...scope, measure: 'resolutionTime', days: RESOLUTION_DAYS }}
        >
          {(statistic) => (
            <p className="text-3xl font-semibold text-foreground tabular-nums">
              {formatDuration(locale, statistic.value ?? 0)}
            </p>
          )}
        </StatisticCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <StatisticCard
          title={t('statistics.byStatus')}
          query={{ ...scope, state: 'open', groupBy: 'status' }}
        >
          {(statistic) => <BarList rows={rowsOf(statistic)} format={count} />}
        </StatisticCard>
        <StatisticCard
          title={t('statistics.byPriority')}
          query={{ ...scope, state: 'open', groupBy: 'priority' }}
        >
          {(statistic) => <BarList rows={rowsOf(statistic)} format={count} />}
        </StatisticCard>
        <StatisticCard
          title={t('statistics.byAssignee')}
          query={{ ...scope, state: 'open', groupBy: 'assignee' }}
        >
          {(statistic) => (
            <BarList rows={rowsOf(statistic, t('statistics.unassigned'))} format={count} />
          )}
        </StatisticCard>
        {projectKey === undefined ? (
          <StatisticCard
            title={t('statistics.byProject')}
            query={{ state: 'open', groupBy: 'project' }}
          >
            {(statistic) => <BarList rows={rowsOf(statistic)} format={count} />}
          </StatisticCard>
        ) : null}
      </div>

      <section
        aria-labelledby={flowId}
        className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs sm:p-5"
      >
        <h2 id={flowId} className="text-sm font-semibold text-foreground">
          {t('statistics.flow', { weeks: FLOW_WEEKS })}
        </h2>
        {created.isPending || closed.isPending ? (
          <p className="text-sm text-muted-foreground">{t('statistics.loading')}</p>
        ) : null}
        {created.isError || closed.isError ? (
          <p role="alert" className="text-sm text-danger">
            {t('statistics.failed')}
          </p>
        ) : null}
        {created.data && closed.data ? (
          <WeeksChart
            title={t('statistics.flow', { weeks: FLOW_WEEKS })}
            series={[t('statistics.created'), t('statistics.closed')]}
            weekHeading={t('statistics.week')}
            format={count}
            weeks={created.data.groups.map(({ key, count: made }, at) => {
              const monday = day.format(new Date(`${key}T00:00:00Z`));
              return {
                key: key ?? String(at),
                label: t('statistics.weekOf', { date: monday }),
                tick: monday,
                values: [made, closed.data.groups[at]?.count ?? 0] as const,
              };
            })}
          />
        ) : null}
      </section>
    </div>
  );
}
