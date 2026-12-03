import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { STATISTIC_SIZE_MAX, STATISTIC_WIDGETS_MAX } from '@toppo-tracker/shared';
import { Button, cn, Dialog, DialogClose, DialogContent, SortableGrid } from '@toppo-tracker/ui';
import { PlusIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { sortableMessages } from '../../../shared/forms/sortable-messages.util.ts';
import { useI18n } from '../../../shared/i18n/i18n-provider.tsx';
import { Statistics } from '../api/statistics.api.ts';
import type { Widget, WidgetSize } from '../models/widget.model.ts';
import { StatisticsQueries } from '../queries/statistics.queries.ts';
import {
  dashboardRequestOf,
  defaultWidgets,
  FLOW_WEEKS,
  keyedAs,
  moved,
  newWidget,
  RESOLUTION_DAYS,
  reordered,
  resized,
  showsIn,
  widgetOf,
} from '../utils/widgets.util.ts';
import { ProjectChoice } from './form/project-choice.tsx';
import { WidgetDialog } from './form/widget-dialog.tsx';
import { WidgetCard } from './widget-card.tsx';
import { WidgetResizer } from './widget-resizer.tsx';

let added = 0;

/**
 * The columns a chart takes: one on a phone, two at most on a tablet, its own width on a desktop.
 * Whole class names, which the stylesheet is built from.
 */
const COLUMNS: Record<number, string> = {
  1: 'lg:col-span-1',
  2: 'sm:col-span-2',
  3: 'sm:col-span-2 lg:col-span-3',
  4: 'sm:col-span-2 lg:col-span-4',
};
const ROWS: Record<number, string> = {
  1: 'row-span-1',
  2: 'row-span-2',
  3: 'row-span-3',
  4: 'row-span-4',
};

/**
 * One's statistics: the default charts until one changes them, then one's own, each added,
 * changed and removed here, moved by its handle and resized by its corner on a grid, and saved
 * at once. The project chosen at the top is the one every chart reads, but those pinned to a
 * project of their own. Counted by the server among the issues the person may read.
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
  const hintId = useId();
  const queryClient = useQueryClient();
  /** The chart being edited, `null` for a new one, `undefined` for none. */
  const [editing, setEditing] = useState<Widget | null | undefined>(undefined);
  const [resetting, setResetting] = useState(false);
  /** The size a chart is being dragged to. */
  const [preview, setPreview] = useState<({ key: string } & WidgetSize) | null>(null);
  /** What screen readers are told of the last change of size. */
  const [announced, setAnnounced] = useState('');
  const dashboard = useQuery(StatisticsQueries.dashboard);
  const own = dashboard.data?.widgets ?? [];
  /**
   * The keys the charts last saved had on the page, in their order: the server's charts take them
   * back, so that a chart just added or first saved stays the same card (its handle keeps the
   * focus, a move begun goes on) though the server gave it an id since.
   */
  const [savedKeys, setSavedKeys] = useState<readonly string[]>([]);
  const save = useMutation({
    mutationFn: (next: readonly Widget[]) => Statistics.saveDashboard(dashboardRequestOf(next)),
    onMutate: (next) => setSavedKeys(next.filter(({ lost }) => !lost).map(({ key }) => key)),
    // Awaited: the charts being saved show until the server's own are read again.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: StatisticsQueries.dashboard.queryKey }),
  });
  const kept =
    own.length > 0
      ? keyedAs(own.map(widgetOf), savedKeys)
      : defaultWidgets({
          open: t('statistics.open'),
          resolution: t('statistics.resolution', { days: RESOLUTION_DAYS }),
          byStatus: t('statistics.byStatus'),
          byPriority: t('statistics.byPriority'),
          byAssignee: t('statistics.byAssignee'),
          byProject: t('statistics.byProject'),
          flow: t('statistics.flow', { weeks: FLOW_WEEKS }),
        });
  // What is being saved shows at once, and gives way to what the server kept.
  const widgets = save.isPending ? save.variables : kept;
  const customized = save.isPending ? widgets.length > 0 : own.length > 0;
  const shown = widgets.filter((widget) => showsIn(widget, projectKey));
  const sizeOf = (widget: Widget): WidgetSize => (preview?.key === widget.key ? preview : widget);

  function resize(widget: Widget, size: WidgetSize) {
    const next = resized(widgets, widget.key, size);
    const after = next.find(({ key }) => key === widget.key) ?? widget;
    if (after.width !== widget.width || after.height !== widget.height) {
      save.mutate(next);
    }
    setAnnounced(
      t('statistics.resized', {
        title: widget.title,
        width: after.width,
        height: after.height,
        max: STATISTIC_SIZE_MAX,
      }),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="sm:w-72">
          <ProjectChoice
            label={t('statistics.scope')}
            noneLabel={t('statistics.allProjects')}
            value={projectKey ?? ''}
            onChange={(project) => onProjectChange(project?.key)}
          />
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
      <p id={hintId} hidden>
        {t('statistics.resizeHint')}
      </p>
      <p role="status" className="sr-only">
        {announced}
      </p>

      <SortableGrid
        items={shown}
        nameOf={({ title }) => title}
        messages={sortableMessages(t)}
        onReorder={(next) => save.mutate(reordered(widgets, next))}
        // Rows of one height, which a chart takes one to four of; holes are filled by what follows.
        className="grid grid-flow-row-dense auto-rows-[10rem] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        itemClassName={(widget) => cn(COLUMNS[sizeOf(widget).width], ROWS[sizeOf(widget).height])}
        renderItem={(widget, handle) => {
          const at = widgets.indexOf(widget);
          return (
            <WidgetCard
              widget={widget}
              pageProjectKey={projectKey}
              handle={handle}
              resizer={
                <WidgetResizer
                  label={t('statistics.resize', { title: widget.title })}
                  hintId={hintId}
                  size={widget}
                  onPreview={(size) => setPreview(size ? { key: widget.key, ...size } : null)}
                  onResize={(size) => resize(widget, size)}
                />
              }
              actions={{
                movable: { up: at > 0, down: at < widgets.length - 1 },
                onEdit: () => setEditing(widget),
                onMove: (by) => save.mutate(moved(widgets, widget.key, by)),
                onRemove: () => save.mutate(widgets.filter(({ key }) => key !== widget.key)),
              }}
            />
          );
        }}
      />

      {editing !== undefined ? (
        <WidgetDialog
          widget={editing}
          onApply={(fields) => {
            added += 1;
            save.mutate(
              editing
                ? widgets.map((widget) =>
                    widget.key === editing.key ? { ...widget, ...fields } : widget,
                  )
                : [...widgets, newWidget(`new-${added}`, fields)],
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
