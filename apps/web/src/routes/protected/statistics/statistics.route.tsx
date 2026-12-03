import { createRoute, useNavigate } from '@tanstack/react-router';
import { projectKeySchema } from '@toppo-tracker/shared';
import { z } from 'zod';
import { StatisticsDashboard } from '../../../features/statistics/components/statistics-dashboard.tsx';
import { useI18n } from '../../../shared/i18n/i18n-provider.tsx';
import { Page } from '../../../shared/layout/page.tsx';
import { protectedRoute } from '../protected.route.tsx';

/** The project shown lives in the URL: kept by back and forward, and shared by a link. */
const statisticsSearchSchema = z.object({
  project: projectKeySchema.optional().catch(undefined),
});

/** Counts and averages of the issues the person reads, where they see statistics. */
export const statisticsRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/statistics',
  validateSearch: statisticsSearchSchema,
  staticData: { titleKey: 'nav.statistics' },
  component: StatisticsScreen,
});

function StatisticsScreen() {
  const { t } = useI18n();
  const navigate = useNavigate({ from: statisticsRoute.fullPath });
  const { project } = statisticsRoute.useSearch();

  return (
    <Page title={t('nav.statistics')} description={t('statistics.description')}>
      <StatisticsDashboard
        projectKey={project}
        onProjectChange={(next) => navigate({ search: { project: next } })}
      />
    </Page>
  );
}
