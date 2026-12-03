import {
  type Announcements,
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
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
import { CSS } from '@dnd-kit/utilities';
import { GripVerticalIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn.util.ts';
import type { SortableListMessages } from './sortable-list.tsx';

/** Cells are of several sizes: none makes room while another moves, the place aimed at shows. */
const stayInPlace = () => null;

/**
 * A grid put in order by dragging each cell's handle, in every direction: with a mouse, a finger,
 * or the keyboard (Space, the arrows, Space), each move announced to screen readers. A cell
 * dropped on another takes its place; the grid lays them out again.
 */
export function SortableGrid<Item extends { key: string }>({
  items,
  nameOf,
  messages,
  onReorder,
  renderItem,
  itemClassName,
  className,
}: {
  items: readonly Item[];
  /** What a cell is called, for its handle's label and the announcements. */
  nameOf: (item: Item) => string;
  messages: SortableListMessages;
  onReorder: (items: Item[]) => void;
  /** What a cell holds, given its drag handle to place. */
  renderItem: (item: Item, handle: ReactNode) => ReactNode;
  /** The classes of a cell: the columns and rows it takes. */
  itemClassName?: (item: Item) => string;
  className?: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const indexOf = (key: UniqueIdentifier) => items.findIndex((item) => item.key === key);
  const named = (key: UniqueIdentifier) => {
    const item = items[indexOf(key)];
    return item ? nameOf(item) : '';
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => messages.picked(named(active.id)),
    onDragOver: ({ active, over }) =>
      over ? messages.over(named(active.id), indexOf(over.id) + 1, items.length) : undefined,
    onDragEnd: ({ active, over }) =>
      over ? messages.dropped(named(active.id), indexOf(over.id) + 1, items.length) : undefined,
    onDragCancel: ({ active }) => messages.cancelled(named(active.id)),
  };

  function reorder({ active, over }: DragEndEvent) {
    if (over && active.id !== over.id) {
      onReorder(arrayMove([...items], indexOf(active.id), indexOf(over.id)));
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: messages.instructions },
      }}
      onDragEnd={reorder}
    >
      <SortableContext items={items.map(({ key }) => key)} strategy={stayInPlace}>
        <div className={className}>
          {items.map((item) => (
            <SortableCell
              key={item.key}
              id={item.key}
              name={nameOf(item)}
              messages={messages}
              className={itemClassName?.(item)}
            >
              {(handle) => renderItem(item, handle)}
            </SortableCell>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableCell({
  id,
  name,
  messages,
  className,
  children,
}: {
  id: string;
  name: string;
  messages: SortableListMessages;
  className: string | undefined;
  children: (handle: ReactNode) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging, isOver } =
    useSortable({ id, attributes: { roleDescription: messages.roleDescription } });

  return (
    <div
      ref={setNodeRef}
      data-widget-cell=""
      // Where the cell is while it moves: set through the DOM, which the CSP allows.
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn(
        'min-w-0 rounded-xl',
        isDragging && 'relative z-10 opacity-90 shadow-lg',
        // The place the moving cell would take.
        isOver && !isDragging && 'outline-2 outline-offset-2 outline-ring',
        className,
      )}
    >
      {children(
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={messages.move(name)}
          className="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing pointer-coarse:size-11"
        >
          <GripVerticalIcon aria-hidden="true" className="size-4" />
        </button>,
      )}
    </div>
  );
}
