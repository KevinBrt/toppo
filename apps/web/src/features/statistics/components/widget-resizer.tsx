import { MoveDiagonal2Icon } from 'lucide-react';
import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import type { WidgetSize } from '../models/widget.model.ts';
import { cellsAfterDrag } from '../utils/widgets.util.ts';

/** The cells a grid item spans along one axis, as the browser laid it out: `span 2`. */
const spanOf = (end: string) => Number(/span (\d+)/.exec(end)?.[1] ?? 1);

/** How the arrow keys change a size. */
const STEPS: Record<string, WidgetSize> = {
  ArrowLeft: { width: -1, height: 0 },
  ArrowRight: { width: 1, height: 0 },
  ArrowUp: { width: 0, height: -1 },
  ArrowDown: { width: 0, height: 1 },
};

/**
 * The corner a chart is resized by: dragged, it snaps to the columns and rows of the grid, shown
 * as it goes and kept when let go; with the keyboard, each arrow changes one side by one cell.
 * The size comes out as cells; the grid bounds it.
 */
export function WidgetResizer({
  label,
  hintId,
  size,
  onPreview,
  onResize,
}: {
  label: string;
  /** The id of the words that say how to resize. */
  hintId: string;
  size: WidgetSize;
  /** The size being dragged to; `null` once the drag ends. */
  onPreview: (size: WidgetSize | null) => void;
  onResize: (size: WidgetSize) => void;
}) {
  /** Where the drag began, and what the chart measured then. */
  const drag = useRef<{
    x: number;
    y: number;
    across: { length: number; span: number; gap: number };
    down: { length: number; span: number; gap: number };
    /** The columns it spans may be fewer than its width, on a narrow screen. */
    shown: number;
    last: WidgetSize;
  } | null>(null);

  function begin(event: PointerEvent<HTMLButtonElement>) {
    const cell = event.currentTarget.closest('[data-widget-cell]');
    const grid = cell?.parentElement;
    if (!(cell && grid)) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = cell.getBoundingClientRect();
    const placed = getComputedStyle(cell);
    const gaps = getComputedStyle(grid);
    const shown = spanOf(placed.gridColumnEnd);
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      across: { length: rect.width, span: shown, gap: Number.parseFloat(gaps.columnGap) || 0 },
      down: {
        length: rect.height,
        span: spanOf(placed.gridRowEnd),
        gap: Number.parseFloat(gaps.rowGap) || 0,
      },
      shown,
      last: size,
    };
  }

  function follow(event: PointerEvent<HTMLButtonElement>) {
    const from = drag.current;
    if (!from) {
      return;
    }
    const across = cellsAfterDrag(from.across, event.clientX - from.x);
    const next = {
      // Where fewer columns show than the chart is wide, its width stays until it is changed.
      width: across === from.shown ? size.width : across,
      height: cellsAfterDrag(from.down, event.clientY - from.y),
    };
    if (next.width !== from.last.width || next.height !== from.last.height) {
      from.last = next;
      onPreview(next);
    }
  }

  function end(keep: boolean) {
    const from = drag.current;
    drag.current = null;
    if (!from) {
      return;
    }
    onPreview(null);
    if (keep && (from.last.width !== size.width || from.last.height !== size.height)) {
      onResize(from.last);
    }
  }

  function step(event: KeyboardEvent<HTMLButtonElement>) {
    const by = STEPS[event.key];
    if (by) {
      event.preventDefault();
      onResize({ width: size.width + by.width, height: size.height + by.height });
    }
  }

  return (
    <button
      type="button"
      aria-label={label}
      aria-describedby={hintId}
      onPointerDown={begin}
      onPointerMove={follow}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      onKeyDown={step}
      className="absolute right-0 bottom-0 flex size-7 cursor-nwse-resize touch-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-11"
    >
      <MoveDiagonal2Icon aria-hidden="true" className="size-3.5" />
    </button>
  );
}
