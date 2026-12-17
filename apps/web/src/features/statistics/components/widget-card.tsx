import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  prefersLessMotion,
  type SortableGrip,
} from '@toppo-tracker/ui';
import { EllipsisVerticalIcon } from 'lucide-react';
import { type ReactNode, useId, useRef } from 'react';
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
 * A chart of the dashboard in its card, which fills its cell of the grid: its title, the project
 * it is pinned to when it is, and what it shows. While the dashboard is being arranged, its
 * header is the band it is dragged by, with the handle that moves it with the keyboard and its
 * actions, and it has the edges it is resized by. What does not fit scrolls inside the card.
 */
export function WidgetCard({
  widget,
  pageProjectKey,
  actions,
  grip,
  resizer,
  resizing = false,
}: {
  widget: Widget;
  pageProjectKey: string | undefined;
  /** What may be done to it; nothing while the dashboard is only read. */
  actions: WidgetActions | null;
  /** What the card is moved by, if it may be. */
  grip: SortableGrip | null;
  /** The edges and the corner the card is resized by, if it may be. */
  resizer: ReactNode;
  /** Whether it is being resized: the card is then lifted off the grid. */
  resizing?: boolean;
}) {
  const titleId = useId();
  const card = useRef<HTMLElement>(null);

  /** The card fades before it goes, and the others then close the gap. */
  function leave(onGone: () => void) {
    const fading = prefersLessMotion()
      ? undefined
      : card.current?.animate(
          [
            { opacity: 1, scale: '1' },
            { opacity: 0, scale: '0.96' },
          ],
          { duration: 180, easing: 'ease-in', fill: 'forwards' },
        );
    if (fading) {
      fading.onfinish = onGone;
    } else {
      onGone();
    }
  }

  return (
    <section
      ref={card}
      aria-labelledby={titleId}
      className={cn(
        'relative flex h-full min-w-0 flex-col rounded-xl border border-border bg-surface shadow-xs transition-[border-color,box-shadow]',
        grip && 'hover:border-border-strong',
        resizing && 'shadow-lg ring-1 ring-primary/50',
      )}
    >
      <div
        onPointerDown={grip?.band.onPointerDown}
        className={cn(
          'flex items-center gap-1 rounded-t-xl px-4 pt-4 pb-3',
          grip && 'transition-colors hover:bg-surface-hover',
          grip?.band.className,
        )}
      >
        {grip ? <div className="-ml-2 shrink-0">{grip.handle}</div> : null}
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
        {actions ? (
          <WidgetMenu
            title={widget.title}
            lost={widget.lost}
            actions={{ ...actions, onRemove: () => leave(actions.onRemove) }}
          />
        ) : null}
      </div>
      <div
        // biome-ignore lint/a11y/noNoninteractiveTabindex: what scrolls takes the focus, to be scrolled with the keyboard too.
        tabIndex={0}
        className="mx-4 mb-4 min-h-0 flex-1 overflow-y-auto rounded-md pr-1 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <WidgetContent widget={widget} pageProjectKey={pageProjectKey} />
      </div>
      {resizer}
    </section>
  );
}

function WidgetMenu({
  title,
  lost,
  actions,
}: {
  title: string;
  lost: boolean;
  actions: WidgetActions;
}) {
  const { t } = useI18n();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('statistics.actions', { title })}
          className="-mr-2 shrink-0 text-muted-foreground"
        >
          <EllipsisVerticalIcon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem disabled={lost} onSelect={actions.onEdit}>
          {t('statistics.edit')}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!actions.movable.up} onSelect={() => actions.onMove(-1)}>
          {t('statistics.moveUp')}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!actions.movable.down} onSelect={() => actions.onMove(1)}>
          {t('statistics.moveDown')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={actions.onRemove}>{t('statistics.remove')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
