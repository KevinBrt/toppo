import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@toppo-tracker/ui';
import { EllipsisVerticalIcon } from 'lucide-react';
import { type ReactNode, useId } from 'react';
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
 * A chart of the dashboard in its card, which fills its cell of the grid: the handle it is moved
 * by, its title, the project it is pinned to when it is, its actions, what it shows, and the
 * corner it is resized by. What does not fit scrolls inside the card.
 */
export function WidgetCard({
  widget,
  pageProjectKey,
  actions,
  handle,
  resizer,
}: {
  widget: Widget;
  pageProjectKey: string | undefined;
  actions: WidgetActions;
  /** The handle the card is dragged by. */
  handle: ReactNode;
  /** The corner the card is resized by. */
  resizer: ReactNode;
}) {
  const { t } = useI18n();
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="relative flex h-full min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs"
    >
      <div className="flex items-center gap-1">
        <div className="-ml-2 shrink-0">{handle}</div>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <h2 id={titleId} className="truncate text-sm font-semibold text-foreground">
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
              className="-mr-2 shrink-0 text-muted-foreground"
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
      <div
        // biome-ignore lint/a11y/noNoninteractiveTabindex: what scrolls takes the focus, to be scrolled with the keyboard too.
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto rounded-md pr-1 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <WidgetContent widget={widget} pageProjectKey={pageProjectKey} />
      </div>
      {resizer}
    </section>
  );
}
