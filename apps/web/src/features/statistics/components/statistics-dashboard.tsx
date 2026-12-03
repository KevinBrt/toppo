import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { STATISTIC_WIDGETS_MAX } from '@toppo-tracker/shared';
import { Button, Dialog, DialogClose, DialogContent, Select } from '@toppo-tracker/ui';
import { PlusIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { useI18n } from '../../../shared/i18n/i18n-provider.tsx';
import { Statistics } from '../api/statistics.api.ts';
import type { Widget } from '../models/widget.model.ts';
import { StatisticsQueries } from '../queries/statistics.queries.ts';
import {
  dashboardRequestOf,
  defaultWidgets,
  FLOW_WEEKS,
  moved,
  RESOLUTION_DAYS,
  showsIn,
  widgetOf,
} from '../utils/widgets.util.ts';
import { WidgetDialog } from './form/widget-dialog.tsx';
import { WidgetCard } from './widget-card.tsx';

let added = 0;

/**
 * One's statistics: the default charts until one changes them, then one's own, each added,
 * changed, moved and removed here and saved at once. The project chosen at the top is the one
 * every chart reads, but those pinned to a project of their own. Counted by the server among the
 * issues the person may read.
 */
export function StatisticsDashboard({
  projectKey,
  onProjectChange,
}: {
  /** The project shown; every project when absent. */
  projectKey: string | undefined;
  onProjectChange: (projectKey: string | undefined) => void;
}) {
  const { t } = useI18n();
  const scopeId = useId();
  const queryClient = useQueryClient();
  /** The chart being edited, `null` for a new one, `undefined` for none. */
  const [editing, setEditing] = useState<Widget | null | undefined>(undefined);
  const [resetting, setResetting] = useState(false);
  // The projects one sees statistics in: those the server counts issues in.
  const counted = useQuery(StatisticsQueries.get({ groupBy: 'project' }));
  const projects = (counted.data?.groups ?? []).flatMap(({ key, label }) =>
    key && label ? [{ key, name: label }] : [],
  );
  const dashboard = useQuery(StatisticsQueries.dashboard);
  const own = dashboard.data?.widgets ?? [];
  const customized = own.length > 0;
  const widgets = customized
    ? own.map(widgetOf)
    : defaultWidgets({
        open: t('statistics.open'),
        resolution: t('statistics.resolution', { days: RESOLUTION_DAYS }),
        byStatus: t('statistics.byStatus'),
        byPriority: t('statistics.byPriority'),
        byAssignee: t('statistics.byAssignee'),
        byProject: t('statistics.byProject'),
        flow: t('statistics.flow', { weeks: FLOW_WEEKS }),
      });
  const save = useMutation({
    mutationFn: (next: readonly Widget[]) => Statistics.saveDashboard(dashboardRequestOf(next)),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: StatisticsQueries.dashboard.queryKey }),
  });
  const shown = widgets.filter((widget) => showsIn(widget, projectKey));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5 sm:w-72">
          <label htmlFor={scopeId} className="text-sm font-medium text-foreground">
            {t('statistics.scope')}
          </label>
          <Select
            id={scopeId}
            value={projectKey ?? ''}
            onChange={(event) => onProjectChange(event.target.value || undefined)}
          >
            <option value="">{t('statistics.allProjects')}</option>
            {projects.map(({ key, name }) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          {customized ? (
            <Button variant="secondary" onClick={() => setResetting(true)}>
              {t('statistics.reset')}
            </Button>
          ) : null}
          <Button
            disabled={widgets.length >= STATISTIC_WIDGETS_MAX || dashboard.isPending}
            onClick={() => setEditing(null)}
          >
            <PlusIcon aria-hidden="true" />
            {t('statistics.add')}
          </Button>
        </div>
      </div>
      {save.isError ? (
        <p role="alert" className="text-sm text-danger">
          {t('statistics.notSaved')}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {shown.map((widget) => {
          const at = widgets.indexOf(widget);
          return (
            <WidgetCard
              key={widget.key}
              widget={widget}
              pageProjectKey={projectKey}
              actions={{
                movable: { up: at > 0, down: at < widgets.length - 1 },
                onEdit: () => setEditing(widget),
                onMove: (by) => save.mutate(moved(widgets, widget.key, by)),
                onRemove: () => save.mutate(widgets.filter(({ key }) => key !== widget.key)),
              }}
            />
          );
        })}
      </div>

      {editing !== undefined ? (
        <WidgetDialog
          widget={editing}
          projects={projects}
          onApply={(fields) => {
            added += 1;
            save.mutate(
              editing
                ? widgets.map((widget) =>
                    widget.key === editing.key ? { ...widget, ...fields } : widget,
                  )
                : [...widgets, { key: `new-${added}`, lost: false, ...fields }],
            );
            setEditing(undefined);
          }}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
      {resetting ? (
        <Dialog open onOpenChange={(open) => (open ? undefined : setResetting(false))}>
          <DialogContent title={t('statistics.resetTitle')} closeLabel={t('statistics.form.close')}>
            <p className="text-sm text-muted-foreground">{t('statistics.resetDescription')}</p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <DialogClose asChild>
                <Button variant="secondary">{t('statistics.form.cancel')}</Button>
              </DialogClose>
              <Button
                variant="danger"
                onClick={() => {
                  save.mutate([]);
                  setResetting(false);
                }}
              >
                {t('statistics.reset')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
