import { GLIDE, prefersLessMotion } from '@toppo-tracker/ui';
import { MoveDiagonal2Icon } from 'lucide-react';
import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import type { WidgetSize } from '../models/widget.model.ts';
import { cellsAfterDrag, type GridSide, lengthAfterDrag } from '../utils/widgets.util.ts';

/** The cells a grid item spans along one axis, as the browser laid it out: `span 2`. */
const spanOf = (end: string) => Number(/span (\d+)/.exec(end)?.[1] ?? 1);

const px = (length: number) => `${length}px`;

/** How the arrow keys change a size. */
const STEPS: Record<string, WidgetSize> = {
  ArrowLeft: { width: -1, height: 0 },
  ArrowRight: { width: 1, height: 0 },
  ArrowUp: { width: 0, height: -1 },
  ArrowDown: { width: 0, height: 1 },
};

/** What a handle changes: the right edge the width, the bottom edge the height, the corner both. */
interface Sides {
  across: boolean;
  down: boolean;
}
const RIGHT_EDGE: Sides = { across: true, down: false };
const BOTTOM_EDGE: Sides = { across: false, down: true };
const CORNER: Sides = { across: true, down: true };

/** A drag of a handle: where it began, and what the chart measured then. */
interface Drag {
  sides: Sides;
  x: number;
  y: number;
  across: GridSide;
  down: GridSide;
  /** The columns it spans may be fewer than its width, on a narrow screen. */
  shown: number;
  /** The columns the grid shows, and what they measure together. */
  columns: number;
  widest: number;
  last: WidgetSize;
  /** The card, which follows the pointer, and its cell of the grid, which goes by whole cells. */
  card: HTMLElement;
  cell: HTMLElement;
}

/**
 * Hands the card back to its cell: from the size the pointer left it at, it glides to the size
 * the cell has once the grid is drawn again, then is the cell's size by itself as before.
 */
function letGo({ card, cell }: Drag) {
  const left = { width: card.offsetWidth, height: card.offsetHeight };
  requestAnimationFrame(() => {
    card.style.width = '';
    card.style.height = '';
    if (!prefersLessMotion()) {
      // Above the others until it is within its cell again.
      card.animate(
        [
          { width: px(left.width), height: px(left.height), zIndex: 10 },
          { width: px(cell.offsetWidth), height: px(cell.offsetHeight), zIndex: 10 },
        ],
        GLIDE,
      );
    }
  });
}

/** An edge is a band along the card, which a line marks when the pointer is over it. */
const EDGE =
  'absolute touch-none after:absolute after:rounded-full after:bg-primary after:opacity-0 after:transition-opacity hover:after:opacity-100';

/**
 * What a chart is resized by: its right edge for its width, its bottom edge for its height, and
 * the corner between them for both. Dragged, the card follows the pointer while its place on the
 * grid, shown behind it, goes by whole columns and rows; let go, the card settles into that
 * place, which is kept. With the keyboard, each arrow on the corner changes one side by one
 * cell. The size comes out as cells; the grid bounds it.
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
  /** The size being dragged to, from the press on; `null` once the drag ends. */
  onPreview: (size: WidgetSize | null) => void;
  onResize: (size: WidgetSize) => void;
}) {
  const drag = useRef<Drag | null>(null);

  function begin(event: PointerEvent<HTMLElement>, sides: Sides) {
    const card = event.currentTarget.closest('section');
    const cell = event.currentTarget.closest<HTMLElement>('[data-sortable-cell]');
    const grid = cell?.parentElement;
    if (!(card && cell && grid)) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const placed = getComputedStyle(cell);
    const laid = getComputedStyle(grid);
    const shown = spanOf(placed.gridColumnEnd);
    drag.current = {
      sides,
      x: event.clientX,
      y: event.clientY,
      across: {
        length: cell.offsetWidth,
        span: shown,
        gap: Number.parseFloat(laid.columnGap) || 0,
      },
      down: {
        length: cell.offsetHeight,
        span: spanOf(placed.gridRowEnd),
        gap: Number.parseFloat(laid.rowGap) || 0,
      },
      shown,
      columns: laid.gridTemplateColumns.split(' ').length,
      widest: grid.clientWidth,
      last: size,
      card,
      cell,
    };
    onPreview(size);
  }

  function follow(event: PointerEvent<HTMLElement>) {
    const from = drag.current;
    if (!from) {
      return;
    }
    const by = { x: event.clientX - from.x, y: event.clientY - from.y };
    const next = { ...size };
    // Set on the element: the card is the pointer's until let go, whatever is drawn meanwhile.
    if (from.sides.across) {
      from.card.style.width = px(lengthAfterDrag(from.across, by.x, from.widest));
      const across = Math.min(from.columns, cellsAfterDrag(from.across, by.x));
      // Where fewer columns show than the chart is wide, its width stays until it is changed.
      next.width = across === from.shown ? size.width : across;
    }
    if (from.sides.down) {
      from.card.style.height = px(lengthAfterDrag(from.down, by.y));
      next.height = cellsAfterDrag(from.down, by.y);
    }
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
    letGo(from);
  }

  function step(event: KeyboardEvent<HTMLButtonElement>) {
    const by = STEPS[event.key];
    if (by) {
      event.preventDefault();
      onResize({ width: size.width + by.width, height: size.height + by.height });
    }
  }

  const dragging = (sides: Sides) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => begin(event, sides),
    onPointerMove: follow,
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
  });

  return (
    <>
      {/* The edges are the pointer's: the corner, a button, is also the keyboard's. */}
      <div
        aria-hidden="true"
        data-resize-edge="right"
        {...dragging(RIGHT_EDGE)}
        className={`${EDGE} top-4 -right-1.5 bottom-7 w-3 cursor-ew-resize after:top-1/2 after:right-1 after:h-10 after:w-0.5 after:-translate-y-1/2 pointer-coarse:bottom-11 pointer-coarse:w-5`}
      />
      <div
        aria-hidden="true"
        data-resize-edge="bottom"
        {...dragging(BOTTOM_EDGE)}
        className={`${EDGE} right-7 -bottom-1.5 left-4 h-3 cursor-ns-resize after:bottom-1 after:left-1/2 after:h-0.5 after:w-10 after:-translate-x-1/2 pointer-coarse:right-11 pointer-coarse:h-5`}
      />
      <button
        type="button"
        aria-label={label}
        aria-describedby={hintId}
        {...dragging(CORNER)}
        onKeyDown={step}
        className="absolute right-0 bottom-0 flex size-7 cursor-nwse-resize touch-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-11"
      >
        <MoveDiagonal2Icon aria-hidden="true" className="size-3.5" />
      </button>
    </>
  );
}
