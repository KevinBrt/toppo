import type {
  StatisticFieldsResponse,
  StatisticMeasure,
  StatisticShape,
  StatisticsQuery,
} from '@toppo-tracker/shared';
import type { Widget, WidgetQuestion } from '../models/widget.model.ts';
import { FLOW_WEEKS } from './widgets.util.ts';

export const SHAPES: readonly StatisticShape[] = ['bars', 'number', 'weeks', 'flow'];
export const MEASURES: readonly StatisticMeasure[] = ['count', 'resolutionTime', 'sum', 'average'];
export const BAR_GROUPS = [
  'status',
  'priority',
  'category',
  'assignee',
  'project',
  'property',
] as const;
export const WEEK_GROUPS = ['createdWeek', 'closedWeek'] as const;
/** How far back a chart may read, in days; none for all time. */
export const PERIODS = [30, FLOW_WEEKS * 7, 90, 365] as const;
export const ASSIGNEES = ['', 'me', 'none'] as const;

type Property = StatisticFieldsResponse['properties'][number];

/** The editor of a chart, as it is filled: every choice a text, `''` for none. */
export interface WidgetForm {
  title: string;
  /** `''` when the chart follows the page's project. */
  projectKey: string;
  /** The name of that project, for the chart's badge; `''` with no project. */
  projectName: string;
  shape: StatisticShape;
  measure: StatisticMeasure;
  property: string;
  barGroup: (typeof BAR_GROUPS)[number];
  weekGroup: (typeof WEEK_GROUPS)[number];
  groupProperty: string;
  state: StatisticsQuery['state'];
  days: string;
  priority: string;
  category: string;
  assignee: (typeof ASSIGNEES)[number];
}

export const oneOf = <T extends string>(
  values: readonly T[],
  value: string | undefined,
  otherwise: T,
): T => values.find((candidate) => candidate === value) ?? otherwise;

/** The editor as it opens: on a chart's own choices, or on bars of issues by status. */
export function formOf(widget: Widget | null): WidgetForm {
  const question = widget?.question;
  return {
    title: widget?.title ?? '',
    projectKey: widget?.projectKey ?? '',
    projectName: widget?.projectName ?? '',
    shape: widget?.shape ?? 'bars',
    measure: question?.measure ?? 'count',
    property: question?.property ?? '',
    barGroup: oneOf(BAR_GROUPS, question?.groupBy, 'status'),
    weekGroup: oneOf(WEEK_GROUPS, question?.groupBy, 'createdWeek'),
    groupProperty: question?.groupProperty ?? '',
    state: question?.state ?? 'all',
    days: question?.days === undefined ? '' : String(question.days),
    priority: question?.priority ?? '',
    category: question?.category ?? '',
    assignee: oneOf(ASSIGNEES, question?.assignee, ''),
  };
}

/**
 * What the form asks for, among the properties of its scope: whether it measures a number
 * property and groups by one, and which. Chosen in another scope, a property may not be of this
 * one: the first that is stands in.
 */
export function choicesOf(form: WidgetForm, properties: readonly Property[]) {
  const numbers = properties.filter(({ type }) => type === 'number');
  const groupable = properties.filter(({ type }) => type !== 'number');
  const flow = form.shape === 'flow';
  return {
    numbers,
    groupable,
    flow,
    onNumber: !flow && (form.measure === 'sum' || form.measure === 'average'),
    byProperty: form.shape === 'bars' && form.barGroup === 'property',
    measured: numbers.find(({ id }) => id === form.property) ?? numbers[0],
    grouping: groupable.find(({ id }) => id === form.groupProperty) ?? groupable[0],
  };
}

/** Why the form cannot be applied yet, field by field; none when it can. */
export function problemsOf(
  form: WidgetForm,
  properties: readonly Property[],
): ('title' | 'property' | 'group')[] {
  const { onNumber, byProperty, measured, grouping } = choicesOf(form, properties);
  return [
    ...(form.title.trim() ? [] : (['title'] as const)),
    ...(onNumber && !measured ? (['property'] as const) : []),
    ...(byProperty && !grouping ? (['group'] as const) : []),
  ];
}

function groupOf(
  form: WidgetForm,
  grouping: Property | undefined,
): Pick<WidgetQuestion, 'groupBy' | 'groupProperty'> {
  if (form.shape === 'weeks') {
    return { groupBy: form.weekGroup };
  }
  if (form.shape !== 'bars') {
    return {};
  }
  if (form.barGroup === 'property') {
    return grouping ? { groupBy: 'property', groupProperty: grouping.id } : {};
  }
  // Pinned to a project, a chart by project would have one bar: by status says more.
  return { groupBy: form.barGroup === 'project' && form.projectKey ? 'status' : form.barGroup };
}

/** The question the form asks, as a chart keeps it. */
export function questionOf(form: WidgetForm, properties: readonly Property[]): WidgetQuestion {
  const { flow, onNumber, measured, grouping } = choicesOf(form, properties);
  return {
    // Issues created and closed are counted, whatever their state.
    ...(flow ? {} : { measure: form.measure, state: form.state }),
    ...(onNumber && measured ? { property: measured.id } : {}),
    ...groupOf(form, grouping),
    ...(form.days ? { days: Number(form.days) } : {}),
    ...(form.priority ? { priority: form.priority } : {}),
    ...(form.category ? { category: form.category } : {}),
    ...(form.assignee ? { assignee: form.assignee } : {}),
  };
}
