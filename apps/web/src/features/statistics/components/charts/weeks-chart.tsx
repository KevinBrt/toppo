import { cn } from '@toppo-tracker/ui';
import { useState } from 'react';

export interface WeekColumn {
  /** The week's Monday, `2026-11-30`. */
  key: string;
  /** How the week reads in full: `Week of 30 Nov`. */
  label: string;
  /** How it reads under the chart, short: `30 Nov`. */
  tick: string;
  /** One figure for each series, in their order. */
  values: readonly number[];
}

/** The series, in their fixed order: a pair told apart by any color vision. */
const SERIES_CLASSES = ['bg-status-blue', 'bg-status-pink'] as const;

/**
 * One or two figures by week, side by side from one baseline, on one scale. Two series are named
 * in a legend with their totals (one is named by the chart's title); pointing at a week reads
 * its figures in words; a table tells every figure to screen readers, the drawing staying silent.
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
  /** The names of the series: one or two. */
  series: readonly string[];
  weeks: readonly WeekColumn[];
  /** The heading of the table's first column. */
  weekHeading: string;
  format: (value: number) => string;
}) {
  const [pointed, setPointed] = useState<string | null>(null);
  const top = Math.max(0, ...weeks.flatMap(({ values }) => values)) || 1;
  const totalOf = (at: number) => weeks.reduce((sum, { values }) => sum + (values[at] ?? 0), 0);
  const shown = weeks.find(({ key }) => key === pointed);
  // A few dates under the chart, from its left to its right: every week named would run into
  // its neighbors.
  const ticks = [
    ...new Set(
      [weeks[0], weeks[Math.floor(weeks.length / 2)], weeks.at(-1)].map((week) => week?.tick),
    ),
  ].filter((tick) => tick !== undefined);
  const several = series.length > 1;

  return (
    <figure className="m-0 flex h-full min-h-52 flex-col gap-3">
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
              {series.map((name, at) => (
                <td key={name}>{format(values[at] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {several ? (
        <ul aria-hidden="true" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm">
          {series.map((name, at) => (
            <li key={name} className="flex items-center gap-2 text-muted-foreground">
              <span className={cn('size-2.5 rounded-[2px]', SERIES_CLASSES[at])} />
              <span className="text-foreground">{name}</span>
              <span className="tabular-nums">{format(totalOf(at))}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div aria-hidden="true" className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 items-start gap-2">
          <span className="w-6 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
            {format(top)}
          </span>
          <div
            // As high as its card lets it be.
            className="flex h-full min-w-0 flex-1 items-end border-t border-b border-border"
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
                {series.map((name, at) => {
                  const value = values[at] ?? 0;
                  return (
                    <div
                      key={name}
                      className={cn('w-full max-w-3 rounded-t-[4px]', SERIES_CLASSES[at])}
                      // The data itself: how high the bar reaches; the smallest still shows.
                      style={{ height: value > 0 ? `max(2px, ${(value / top) * 100}%)` : 0 }}
                    />
                  );
                })}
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
            ? [
                shown.label,
                ...series.map((name, at) => {
                  const value = format(shown.values[at] ?? 0);
                  return several ? `${name} ${value}` : value;
                }),
              ].join(' · ')
            : ''}
        </p>
      </div>
    </figure>
  );
}
