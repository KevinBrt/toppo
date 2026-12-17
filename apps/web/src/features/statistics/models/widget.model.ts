import type { StatisticShape } from '@toppo-tracker/shared';
import type { StatisticQuery } from '../api/statistics.api.ts';

/** What a chart asks of the issues, apart from where it reads them. */
export type WidgetQuestion = Omit<StatisticQuery, 'projectKey'>;

/** A chart of the dashboard, as the screen shows and changes it. */
export interface Widget {
  /** Stable while the page shows: the chart's id, or a name of its own until it is saved. */
  key: string;
  /** Its id once the server keeps it: saved with it, it stays the same chart. */
  id?: string | undefined;
  title: string;
  /** The project it is pinned to; `null` when it follows the page's choice. */
  projectKey: string | null;
  /** That project's name, for its badge. */
  projectName: string | null;
  /** Pinned to a project one no longer sees statistics in. */
  lost: boolean;
  shape: StatisticShape;
  /** The columns and rows it takes in the dashboard's grid. */
  width: number;
  height: number;
  question: WidgetQuestion;
}

/** The columns and rows a chart takes. */
export type WidgetSize = Pick<Widget, 'width' | 'height'>;

/** What the editor of a chart sets. */
export type WidgetFields = Pick<
  Widget,
  'title' | 'projectKey' | 'projectName' | 'shape' | 'question'
>;
