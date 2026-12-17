import { cn } from '@toppo-tracker/ui';
import type { ReactElement } from 'react';
import { ResponsiveContainer, type TooltipContentProps } from 'recharts';
import type { ChartPoint } from '../../models/chart.model.ts';

/** What every chart is given. */
export interface ChartProps {
  /** What the chart is called, for those who hear it. */
  title: string;
  /** What its points are: `Status`, `Week`. */
  heading: string;
  /** The names of the series: one, or two. */
  series: readonly string[];
  points: readonly ChartPoint[];
  format: (value: number) => string;
  /** Whether the figures are whole numbers: no half issue along the scale. */
  whole: boolean;
}

/** The theme's own colors, by name: the drawing follows the theme as the rest of the page does. */
export const INK = {
  accent: 'var(--color-primary)',
  text: 'var(--color-foreground)',
  muted: 'var(--color-muted-foreground)',
  line: 'var(--color-border)',
  strong: 'var(--color-border-strong)',
  hover: 'var(--color-surface-hover)',
  surface: 'var(--color-surface)',
} as const;

/** Two series, in their fixed order: a pair told apart by any color vision. */
const SERIES_COLORS = ['var(--color-status-blue)', 'var(--color-status-pink)'] as const;

/** One series wears the accent; two, their own colors, whichever is drawn. */
export const seriesColor = (series: readonly string[], at: number): string =>
  series.length > 1 ? (SERIES_COLORS[at] ?? INK.accent) : INK.accent;

/** How an axis reads: its words, no line of its own. */
export const AXIS = {
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  tick: { fill: INK.muted, fontSize: 12 },
} as const;

/** How long a chart takes to draw itself, in milliseconds: seen, never waited for. */
export const DRAWN_IN = 500;

/** Where a series keeps its figure in a row. */
export const valueKey = (at: number) => `v${at}`;

/** The points as the drawing reads them: a row each, a figure for each series. */
export function rowsOf(points: readonly ChartPoint[]) {
  return points.map(({ label, tick, values }) => ({
    label,
    tick: tick ?? label,
    ...Object.fromEntries(values.map((value, at) => [valueKey(at), value])),
  }));
}

/** What shows beside the pointer: the point, and its figure in each series. */
export function ChartTooltip({
  active,
  label,
  items,
  format,
}: {
  active: boolean | undefined;
  label: string;
  /** Named when the chart has several series. */
  items: readonly { name?: string | undefined; value: number; color: string }[];
  format: (value: number) => string;
}) {
  if (!active || items.length === 0) {
    return null;
  }
  return (
    <div className="flex min-w-32 flex-col gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs shadow-lg">
      <p className="m-0 font-medium text-foreground">{label}</p>
      {items.map(({ name, value, color }) => (
        <p key={name ?? label} className="m-0 flex items-center gap-2 text-muted-foreground">
          {/* The data's own color: the series, or the slice. */}
          <span className="size-2 shrink-0 rounded-[2px]" style={{ backgroundColor: color }} />
          {name ? <span>{name}</span> : null}
          <span className="ml-auto pl-2 font-medium text-foreground tabular-nums">
            {format(value)}
          </span>
        </p>
      ))}
    </div>
  );
}

/** What the drawing shows beside the pointer, from what it knows of the point under it. */
export const tooltipOf =
  (series: readonly string[], format: (value: number) => string) =>
  ({ active, payload, label }: TooltipContentProps) => (
    <ChartTooltip
      active={active}
      label={String(label ?? '')}
      format={format}
      items={payload.map(({ name, value, color }, at) => ({
        name: series.length > 1 ? String(name) : undefined,
        value: Number(value),
        color: color ?? seriesColor(series, at),
      }))}
    />
  );

/**
 * What every chart with axes stands in: a table that tells each figure to screen readers, the
 * drawing staying silent; a legend with their totals when there are two series (one is named by
 * the chart's title); and the drawing, as large as its card lets it be, or as high as it asks.
 */
export function ChartFrame({
  title,
  heading,
  series,
  points,
  format,
  height,
  children,
}: Omit<ChartProps, 'whole'> & {
  /** A height of its own, in pixels: the card then scrolls. */
  height?: number;
  children: ReactElement;
}) {
  const totalOf = (at: number) => points.reduce((sum, { values }) => sum + (values[at] ?? 0), 0);

  return (
    <figure className="m-0 flex h-full min-h-44 flex-col gap-3">
      {/* In a box of its own: a table is as wide as its words, whatever width it is given, and
          would scroll what it is in sideways. */}
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">{heading}</th>
              {series.map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {points.map(({ key, label, values }) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                {series.map((name, at) => (
                  <td key={name}>{format(values[at] ?? 0)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {series.length > 1 ? (
        <ul aria-hidden="true" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm">
          {series.map((name, at) => (
            <li key={name} className="flex items-center gap-2 text-muted-foreground">
              <span
                className="size-2.5 rounded-[2px]"
                style={{ backgroundColor: seriesColor(series, at) }}
              />
              <span className="text-foreground">{name}</span>
              <span className="tabular-nums">{format(totalOf(at))}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div
        aria-hidden="true"
        className={cn('text-xs', height === undefined ? 'min-h-0 flex-1' : 'shrink-0')}
        // The data itself: a bar lying down for each point.
        style={height === undefined ? undefined : { height }}
      >
        {/* Drawn at once at a likely size, then at its own. */}
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 320, height: 200 }}
        >
          {children}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
