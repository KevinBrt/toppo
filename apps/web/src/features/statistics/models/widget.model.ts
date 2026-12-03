import type { StatisticShape } from '@toppo-tracker/shared';
import type { StatisticQuery } from '../api/statistics.api.ts';

/** What a chart asks of the issues, apart from where it reads them. */
export type WidgetQuestion = Omit<StatisticQuery, 'projectKey'>;

/** A chart of the dashboard, as the screen shows and changes it. */
export interface Widget {
  /** Stable while the page shows: the chart's id, or a name of its own for a default chart. */
  key: string;
  title: string;
  /** The project it is pinned to; `null` when it follows the page's choice. */
  projectKey: string | null;
  /** That project's name, for its badge. */
  projectName: string | null;
  /** Pinned to a project one no longer sees statistics in. */
  lost: boolean;
  shape: StatisticShape;
  question: WidgetQuestion;
}

/** What the editor of a chart sets. */
export type WidgetFields = Pick<
  Widget,
  'title' | 'projectKey' | 'projectName' | 'shape' | 'question'
>;
