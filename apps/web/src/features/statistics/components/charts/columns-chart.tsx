import { prefersLessMotion } from '@toppo-tracker/ui';
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from 'recharts';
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

/** Past this many columns, their figures would run into one another: a scale reads them. */
const LABELLED_MAX = 12;

/**
 * Points compared by columns standing on one baseline. A few columns carry their figures; more
 * are read against a scale. Pointing at a column tells its figure.
 */
export function ColumnsChart(props: ChartProps) {
  const { series, points, format, whole } = props;
  const rows = rowsOf(points);
  const ticks = new Map(rows.map(({ label, tick }) => [label, tick]));
  const labelled = series.length === 1 && points.length <= LABELLED_MAX;

  return (
    <ChartFrame {...props}>
      <BarChart
        data={rows}
        accessibilityLayer={false}
        margin={{ top: labelled ? 20 : 8, right: 4, bottom: 0, left: 4 }}
        barCategoryGap="22%"
      >
        <CartesianGrid vertical={false} stroke={INK.line} />
        <XAxis
          {...AXIS}
          dataKey="label"
          interval="preserveStartEnd"
          tickFormatter={(label: string) => ticks.get(label) ?? label}
        />
        {labelled ? null : (
          <YAxis {...AXIS} width="auto" allowDecimals={!whole} tickFormatter={format} />
        )}
        <Tooltip
          cursor={{ fill: INK.hover }}
          isAnimationActive={false}
          content={tooltipOf(series, format)}
        />
        {series.map((name, at) => (
          <Bar
            key={name}
            dataKey={valueKey(at)}
            name={name}
            fill={seriesColor(series, at)}
            radius={[4, 4, 0, 0]}
            maxBarSize={56}
            isAnimationActive={!prefersLessMotion()}
            animationDuration={DRAWN_IN}
          >
            {labelled ? (
              <LabelList
                position="top"
                fill={INK.text}
                fontSize={12}
                fontWeight={600}
                formatter={(value) => (typeof value === 'number' ? format(value) : '')}
              />
            ) : null}
          </Bar>
        ))}
      </BarChart>
    </ChartFrame>
  );
}
