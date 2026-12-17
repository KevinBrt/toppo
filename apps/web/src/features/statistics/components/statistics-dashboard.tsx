import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { STATISTIC_SIZE_MAX, STATISTIC_WIDGETS_MAX } from '@toppo-tracker/shared';
import { Button, cn, Dialog, DialogClose, DialogContent, SortableGrid } from '@toppo-tracker/ui';
import { CheckIcon, PlusIcon, SlidersHorizontalIcon } from 'lucide-react';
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
 * The columns a chart takes: one on a phone, six at most on a tablet, its own width on a desktop.
 * Whole class names, which the stylesheet is built from.
 */
const COLUMNS: Record<number, string> = {
  2: 'sm:col-span-2',
  3: 'sm:col-span-3',
  4: 'sm:col-span-4',
  5: 'sm:col-span-5',
  6: 'sm:col-span-6',
  7: 'sm:col-span-6 lg:col-span-7',
  8: 'sm:col-span-6 lg:col-span-8',
  9: 'sm:col-span-6 lg:col-span-9',
  10: 'sm:col-span-6 lg:col-span-10',
  11: 'sm:col-span-6 lg:col-span-11',
  12: 'sm:col-span-6 lg:col-span-12',
};
const ROWS: Record<number, string> = {
  2: 'row-span-2',
  3: 'row-span-3',
  4: 'row-span-4',
  5: 'row-span-5',
  6: 'row-span-6',
  7: 'row-span-7',
  8: 'row-span-8',
  9: 'row-span-9',
  10: 'row-span-10',
  11: 'row-span-11',
  12: 'row-span-12',
};

/**
 * One's statistics: the default charts until one changes them, then one's own. Read as they
 * are, until one chooses to customize: charts are then added, changed and removed, dragged by
 * their headers and resized by their edges on a grid, each change saved at once; nothing moves
 * by accident meanwhile. The project chosen at the top is the one every chart reads, but those
 * pinned to a project of their own. Counted by the server among the issues the person may read.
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
  /** Whether the charts are being arranged, or only read. */
  const [customizing, setCustomizing] = useState(false);
  /** The chart being resized by an edge or its corner, and the size it is dragged to. */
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
  /**
   * The charts as last changed, until the server's own are read again. Kept here and not read
   * from the saving, which only tells a moment later that it began: the charts would show as
   * they were meanwhile, and jump back before they settle.
   */
  const [changed, setChanged] = useState<readonly Widget[] | null>(null);
  const save = useMutation({
    mutationFn: (next: readonly Widget[]) => Statistics.saveDashboard(dashboardRequestOf(next)),
    onSettled: async (_saved, _error, next) => {
      await queryClient.invalidateQueries({ queryKey: StatisticsQueries.dashboard.queryKey });
      // Unless they were changed again since: that change is still being saved.
      setChanged((current) => (current === next ? null : current));
    },
  });
  function keep(next: readonly Widget[]) {
    setChanged(next);
    setSavedKeys(next.filter(({ lost }) => !lost).map(({ key }) => key));
    save.mutate(next);
  }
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
  // What was changed shows at once, and gives way to what the server kept.
  const widgets = changed ?? kept;
  const customized = changed ? changed.length > 0 : own.length > 0;
  const shown = widgets.filter((widget) => showsIn(widget, projectKey));
  const sizeOf = (widget: Widget): WidgetSize => (preview?.key === widget.key ? preview : widget);

  function resize(widget: Widget, size: WidgetSize) {
    const next = resized(widgets, widget.key, size);
    const after = next.find(({ key }) => key === widget.key) ?? widget;
    if (after.width !== widget.width || after.height !== widget.height) {
      keep(next);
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
        {customizing ? (
          <div className="flex flex-wrap gap-2">
            {customized ? (
              <Button variant="secondary" onClick={() => setResetting(true)}>
                {t('statistics.reset')}
              </Button>
            ) : null}
            <Button
              variant="secondary"
              disabled={widgets.length >= STATISTIC_WIDGETS_MAX}
              onClick={() => setEditing(null)}
            >
              <PlusIcon aria-hidden="true" />
              {t('statistics.add')}
            </Button>
            <Button onClick={() => setCustomizing(false)}>
              <CheckIcon aria-hidden="true" />
              {t('statistics.done')}
            </Button>
          </div>
        ) : (
          <Button
            variant="secondary"
            disabled={dashboard.isPending}
            onClick={() => setCustomizing(true)}
          >
            <SlidersHorizontalIcon aria-hidden="true" />
            {t('statistics.customize')}
          </Button>
        )}
      </div>
      {customizing ? (
        <p className="rounded-md bg-primary-subtle px-3 py-2 text-sm text-primary-subtle-foreground">
          {t('statistics.customizing')}
        </p>
      ) : null}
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
        disabled={!customizing}
        liftedKey={preview?.key ?? null}
        nameOf={({ title }) => title}
        messages={sortableMessages(t)}
        onReorder={(next) => keep(reordered(widgets, next))}
        // Rows of one height, which a chart takes two to twelve of; holes are filled by what follows.
        className="grid grid-flow-row-dense auto-rows-[4.5rem] grid-cols-1 gap-4 sm:grid-cols-6 lg:grid-cols-12"
        itemClassName={(widget) => cn(COLUMNS[sizeOf(widget).width], ROWS[sizeOf(widget).height])}
        renderItem={(widget, grip) => {
          const at = widgets.indexOf(widget);
          return (
            <WidgetCard
              widget={widget}
              pageProjectKey={projectKey}
              grip={grip}
              resizing={preview?.key === widget.key}
              resizer={
                customizing ? (
                  <WidgetResizer
                    label={t('statistics.resize', { title: widget.title })}
                    hintId={hintId}
                    size={widget}
                    onPreview={(size) => setPreview(size ? { key: widget.key, ...size } : null)}
                    onResize={(size) => resize(widget, size)}
                  />
                ) : null
              }
              actions={
                customizing
                  ? {
                      movable: { up: at > 0, down: at < widgets.length - 1 },
                      onEdit: () => setEditing(widget),
                      onMove: (by) => keep(moved(widgets, widget.key, by)),
                      onRemove: () => keep(widgets.filter(({ key }) => key !== widget.key)),
                    }
                  : null
              }
            />
          );
        }}
      />

      {editing !== undefined ? (
        <WidgetDialog
          widget={editing}
          pageProjectKey={projectKey}
          onApply={(fields) => {
            added += 1;
            keep(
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
                  keep([]);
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
