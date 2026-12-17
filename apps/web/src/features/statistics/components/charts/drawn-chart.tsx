import type { StatisticShape } from '@toppo-tracker/shared';
import { BarsChart } from './bars-chart.tsx';
import type { ChartProps } from './chart-frame.tsx';
import { ColumnsChart } from './columns-chart.tsx';
import { DonutChart } from './donut-chart.tsx';
import { LineChart } from './line-chart.tsx';

/** The shapes that are drawn: a figure alone is written. */
export type DrawnShape = Exclude<StatisticShape, 'number'>;

/**
 * A chart drawn as its shape says. Everything that draws is behind this one door, which the page
 * opens only when it has a chart to show: the rest of the app does not carry the drawing library.
 */
export function DrawnChart({ shape, ...chart }: ChartProps & { shape: DrawnShape }) {
  switch (shape) {
    case 'bars':
      return <BarsChart {...chart} />;
    case 'columns':
      return <ColumnsChart {...chart} />;
    case 'donut':
      return <DonutChart {...chart} />;
    case 'line':
    // Created and closed: two lines through the same weeks.
    case 'flow':
      return <LineChart {...chart} />;
  }
}
