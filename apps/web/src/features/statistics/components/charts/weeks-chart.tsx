import { cn } from '@toppo-tracker/ui';
import { useState } from 'react';

export interface WeekColumn {
  /** The week's Monday, `2026-11-30`. */
  key: string;
  /** How the week reads in full: `Week of 30 Nov`. */
  label: string;
  /** How it reads under the chart, short: `30 Nov`. */
  tick: string;
  values: readonly [number, number];
}

/** The two series, in their fixed order: a pair told apart by any color vision. */
const SERIES_CLASSES = ['bg-status-blue', 'bg-status-pink'] as const;

/**
 * Two counts by week, side by side from one baseline, on one scale. The series are named in a
 * legend with their totals; pointing at a week reads its two figures in words; a table tells
 * every figure to screen readers, the drawing itself staying silent.
 */
export function WeeksChart({
  title,
  series,
  weeks,
  weekHeading,
  format,
}: {
  /** The table's caption. */
  title: string;
  /** The names of the two series. */
  series: readonly [string, string];
  weeks: readonly WeekColumn[];
  /** The heading of the table's first column. */
  weekHeading: string;
  format: (value: number) => string;
}) {
  const [pointed, setPointed] = useState<string | null>(null);
  const top = Math.max(1, ...weeks.flatMap(({ values }) => values));
  const totals = [0, 1].map((at) => weeks.reduce((sum, { values }) => sum + (values[at] ?? 0), 0));
  const shown = weeks.find(({ key }) => key === pointed);
  // A few dates under the chart, from its left to its right: every week named would run into
  // its neighbors.
  const ticks = [
    ...new Set(
      [weeks[0], weeks[Math.floor(weeks.length / 2)], weeks.at(-1)].map((week) => week?.tick),
    ),
  ].filter((tick) => tick !== undefined);

  return (
    <figure className="m-0 flex flex-col gap-3">
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{weekHeading}</th>
            {series.map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map(({ key, label, values }) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td>{format(values[0])}</td>
              <td>{format(values[1])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul aria-hidden="true" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm">
        {series.map((name, at) => (
          <li key={name} className="flex items-center gap-2 text-muted-foreground">
            <span className={cn('size-2.5 rounded-[2px]', SERIES_CLASSES[at])} />
            <span className="text-foreground">{name}</span>
            <span className="tabular-nums">{format(totals[at] ?? 0)}</span>
          </li>
        ))}
      </ul>
      <div aria-hidden="true">
        <div className="flex items-start gap-2">
          <span className="w-6 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
            {format(top)}
          </span>
          <div
            className="flex h-40 min-w-0 flex-1 items-end border-t border-b border-border"
            onPointerLeave={() => setPointed(null)}
          >
            {weeks.map(({ key, values }) => (
              <div
                key={key}
                onPointerEnter={() => setPointed(key)}
                className={cn(
                  'flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 px-px',
                  pointed === key && 'bg-surface-hover',
                )}
              >
                {values.map((value, at) => (
                  <div
                    // The two bars of a week, in the order of the series.
                    key={SERIES_CLASSES[at]}
                    className={cn('w-full max-w-3 rounded-t-[4px]', SERIES_CLASSES[at])}
                    // The data itself: how high the bar reaches; a count of one still shows.
                    style={{ height: value > 0 ? `max(2px, ${(value / top) * 100}%)` : 0 }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1 flex justify-between pl-8 text-xs text-muted-foreground">
          {ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <p className="mt-2 min-h-5 text-sm text-muted-foreground">
          {shown
            ? `${shown.label} · ${series[0]} ${format(shown.values[0])} · ${series[1]} ${format(shown.values[1])}`
            : ''}
        </p>
      </div>
    </figure>
  );
}
