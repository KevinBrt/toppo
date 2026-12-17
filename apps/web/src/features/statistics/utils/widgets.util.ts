import {
  STATISTIC_DEFAULT_SIZES,
  STATISTIC_SIZE_MAX,
  STATISTIC_SIZE_MIN,
  type StatisticDashboardRequest,
  type StatisticWidget,
} from '@toppo-tracker/shared';
import type { Widget, WidgetFields, WidgetSize } from '../models/widget.model.ts';

/** How far back the default charts of time read: the weeks of the flow, the days of the average. */
export const FLOW_WEEKS = 12;
export const RESOLUTION_DAYS = 30;

/** The titles of the default charts, in the reader's language. */
export interface DefaultTitles {
  open: string;
  resolution: string;
  byStatus: string;
  byPriority: string;
  byAssignee: string;
  byProject: string;
  flow: string;
}

/**
 * The charts everyone starts with, until they make the dashboard their own: two figures, then
 * each grouping in the shape that reads it best (a few statuses as columns, the share of each
 * priority as a ring, names of any length as bars), then what was created and closed.
 */
export function defaultWidgets(titles: DefaultTitles): Widget[] {
  const chart = (key: keyof DefaultTitles, rest: Pick<Widget, 'shape' | 'question'>): Widget => ({
    key: `default-${key}`,
    title: titles[key],
    projectKey: null,
    projectName: null,
    lost: false,
    ...STATISTIC_DEFAULT_SIZES[rest.shape],
    ...rest,
  });
  return [
    chart('open', { shape: 'number', question: { state: 'open' } }),
    chart('resolution', {
      shape: 'number',
      question: { measure: 'resolutionTime', days: RESOLUTION_DAYS },
    }),
    chart('byStatus', { shape: 'columns', question: { state: 'open', groupBy: 'status' } }),
    chart('byPriority', { shape: 'donut', question: { state: 'open', groupBy: 'priority' } }),
    chart('byAssignee', { shape: 'bars', question: { state: 'open', groupBy: 'assignee' } }),
    chart('byProject', { shape: 'bars', question: { state: 'open', groupBy: 'project' } }),
    chart('flow', { shape: 'flow', question: { days: FLOW_WEEKS * 7 } }),
  ];
}

/** A chart as the server keeps it, ready to be shown and changed. */
export function widgetOf({ id, project, ...widget }: StatisticWidget): Widget {
  return {
    ...widget,
    key: id,
    id,
    projectKey: project?.key ?? null,
    projectName: project?.name ?? null,
  };
}

/**
 * The request that saves these charts, in their order. One that lost its project cannot be asked
 * any more: it is left out.
 */
export function dashboardRequestOf(widgets: readonly Widget[]): StatisticDashboardRequest {
  return {
    widgets: widgets
      .filter(({ lost }) => !lost)
      .map(({ id, title, projectKey, shape, width, height, question }) => ({
        ...(id === undefined ? {} : { id }),
        title,
        projectKey,
        shape,
        width,
        height,
        question,
      })),
  };
}

/** The charts with one moved a place up or down; as they were at either end. */
export function moved(widgets: readonly Widget[], key: string, by: -1 | 1): Widget[] {
  const from = widgets.findIndex((widget) => widget.key === key);
  const to = from + by;
  const widget = widgets[from];
  if (!widget || to < 0 || to >= widgets.length) {
    return [...widgets];
  }
  const rest = widgets.filter((other) => other.key !== key);
  return [...rest.slice(0, to), widget, ...rest.slice(to)];
}

/**
 * The charts under the keys they were saved with, one for one in their order; under their own
 * when they are not the charts saved (others, or as many by chance after a change elsewhere:
 * a key then names another chart, which only draws it anew).
 */
export function keyedAs(widgets: readonly Widget[], keys: readonly string[]): Widget[] {
  return widgets.map((widget, at) => ({
    ...widget,
    key: keys.length === widgets.length ? (keys[at] ?? widget.key) : widget.key,
  }));
}

/** A chart just made in the editor, of the size of its shape, under a key of its own. */
export function newWidget(key: string, fields: WidgetFields): Widget {
  return { key, lost: false, ...STATISTIC_DEFAULT_SIZES[fields.shape], ...fields };
}

/**
 * The charts with those shown put in a new order, the ones the page hides (a chart by project,
 * in a single project) keeping their places.
 */
export function reordered(widgets: readonly Widget[], shown: readonly Widget[]): Widget[] {
  const keys = new Set(shown.map(({ key }) => key));
  const next = [...shown];
  return widgets.map((widget) => (keys.has(widget.key) ? (next.shift() ?? widget) : widget));
}

/** A count of columns or rows kept to what a chart may take. */
const within = (cells: number) =>
  Math.min(STATISTIC_SIZE_MAX, Math.max(STATISTIC_SIZE_MIN, Math.round(cells)));

/** The charts with one given another size, kept within the grid. */
export function resized(widgets: readonly Widget[], key: string, size: WidgetSize): Widget[] {
  return widgets.map((widget) =>
    widget.key === key
      ? { ...widget, width: within(size.width), height: within(size.height) }
      : widget,
  );
}

/** A side of a chart on the grid: what it measures while it spans `span` cells, `gap` apart. */
export interface GridSide {
  length: number;
  span: number;
  gap: number;
}

/** How many cells a side spans once dragged by `delta` pixels. */
export function cellsAfterDrag({ length, span, gap }: GridSide, delta: number): number {
  const cell = (length + gap) / span;
  return within((length + delta + gap) / cell);
}

/**
 * What a side measures while it is dragged by `delta` pixels, following the pointer between the
 * cells: no less and no more than the cells a chart may take, nor more than `most` (the grid,
 * where it shows fewer columns).
 */
export function lengthAfterDrag(
  { length, span, gap }: GridSide,
  delta: number,
  most = Number.POSITIVE_INFINITY,
): number {
  const cell = (length + gap) / span;
  const longest = Math.min(most, cell * STATISTIC_SIZE_MAX - gap);
  return Math.min(longest, Math.max(cell * STATISTIC_SIZE_MIN - gap, length + delta));
}

/**
 * Whether a chart has something to show in the page's project: one grouped by project says
 * nothing of a single project.
 */
export function showsIn(widget: Widget, pageProjectKey: string | undefined): boolean {
  const scoped = widget.projectKey !== null || pageProjectKey !== undefined;
  return !(scoped && widget.question.groupBy === 'project');
}
