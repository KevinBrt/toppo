import type { PaletteColor } from '@toppo-tracker/shared';

/** What a chart compares: a group of issues, or a week. */
export interface ChartPoint {
  key: string;
  /** Its name in full: `In progress`, `Week of 30 Nov`. */
  label: string;
  /** Its name along the chart, short: `30 Nov`; its label when absent. */
  tick?: string;
  /** One figure for each series, in their order. */
  values: readonly number[];
  /** The color of its own (a status's, a project's), if it has one. */
  color?: PaletteColor | null;
  /** When it stands for the groups too small to show apart: how many they are. */
  rest?: number;
}
