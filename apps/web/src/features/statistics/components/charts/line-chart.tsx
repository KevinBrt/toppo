import { prefersLessMotion } from '@toppo-tracker/ui';
import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AXIS,
  ChartFrame,
  type ChartProps,
  DRAWN_IN,
  INK,
  rowsOf,
  seriesColor,
  tooltipOf,
  valueKey,
} from './chart-frame.tsx';

/** Past this many points, a dot on each would hide the line. */
const DOTTED_MAX = 16;

/**
 * Figures through time, one line a series over a wash of its color, on one scale: what rose and
 * what fell reads at a glance. Pointing at a moment tells its figures.
 */
export function LineChart(props: ChartProps) {
  const { series, points, format, whole } = props;
  const id = useId();
  const rows = rowsOf(points);
  const ticks = new Map(rows.map(({ label, tick }) => [label, tick]));

  return (
    <ChartFrame {...props}>
      <AreaChart
        data={rows}
        accessibilityLayer={false}
        margin={{ top: 8, right: 12, bottom: 0, left: 4 }}
      >
        <defs>
          {series.map((name, at) => (
            <linearGradient key={name} id={`${id}-${at}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={seriesColor(series, at)} stopOpacity={0.28} />
              <stop offset="95%" stopColor={seriesColor(series, at)} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke={INK.line} />
        <XAxis
          {...AXIS}
          dataKey="label"
          interval="preserveStartEnd"
          tickFormatter={(label: string) => ticks.get(label) ?? label}
        />
        <YAxis {...AXIS} width="auto" allowDecimals={!whole} tickFormatter={format} />
        <Tooltip
          cursor={{ stroke: INK.strong }}
          isAnimationActive={false}
          content={tooltipOf(series, format)}
        />
        {series.map((name, at) => (
          <Area
            key={name}
            type="monotone"
            dataKey={valueKey(at)}
            name={name}
            stroke={seriesColor(series, at)}
            strokeWidth={2}
            fill={`url(#${id}-${at})`}
            dot={
              points.length <= DOTTED_MAX
                ? { r: 3, fill: INK.surface, stroke: seriesColor(series, at), strokeWidth: 2 }
                : false
            }
            activeDot={{ r: 4, stroke: INK.surface, strokeWidth: 2 }}
            isAnimationActive={!prefersLessMotion()}
            animationDuration={DRAWN_IN}
          />
        ))}
      </AreaChart>
    </ChartFrame>
  );
}
