import { type RefObject, useLayoutEffect, useRef } from 'react';

/** How what changes place or size gets there: quick to leave, slow to arrive. */
export const GLIDE = { duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' } as const;

/** Whether the reader asked for less motion: what would glide then goes at once. */
export const prefersLessMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Where a cell lies in its grid as laid out, whatever is sliding it meanwhile. */
interface Place {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The grid as last drawn. */
interface Drawn {
  width: number;
  places: ReadonlyMap<string, Place>;
}

const SLIDE = 'layout-slide';
const GROW = 'layout-grow';
const px = (length: number) => `${length}px`;

function placeIn(grid: HTMLElement, cell: HTMLElement): Place {
  // Offsets leave transforms aside: where the cell lies, not where its slide shows it.
  const inside = cell.offsetParent === grid;
  return {
    left: cell.offsetLeft - (inside ? 0 : grid.offsetLeft),
    top: cell.offsetTop - (inside ? 0 : grid.offsetTop),
    width: cell.offsetWidth,
    height: cell.offsetHeight,
  };
}

const running = (element: HTMLElement, id: string) =>
  element.getAnimations().filter((animation) => animation.id === id);

/** Starts a motion in place of the one of its kind the element was in. */
function restart(element: HTMLElement, id: string, keyframes: Keyframe[]) {
  for (const animation of running(element, id)) {
    animation.cancel();
  }
  element.animate(keyframes, GLIDE).id = id;
}

/**
 * What takes a cell from where and how large it was seen to where and how large it now lies:
 * measured here, started by the caller once every cell is measured.
 */
function motionsOf(cell: HTMLElement, was: Place, now: Place): Array<() => void> {
  const motions: Array<() => void> = [];
  if (was.left !== now.left || was.top !== now.top) {
    // A cell still sliding starts from where it has got to, not from where it was going.
    const sliding = new DOMMatrixReadOnly(getComputedStyle(cell).transform);
    const from = `translate(${px(was.left + sliding.m41 - now.left)}, ${px(was.top + sliding.m42 - now.top)})`;
    motions.push(() => restart(cell, SLIDE, [{ transform: from }, { transform: 'none' }]));
  }
  const held = cell.firstElementChild;
  if (held instanceof HTMLElement && (was.width !== now.width || was.height !== now.height)) {
    const from =
      running(held, GROW).length > 0 ? { width: held.offsetWidth, height: held.offsetHeight } : was;
    motions.push(() =>
      restart(held, GROW, [
        { width: px(from.width), height: px(from.height) },
        { width: px(now.width), height: px(now.height) },
      ]),
    );
  }
  return motions;
}

const appear = (cell: HTMLElement) => () => {
  cell.animate(
    [
      { opacity: 0, transform: 'translateY(1rem) scale(0.97)' },
      { opacity: 1, transform: 'none' },
    ],
    GLIDE,
  );
};

/**
 * Lets the cells of a grid glide to where each new layout puts them, instead of jumping there.
 * After every drawing, a cell that changed place slides from where it was seen, what it holds
 * (its first child) grows or shrinks from the size it had, and a cell that was not there rises
 * in among the others. The grid lays the cells out; this only shows them getting there.
 *
 * Through the Web Animations API: no style of ours in the page, which the CSP would refuse.
 * Nothing moves for a reader who asked for less motion, nor between two widths of the grid (a
 * window resized is another layout, not a move).
 */
export function useLayoutMotion(
  grid: RefObject<HTMLElement | null>,
  /** What names a cell among the grid's children; those without a name are left alone. */
  keyOf: (cell: HTMLElement) => string | undefined,
): void {
  const drawn = useRef<Drawn | null>(null);

  // After every drawing: only the grid knows where its cells went.
  useLayoutEffect(() => {
    const element = grid.current;
    if (!element) {
      return;
    }
    const cells = [...element.children].flatMap((child) => {
      const key = child instanceof HTMLElement ? keyOf(child) : undefined;
      return child instanceof HTMLElement && key !== undefined ? [{ cell: child, key }] : [];
    });
    const before = drawn.current;
    const places = new Map(cells.map(({ cell, key }) => [key, placeIn(element, cell)]));
    drawn.current = { width: element.offsetWidth, places };
    if (!before || before.width !== element.offsetWidth || prefersLessMotion()) {
      return;
    }
    // Other cells altogether are another grid: none of them came from anywhere.
    if (!cells.some(({ key }) => before.places.has(key))) {
      return;
    }
    const motions = cells.flatMap(({ cell, key }) => {
      const was = before.places.get(key);
      const now = places.get(key);
      if (!now) {
        return [];
      }
      return was ? motionsOf(cell, was, now) : [appear(cell)];
    });
    for (const start of motions) {
      start();
    }
  });
}
