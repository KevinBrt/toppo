import {
  STATISTIC_ADDITIVE_MEASURES,
  STATISTIC_WEEK_GROUPS,
  type StatisticFieldsResponse,
  type StatisticGroup,
  type StatisticMeasure,
  type StatisticShape,
  type StatisticsQuery,
} from '@toppo-tracker/shared';
import type { Widget, WidgetQuestion } from '../models/widget.model.ts';

/**
 * What a chart measures, as the editor offers it: a count, a time, a number property (its sum or
 * its average), or the issues created and closed, which are a chart of their own.
 */
export const CARDS = ['count', 'resolutionTime', 'number', 'flow'] as const;

export type MeasureCard = (typeof CARDS)[number];

/** The shapes a measure may take, as the editor offers them: what compares first. */
export const SHAPES = [
  'columns',
  'bars',
  'donut',
  'line',
  'number',
] as const satisfies readonly StatisticShape[];
/** What issues are grouped by, as the editor offers it: their fields, a property, then time. */
export const GROUPS: readonly StatisticGroup[] = [
  'status',
  'priority',
  'category',
  'assignee',
  'project',
  'property',
  'createdWeek',
  'closedWeek',
];
/** How far back a chart may read, in days; none for all time. */
export const PERIODS = [7, 30, 90] as const;
export const ASSIGNEES = ['', 'me', 'none'] as const;

type Property = StatisticFieldsResponse['properties'][number];

