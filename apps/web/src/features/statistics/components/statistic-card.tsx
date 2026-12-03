import { useQuery } from '@tanstack/react-query';
import type { StatisticsResponse } from '@toppo-tracker/shared';
import { type ReactNode, useId } from 'react';
import { useI18n } from '../../../shared/i18n/i18n-provider.tsx';
import type { StatisticQuery } from '../api/statistics.api.ts';
import { StatisticsQueries } from '../queries/statistics.queries.ts';

/**
 * One statistic under its title: what the server counted, drawn by `children`; words while it
 * loads, when it failed, and when there is no issue to count.
 */
export function StatisticCard({
  title,
  query,
  children,
}: {
  title: string;
  query: StatisticQuery;
  children: (statistic: StatisticsResponse) => ReactNode;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const { data, isPending, isError } = useQuery(StatisticsQueries.get(query));

  return (
    <section
      aria-labelledby={titleId}
      className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs sm:p-5"
    >
      <h2 id={titleId} className="text-sm font-semibold text-foreground">
        {title}
      </h2>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t('statistics.loading')}</p>
      ) : null}
      {isError ? (
        <p role="alert" className="text-sm text-danger">
          {t('statistics.failed')}
        </p>
      ) : null}
      {data && data.count === 0 ? (
        <p className="text-sm text-muted-foreground">{t('statistics.empty')}</p>
      ) : null}
      {data && data.count > 0 ? children(data) : null}
    </section>
  );
}
