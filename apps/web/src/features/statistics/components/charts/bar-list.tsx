import type { PaletteColor } from '@toppo-tracker/shared';
import { cn, swatchClassName } from '@toppo-tracker/ui';

export interface BarRow {
  key: string;
  label: string;
  value: number;
  /** A color that names the row (a status's, a project's): shown beside its name, not on its bar. */
  swatch?: PaletteColor | null;
}

/**
 * Rows compared by one measure: a name, its figure, and a bar from a common baseline, the largest
 * setting the scale. One accent for every bar: their lengths say the measure, their names say
 * which. Read as a list, figures included; the bars themselves add nothing to hear.
 */
export function BarList({
  rows,
  format,
}: {
  rows: readonly BarRow[];
  format: (value: number) => string;
}) {
  const top = Math.max(0, ...rows.map(({ value }) => value));
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map(({ key, label, value, swatch }) => (
        <li key={key} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-foreground">
              {swatch ? (
                <span
                  aria-hidden="true"
                  className={cn('size-2 shrink-0 rounded-full', swatchClassName(swatch))}
                />
              ) : null}
              <span className="truncate">{label}</span>
            </span>
            <span className="shrink-0 text-muted-foreground tabular-nums">{format(value)}</span>
          </div>
          <div aria-hidden="true" className="h-2 rounded-r-[4px] bg-surface-hover">
            <div
              className="h-full rounded-r-[4px] bg-primary"
              // The data itself: how far the bar reaches.
              style={{ width: `${top > 0 ? (value / top) * 100 : 0}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