/** The editor of a chart, as it is filled: every choice a text, `''` for none. */
export interface WidgetForm {
  /** `null` until one is typed: the chart is then called as its choices read. */
  title: string | null;
  /** `''` when the chart follows the page's project. */
  projectKey: string;
  /** The name of that project, for the chart's badge; `''` with no project. */
  projectName: string;
  shape: StatisticShape;
  measure: StatisticMeasure;
  property: string;
  /** Kept while the shape groups nothing: it is there again when one that does is chosen. */
  group: StatisticGroup;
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

const isWeek = (group: StatisticGroup) =>
  (STATISTIC_WEEK_GROUPS as readonly string[]).includes(group);

/** Whether a measure adds up, group after group: what a ring may show. */
export const addsUp = (measure: StatisticMeasure) =>
  (STATISTIC_ADDITIVE_MEASURES as readonly string[]).includes(measure);

/** The editor as it opens: on a chart's own choices, or on columns of issues by status. */
export function formOf(widget: Widget | null): WidgetForm {
  const question = widget?.question;
  return {
    title: widget?.title ?? null,
    projectKey: widget?.projectKey ?? '',
    projectName: widget?.projectName ?? '',
    shape: widget?.shape ?? 'columns',
    measure: question?.measure ?? 'count',
    property: question?.property ?? '',
    group: question?.groupBy ?? 'status',
    groupProperty: question?.groupProperty ?? '',
    state: question?.state ?? 'all',
    days: question?.days === undefined ? '' : String(question.days),
    priority: question?.priority ?? '',
    category: question?.category ?? '',
    assignee: oneOf(ASSIGNEES, question?.assignee, ''),
  };
}

/**
 * The form with another shape. The last choice wins: a line runs through weeks, so the grouping
 * becomes one; a ring has no weeks, so the grouping stops being one. A ring of what does not add
 * up is not offered, and not taken.
 */
export function withShape(form: WidgetForm, shape: StatisticShape): WidgetForm {
  if (shape === 'donut' && !addsUp(form.measure)) {
    return form;
  }
  if (shape === 'line' && !isWeek(form.group)) {
    return { ...form, shape, group: 'createdWeek' };
  }
  if (shape === 'donut' && isWeek(form.group)) {
    return { ...form, shape, group: 'status' };
  }
  return { ...form, shape };
}

/** The form grouped otherwise: a line or a ring that cannot draw it gives way to columns. */
export function withGroup(form: WidgetForm, group: StatisticGroup): WidgetForm {
  const fits = form.shape === 'line' ? isWeek(group) : form.shape !== 'donut' || !isWeek(group);
  return { ...form, group, shape: fits ? form.shape : 'columns' };
}

/** The form measuring something else: a ring of what does not add up gives way to bars. */
export function withMeasure(form: WidgetForm, measure: StatisticMeasure): WidgetForm {
  const ring = form.shape === 'donut' && !addsUp(measure);
  return { ...form, measure, shape: ring ? 'bars' : form.shape };
}

/** What the form measures, among what the editor offers. */
export function cardOf(form: WidgetForm): MeasureCard {
  if (form.shape === 'flow') {
    return 'flow';
  }
  return form.measure === 'sum' || form.measure === 'average' ? 'number' : form.measure;
}

/**
 * The form measuring what a card says. Issues created and closed are a shape too: leaving them,
 * the chart is columns again, of the measure chosen.
 */
export function withCard(form: WidgetForm, card: MeasureCard): WidgetForm {
  if (card === 'flow') {
    return { ...form, shape: 'flow' };
  }
  const shaped: WidgetForm = form.shape === 'flow' ? { ...form, shape: 'columns' } : form;
  if (card === 'number') {
    return withMeasure(shaped, form.measure === 'average' ? 'average' : 'sum');
  }
  return withMeasure(shaped, card);
}

/** What the form groups by: pinned to a project, a chart by project would have one bar. */
export const groupOfForm = (form: WidgetForm): StatisticGroup =>
  form.group === 'project' && form.projectKey ? 'status' : form.group;

/**
 * What the form asks for, among the properties of its scope: whether it measures a number
 * property and groups by one, and which. Chosen in another scope, a property may not be of this
 * one: the first that is stands in.
 */
export function choicesOf(form: WidgetForm, properties: readonly Property[]) {
  const numbers = properties.filter(({ type }) => type === 'number');
  const groupable = properties.filter(({ type }) => type !== 'number');
  const flow = form.shape === 'flow';
  const grouped = !flow && form.shape !== 'number';
  return {
    numbers,
    groupable,
    flow,
    /** Whether the shape compares groups: a figure and the flow of issues do not. */
    grouped,
    onNumber: !flow && (form.measure === 'sum' || form.measure === 'average'),
    byProperty: grouped && form.group === 'property',
    measured: numbers.find(({ id }) => id === form.property) ?? numbers[0],
    grouping: groupable.find(({ id }) => id === form.groupProperty) ?? groupable[0],
  };
}

/** Why the form cannot be applied yet, field by field; none when it can. */
export function problemsOf(
  form: WidgetForm,
  properties: readonly Property[],
): ('property' | 'group')[] {
  const { onNumber, byProperty, measured, grouping } = choicesOf(form, properties);
  return [
    ...(onNumber && !measured ? (['property'] as const) : []),
    ...(byProperty && !grouping ? (['group'] as const) : []),
  ];
}

function groupOf(
  form: WidgetForm,
  { grouped, grouping }: ReturnType<typeof choicesOf>,
): Pick<WidgetQuestion, 'groupBy' | 'groupProperty'> {
  if (!grouped) {
    return {};
  }
  if (form.group === 'property') {
    return grouping ? { groupBy: 'property', groupProperty: grouping.id } : {};
  }
  return { groupBy: groupOfForm(form) };
}

/** The question the form asks, as a chart keeps it. */
export function questionOf(form: WidgetForm, properties: readonly Property[]): WidgetQuestion {
  const choices = choicesOf(form, properties);
  const { flow, onNumber, measured } = choices;
  return {
    // Issues created and closed are counted, whatever their state.
    ...(flow ? {} : { measure: form.measure, state: form.state }),
    ...(onNumber && measured ? { property: measured.id } : {}),
    ...groupOf(form, choices),
    ...(form.days ? { days: Number(form.days) } : {}),
    ...(form.priority ? { priority: form.priority } : {}),
    ...(form.category ? { category: form.category } : {}),
    ...(form.assignee ? { assignee: form.assignee } : {}),
  };
}
