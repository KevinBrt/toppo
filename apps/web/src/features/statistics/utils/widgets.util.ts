import type { StatisticDashboardRequest, StatisticWidget } from '@toppo-tracker/shared';
import type { Widget } from '../models/widget.model.ts';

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

/** The charts everyone starts with, until they make the dashboard their own. */
export function defaultWidgets(titles: DefaultTitles): Widget[] {
  const chart = (key: keyof DefaultTitles, rest: Pick<Widget, 'shape' | 'question'>): Widget => ({
    key: `default-${key}`,
    title: titles[key],
    projectKey: null,
    projectName: null,
    lost: false,
    ...rest,
  });
  return [
    chart('open', { shape: 'number', question: { state: 'open' } }),
    chart('resolution', {
      shape: 'number',
      question: { measure: 'resolutionTime', days: RESOLUTION_DAYS },
    }),
    chart('byStatus', { shape: 'bars', question: { state: 'open', groupBy: 'status' } }),
    chart('byPriority', { shape: 'bars', question: { state: 'open', groupBy: 'priority' } }),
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
      .map(({ title, projectKey, shape, question }) => ({ title, projectKey, shape, question })),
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
 * Whether a chart has something to show in the page's project: one grouped by project says
 * nothing of a single project.
 */
export function showsIn(widget: Widget, pageProjectKey: string | undefined): boolean {
  const scoped = widget.projectKey !== null || pageProjectKey !== undefined;
  return !(scoped && widget.question.groupBy === 'project');
}
