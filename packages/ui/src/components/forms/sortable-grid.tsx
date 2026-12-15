import {
  type Announcements,
  type CollisionDetection,
  closestCenter,
  DndContext,
  DragOverlay,
  type DropAnimation,
  defaultDropAnimationSideEffects,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { GripVerticalIcon } from 'lucide-react';
import { type PointerEvent, type ReactNode, useRef, useState } from 'react';
import { cn } from '../../lib/cn.util.ts';
import { GLIDE, prefersLessMotion, useLayoutMotion } from '../../lib/layout-motion.util.ts';
import type { SortableListMessages } from './sortable-list.tsx';

/** What a cell is moved by, for it to place. */
export interface SortableGrip {
  /** The button that moves the cell with the keyboard, and shows that it moves. */
  handle: ReactNode;
  /**
   * What makes a band of the cell, its header, the place it is dragged by: to put on that
   * element. What is pressed inside the band, a button or a link, keeps its own use.
   */
  band: {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    className: string;
  };
}

/**
 * Cells are of several sizes, so none is shifted by a guess of where it would go: the cells are
 * put in their new order as the move goes, the grid lays them out, and each glides from where it
 * was to where it now is (`useLayoutMotion`).
 */
const laidOutByTheGrid = () => null;
const never = () => false;

/**
 * The cell the pointer is over, and no other: cells of several sizes are too far from one
 * another's centres for the nearest to be the one meant. The keyboard has no pointer: the cell
 * it moves goes to the nearest.
 */
const underThePointer: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

const CONTROLS = 'button, a, input, select, textarea, [role="button"], [contenteditable]';

/** Whether what was pressed in a band has a use of its own: a button, a link, a menu it opened. */
function pressesAControl({ target, currentTarget }: PointerEvent<HTMLElement>): boolean {
  // What React hands up from a menu drawn elsewhere in the page is not in the band.
  if (!(target instanceof Element && currentTarget.contains(target))) {
    return true;
  }
  const control = target.closest(CONTROLS);
  return control !== null && control !== currentTarget && currentTarget.contains(control);
}

const keyOfCell = (cell: HTMLElement) => cell.dataset['sortableCell'];

/** The grip of a cell's picture, which moves nothing: the cell itself is the one held. */
const PICTURED: SortableGrip = {
  handle: (
    <span className="flex size-8 shrink-0 items-center justify-center text-foreground pointer-coarse:size-11">
      <GripVerticalIcon aria-hidden="true" className="size-4" />
    </span>
  ),
  band: { onPointerDown: () => undefined, className: 'cursor-grabbing' },
};

/** How a cell picked up shows that it left the grid: a little larger, a little askew. */
const LIFTED = { scale: '1.025', rotate: '-0.6deg' };
const FLAT = { scale: '1', rotate: '0deg' };

/** Lifts the picture of a cell as it appears under the pointer. */
function lift(picture: HTMLElement | null) {
  if (picture && !prefersLessMotion()) {
    picture.animate([FLAT, LIFTED], { ...GLIDE, duration: 160 });
  }
}

const hidesTheCell = defaultDropAnimationSideEffects({ styles: { active: { opacity: '0' } } });

/** A cell let go glides to its place, laid flat again on the way; the cell shows once there. */
const DROP: DropAnimation = {
  ...GLIDE,
  sideEffects: (dropped) => {
    dropped.dragOverlay.node.firstElementChild?.animate([LIFTED, FLAT], {
      ...GLIDE,
      fill: 'forwards',
    });
    return hidesTheCell(dropped);
  },
};

/** A move in progress: the cell picked up, and the order the cells are in meanwhile. */
interface Move {
  key: string;
  order: readonly string[];
}

/**
 * A grid put in order by dragging its cells, in every direction: with a mouse or a finger, by
 * the band each cell gives (its header), or with the keyboard by its handle (Space, the arrows,
 * Space), each move announced to screen readers. The cell picked up follows the pointer, lifted
 * off the grid, while a dashed place shows where it would land, the others gliding out of its
 * way as it goes; let go, it settles there. Whatever changes the layout (an order, a size, a cell added or removed) is
 * shown the same way: nothing jumps. Nothing moves while `disabled`: no grip.
 */
export function SortableGrid<Item extends { key: string }>({
  items,
  nameOf,
  messages,
  onReorder,
  renderItem,
  itemClassName,
  className,
  disabled = false,
  liftedKey = null,
}: {
  items: readonly Item[];
  /** What a cell is called, for its handle's label and the announcements. */
  nameOf: (item: Item) => string;
  messages: SortableListMessages;
  onReorder: (items: Item[]) => void;
  /** What a cell holds, given what it is moved by to place; nothing while nothing may move. */
  renderItem: (item: Item, grip: SortableGrip | null) => ReactNode;
  /** The classes of a cell: the columns and rows it takes. */
  itemClassName?: (item: Item) => string;
  className?: string;
  disabled?: boolean;
  /**
   * The cell lifted off its place by something else than a move (a resize that follows the
   * pointer): its place shows as when it is moved, and what it holds stays above the others.
   */
  liftedKey?: string | null;
}) {
  const sensors = useSensors(
    // A press that does not travel stays a click: the band holds buttons.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const grid = useRef<HTMLDivElement>(null);
  useLayoutMotion(grid, keyOfCell);
  const [move, setMove] = useState<Move | null>(null);
  /**
   * The cell the moving one last changed places with: once they have, the grid may put it under
   * the pointer again, and they would change places back and forth. It counts again once the
   * pointer has left it.
   */
  const lastOver = useRef<UniqueIdentifier | null>(null);
  const byKey = new Map(items.map((item) => [item.key, item]));
  const inOrder = (keys: readonly string[]) => keys.flatMap((key) => byKey.get(key) ?? []);
  const shown = move ? inOrder(move.order) : items;
  const moving = move ? byKey.get(move.key) : undefined;
  const positionOf = (key: UniqueIdentifier) => shown.findIndex((item) => item.key === key) + 1;
  const named = (key: UniqueIdentifier) => {
    const item = byKey.get(String(key));
    return item ? nameOf(item) : '';
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => messages.picked(named(active.id)),
    onDragOver: ({ active, over }) =>
      over ? messages.over(named(active.id), positionOf(over.id), shown.length) : undefined,
    onDragEnd: ({ active }) =>
      messages.dropped(named(active.id), positionOf(active.id), shown.length),
    onDragCancel: ({ active }) => messages.cancelled(named(active.id)),
  };

  function makeRoom(active: UniqueIdentifier, over: UniqueIdentifier | undefined) {
    const target = over === undefined || over === active ? null : over;
    if (target === lastOver.current) {
      return;
    }
    lastOver.current = target;
    if (target === null) {
      return;
    }
    setMove((current) => {
      if (!current) {
        return current;
      }
      const from = current.order.indexOf(String(active));
      const to = current.order.indexOf(String(target));
      return from < 0 || to < 0
        ? current
        : { ...current, order: arrayMove([...current.order], from, to) };
    });
  }

  function settle() {
    const order = move?.order;
    setMove(null);
    if (order?.some((key, at) => key !== items[at]?.key)) {
      onReorder(inOrder(order));
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={underThePointer}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: messages.instructions },
      }}
      onDragStart={({ active }) => {
        lastOver.current = null;
        setMove({ key: String(active.id), order: items.map(({ key }) => key) });
      }}
      // A pointer makes room as it travels, and only then: cells that glide under a pointer at
      // rest change nothing, or they could go on changing places by themselves.
      onDragMove={({ active, collisions, activatorEvent }) => {
        if (activatorEvent instanceof PointerEvent) {
          makeRoom(active.id, collisions?.[0]?.id);
        }
      }}
      onDragOver={({ active, over, activatorEvent }) => {
        if (!(activatorEvent instanceof PointerEvent)) {
          makeRoom(active.id, over?.id);
        }
      }}
      onDragEnd={settle}
      onDragCancel={() => setMove(null)}
    >
      <SortableContext items={shown.map(({ key }) => key)} strategy={laidOutByTheGrid}>
        <div ref={grid} className={cn(className, move && 'cursor-grabbing')}>
          {shown.map((item) => (
            <SortableCell
              key={item.key}
              id={item.key}
              name={nameOf(item)}
              messages={messages}
              className={itemClassName?.(item)}
              disabled={disabled}
              lifted={item.key === liftedKey}
              held={move !== null}
            >
              {(grip) => renderItem(item, grip)}
            </SortableCell>
          ))}
        </div>
      </SortableContext>
      <DragOverlay dropAnimation={prefersLessMotion() ? null : DROP}>
        {moving ? (
          // A picture of the cell, under the pointer: the cell itself stays in the grid, to be
          // read and to keep the focus.
          <div
            inert
            ref={lift}
            className="h-full scale-[1.025] -rotate-[0.6deg] rounded-xl shadow-lg ring-1 ring-primary/50"
          >
            {renderItem(moving, PICTURED)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function SortableCell({
  id,
  name,
  messages,
  className,
  disabled,
  lifted,
  held,
  children,
}: {
  id: string;
  name: string;
  messages: SortableListMessages;
  className: string | undefined;
  disabled: boolean;
  lifted: boolean;
  /** Whether a cell of the grid is being moved: this one or another. */
  held: boolean;
  children: (grip: SortableGrip | null) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useSortable({
    id,
    disabled,
    // The grid's own motion shows every change of layout: none is shown twice.
    animateLayoutChanges: never,
    attributes: { roleDescription: messages.roleDescription },
  });
  const grip: SortableGrip | null = disabled
    ? null
    : {
        handle: (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={messages.move(name)}
            className={cn(
              'flex size-8 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-11',
              held ? 'cursor-grabbing' : 'cursor-grab',
            )}
          >
            <GripVerticalIcon aria-hidden="true" className="size-4" />
          </button>
        ),
        band: {
          onPointerDown: (event) => {
            if (!pressesAControl(event)) {
              listeners?.['onPointerDown']?.(event);
            }
          },
          className: cn('touch-none select-none', held ? 'cursor-grabbing' : 'cursor-grab'),
        },
      };

  return (
    <div
      ref={setNodeRef}
      data-sortable-cell={id}
      className={cn('min-w-0', lifted && 'relative z-10', className)}
    >
      {/* What the cell holds grows and shrinks to the cell's size; the place it left shows. */}
      <div
        className={cn(
          'h-full rounded-xl',
          // Striped and dashed: a place, not a card. An outline, which takes no room in it.
          (isDragging || lifted) &&
            '-outline-offset-2 bg-[repeating-linear-gradient(135deg,var(--color-primary-subtle)_0_10px,transparent_10px_20px)] outline-2 outline-primary/60 outline-dashed',
        )}
      >
        {/* Unseen, not gone: its handle keeps the focus the keyboard moves it with. */}
        <div className={cn('h-full', isDragging && 'opacity-0')}>{children(grip)}</div>
      </div>
    </div>
  );
}
