import { prefersLessMotion } from '@toppo-tracker/ui';
import { Bar, BarChart, LabelList, Tooltip, XAxis, YAxis } from 'recharts';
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

/** The room a bar takes down the chart, and the least a chart is high. */
const ROW_HEIGHT = 36;
const HEIGHT_MIN = 96;

/** The room a figure takes after its bar, by the letters it has: about seven pixels each. */
const LETTER_WIDTH = 7;
const FIGURE_GAP = 14;

/** A name longer than this is cut along the axis: the pointer tells it whole. */
const NAME_MAX = 22;

const shortened = (name: string) =>
  name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1).trimEnd()}…` : name;

/**
 * Points compared by bars lying from one baseline, each beside its name and before its figure:
 * the shape that reads names of any length. As high as its points are many: its card scrolls.
 */
export function BarsChart(props: ChartProps) {
  const { series, points, format } = props;
  const longest = Math.max(
    0,
    ...points.flatMap(({ values }) => values.map((value) => format(value).length)),
  );

  return (
    <ChartFrame {...props} height={Math.max(HEIGHT_MIN, points.length * ROW_HEIGHT)}>
      <BarChart
        layout="vertical"
        data={rowsOf(points)}
        accessibilityLayer={false}
        // Room for the figure after the longest bar.
        margin={{ top: 0, right: FIGURE_GAP + longest * LETTER_WIDTH, bottom: 0, left: 0 }}
        barCategoryGap="28%"
      >
        <XAxis type="number" hide />
        <YAxis
          {...AXIS}
          type="category"
          dataKey="label"
          width="auto"
          interval={0}
          tickFormatter={shortened}
        />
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
            radius={[0, 4, 4, 0]}
            maxBarSize={22}
            isAnimationActive={!prefersLessMotion()}
            animationDuration={DRAWN_IN}
          >
            <LabelList
              position="right"
              fill={INK.text}
              fontSize={12}
              fontWeight={600}
              formatter={(value) => (typeof value === 'number' ? format(value) : '')}
            />
          </Bar>
        ))}
      </BarChart>
    </ChartFrame>
  );
}
