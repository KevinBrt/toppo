import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@toppo-tracker/ui';
import { EllipsisVerticalIcon } from 'lucide-react';
import { useId } from 'react';
import { useI18n } from '../../../shared/i18n/i18n-provider.tsx';
import type { Widget } from '../models/widget.model.ts';
import { WidgetContent } from './widget-content.tsx';

/** What may be done to a chart of the dashboard. */
export interface WidgetActions {
  /** False for the first chart, and for the last. */
  movable: { up: boolean; down: boolean };
  onEdit: () => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}

/**
 * A chart of the dashboard in its card: its title, the project it is pinned to when it is, its
 * actions, and what it shows. A chart of time takes the whole width, the others a column.
 */
export function WidgetCard({
  widget,
  pageProjectKey,
  actions,
}: {
  widget: Widget;
  pageProjectKey: string | undefined;
  actions: WidgetActions;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const wide = widget.shape === 'weeks' || widget.shape === 'flow';

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs sm:p-5',
        wide && 'lg:col-span-2',
      )}
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <h2 id={titleId} className="text-sm font-semibold text-foreground">
            {widget.title}
          </h2>
          {widget.projectName ? (
            <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
              {widget.projectName}
            </span>
          ) : null}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('statistics.actions', { title: widget.title })}
              className="-mt-2 -mr-2 shrink-0 text-muted-foreground"
            >
              <EllipsisVerticalIcon aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem disabled={widget.lost} onSelect={actions.onEdit}>
              {t('statistics.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!actions.movable.up} onSelect={() => actions.onMove(-1)}>
              {t('statistics.moveUp')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!actions.movable.down} onSelect={() => actions.onMove(1)}>
              {t('statistics.moveDown')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={actions.onRemove}>
              {t('statistics.remove')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <WidgetContent widget={widget} pageProjectKey={pageProjectKey} />
    </section>
  );
}
