import { z } from 'zod';
import { PALETTE_COLORS } from '../colors.ts';
import { projectKeySchema } from '../project-key.ts';

/**
 * What a statistic measures: how many issues, how long they took to close on average, or the
 * sum or the average of a number property of theirs.
 */
export const STATISTIC_MEASURES = ['count', 'resolutionTime', 'sum', 'average'] as const;

export type StatisticMeasure = (typeof STATISTIC_MEASURES)[number];

/** The measures taken on a number property, which they name. */
export const STATISTIC_PROPERTY_MEASURES = [
  'sum',
  'average',
] as const satisfies readonly StatisticMeasure[];

/**
 * What issues are grouped by: one of their fields, their project, a week of their life, or a
 * property of theirs (a list, a multiple choice, a person, a box).
 */
export const STATISTIC_GROUPS = [
  'status',
  'priority',
  'category',
  'assignee',
  'project',
  'createdWeek',
  'closedWeek',
  'property',
] as const;

export type StatisticGroup = (typeof STATISTIC_GROUPS)[number];

/** The groups that are weeks: answered in order, the empty ones included. */
export const STATISTIC_WEEK_GROUPS = [
  'createdWeek',
  'closedWeek',
] as const satisfies readonly StatisticGroup[];

/** The types of property issues are grouped by, and the type of those that are measured. */
export const STATISTIC_GROUP_PROPERTY_TYPES = ['list', 'multiSelect', 'user', 'checkbox'] as const;
export const STATISTIC_MEASURE_PROPERTY_TYPE = 'number';

export const STATISTIC_STATES = ['open', 'closed', 'all'] as const;

/** At most this many groups are answered apart, the largest first: the rest are counted together. */
export const STATISTIC_GROUPS_MAX = 50;

/** How far back a statistic reads at most, and how far a statistic by week reads unless told. */
export const STATISTIC_DAYS_MAX = 730;
export const STATISTIC_WEEKS_DEFAULT = 12;

/** Why a statistic cannot be asked: read by the server and the editor of charts. */
export const STATISTIC_PROBLEMS = {
  /** A sum or an average names the number property it is taken on, and no other measure does. */
  measureProperty: 'MEASURE_PROPERTY',
  /** A grouping by property names the property, and no other grouping does. */
  groupProperty: 'GROUP_PROPERTY',
} as const;

/** What a statistic asks of the issues, apart from where it reads them. */
const statisticQuestionShape = {
  measure: z.enum(STATISTIC_MEASURES).default('count'),
  /** The number property a sum or an average is taken on. */
  property: z.uuid().optional(),
  groupBy: z.enum(STATISTIC_GROUPS).optional(),
  /** The property issues are grouped by, for `groupBy: 'property'`. */
  groupProperty: z.uuid().optional(),
  state: z.enum(STATISTIC_STATES).default('all'),
  /**
   * Only what happened in these last days: issues closed since then for a resolution time or a
   * count by week of closing, created since then otherwise.
   */
  days: z.coerce.number().int().min(1).max(STATISTIC_DAYS_MAX).optional(),
  priority: z.uuid().optional(),
  category: z.uuid().optional(),
  /** Someone's issues, the caller's (`me`), or those given to nobody (`none`). */
  assignee: z.union([z.uuid(), z.literal('me'), z.literal('none')]).optional(),
};

/** A measure on a property names it; a grouping by property names its own. */
function checkQuestion(
  question: {
    measure: StatisticMeasure;
    property?: string | undefined;
    groupBy?: string | undefined;
    groupProperty?: string | undefined;
  },
  context: z.RefinementCtx,
): void {
  const onProperty = (STATISTIC_PROPERTY_MEASURES as readonly string[]).includes(question.measure);
  if (onProperty !== (question.property !== undefined)) {
    context.addIssue({
      code: 'custom',
      path: ['property'],
      message: STATISTIC_PROBLEMS.measureProperty,
    });
  }
  if ((question.groupBy === 'property') !== (question.groupProperty !== undefined)) {
    context.addIssue({
      code: 'custom',
      path: ['groupProperty'],
      message: STATISTIC_PROBLEMS.groupProperty,
    });
  }
}

/**
 * Query of `GET /api/v1/statistics`: one measure of the issues the caller reads, in every project
 * where they see statistics or in one, grouped or not.
 */
export const statisticsQuerySchema = z
  .object({
    ...statisticQuestionShape,
    /** One project; every project where the caller sees statistics when absent. */
    projectKey: projectKeySchema.optional(),
  })
  .superRefine(checkQuestion);

export type StatisticsQuery = z.infer<typeof statisticsQuerySchema>;

const statisticGroupSchema = z.object({
  /**
   * What names the group: an id, a project's key, a status's name, a week's Monday, `true` for a
   * box ticked; `null` for none.
   */
  key: z.string().nullable(),
  /** Its name as people read it; `null` for a week, a box, nobody, or someone erased. */
  label: z.string().nullable(),
  color: z.enum(PALETTE_COLORS).nullable(),
  /** Issues in the group. */
  count: z.number().int(),
  /** What is measured: the count again, seconds on average, or the property's sum or average. */
  value: z.number(),
});

export type StatisticGroupRow = z.infer<typeof statisticGroupSchema>;

/** Body of `GET /api/v1/statistics`. */
export const statisticsResponseSchema = z.object({
  /** Issues measured; one with several choices counts in each of its groups. */
  count: z.number().int(),
  /** The measure over all of them; `null` for an average of none. */
  value: z.number().nullable(),
  /** When grouped: the largest first, weeks in order, priorities from the most urgent. */
  groups: z.array(statisticGroupSchema).max(STATISTIC_DAYS_MAX),
  /** The groups past the first ones, counted together; `null` when there are none. */
  others: z
    .object({ groups: z.number().int(), count: z.number().int(), value: z.number() })
    .nullable(),
});

export type StatisticsResponse = z.infer<typeof statisticsResponseSchema>;

/**
 * How a chart of one's own draws: a figure, bars lying down, columns standing, the parts of a
 * ring, a line through time, or issues created and closed.
 */
export const STATISTIC_SHAPES = ['number', 'bars', 'columns', 'donut', 'line', 'flow'] as const;

export type StatisticShape = (typeof STATISTIC_SHAPES)[number];

/** A dashboard holds this many charts at most, each titled within this length. */
export const STATISTIC_WIDGETS_MAX = 30;
export const STATISTIC_TITLE_MAX_LENGTH = 80;

/**
 * A chart takes up to this many columns of the dashboard, and as many rows: the dashboard is a
 * grid of that many columns, fewer on narrow screens, where a chart keeps what fits. Twelve
 * divide into halves, thirds, quarters and sixths.
 */
export const STATISTIC_SIZE_MAX = 12;

/** The fewest columns and rows a chart takes: under that, nothing of it reads. */
export const STATISTIC_SIZE_MIN = 2;

/** The size a chart has until its owner gives it another, by how it draws. */
export const STATISTIC_DEFAULT_SIZES = {
  number: { width: 6, height: 2 },
  bars: { width: 6, height: 4 },
  columns: { width: 6, height: 4 },
  donut: { width: 6, height: 4 },
  line: { width: 12, height: 4 },
  flow: { width: 12, height: 4 },
} as const satisfies Record<StatisticShape, { width: number; height: number }>;

const statisticSizeSchema = z.number().int().min(STATISTIC_SIZE_MIN).max(STATISTIC_SIZE_MAX);

/** Why a chart cannot be kept, beyond its question. */
export const STATISTIC_WIDGET_PROBLEMS = {
  /** A figure groups nothing, a ring groups by something that is no week, a line by a week. */
  shapeGroup: 'SHAPE_GROUP',
  /** A ring shows the parts of a whole: a count or a sum, never an average. */
  shapeMeasure: 'SHAPE_MEASURE',
} as const;

/** The measures that add up, group after group: the only ones a ring may show. */
export const STATISTIC_ADDITIVE_MEASURES = [
  'count',
  'sum',
] as const satisfies readonly StatisticMeasure[];

const isWeek = (groupBy: string | undefined) =>
  groupBy !== undefined && (STATISTIC_WEEK_GROUPS as readonly string[]).includes(groupBy);

/**
 * A chart as its owner keeps it: a title, the project it is pinned to (or none: it follows the
 * page's choice), how it draws, and the question it asks. Never figures: each reader is counted
 * as they may read.
 */
export const statisticWidgetDraftSchema = z
  .object({
    /** The chart it already is, which then stays the same one; a new chart when absent or unknown. */
    id: z.uuid().optional(),
    /** Columns and rows it takes: those of its shape when absent. */
    width: statisticSizeSchema.optional(),
    height: statisticSizeSchema.optional(),
    title: z.string().trim().min(1).max(STATISTIC_TITLE_MAX_LENGTH),
    projectKey: projectKeySchema.nullable(),
    shape: z.enum(STATISTIC_SHAPES),
    question: z.object(statisticQuestionShape).superRefine(checkQuestion),
  })
  .superRefine(({ shape, question: { groupBy, measure } }, context) => {
    const fits = {
      number: groupBy === undefined,
      bars: groupBy !== undefined,
      columns: groupBy !== undefined,
      donut: groupBy !== undefined && !isWeek(groupBy),
      // A line joins what follows in time: weeks, never statuses or people.
      line: isWeek(groupBy),
      // Created and closed are counted by the screen, week by week: the question says how far back.
      flow: groupBy === undefined,
    }[shape];
    if (!fits) {
      context.addIssue({
        code: 'custom',
        path: ['question', 'groupBy'],
        message: STATISTIC_WIDGET_PROBLEMS.shapeGroup,
      });
    }
    const adds = (STATISTIC_ADDITIVE_MEASURES as readonly string[]).includes(measure);
    if (shape === 'donut' && !adds) {
      context.addIssue({
        code: 'custom',
        path: ['question', 'measure'],
        message: STATISTIC_WIDGET_PROBLEMS.shapeMeasure,
      });
    }
  })
  .transform(({ width, height, ...widget }) => ({
    ...widget,
    width: width ?? STATISTIC_DEFAULT_SIZES[widget.shape].width,
    height: height ?? STATISTIC_DEFAULT_SIZES[widget.shape].height,
  }));

export type StatisticWidgetDraft = z.input<typeof statisticWidgetDraftSchema>;

/** The question of a chart, as stored and answered. */
export type StatisticQuestion = z.output<typeof statisticWidgetDraftSchema>['question'];

/** Body of `PUT /api/v1/statistics/dashboard`: the caller's charts, whole and in order. */
export const statisticDashboardRequestSchema = z.object({
  widgets: z.array(statisticWidgetDraftSchema).max(STATISTIC_WIDGETS_MAX),
});

export type StatisticDashboardRequest = z.input<typeof statisticDashboardRequestSchema>;

const statisticWidgetSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  /** The project it is pinned to; `null` when it follows the page's choice, or lost its project. */
  project: z.object({ key: z.string(), name: z.string() }).nullable(),
  /** Pinned to a project its owner no longer sees statistics in: it has nothing to show. */
  lost: z.boolean(),
  shape: z.enum(STATISTIC_SHAPES),
  width: statisticSizeSchema,
  height: statisticSizeSchema,
  question: z.object(statisticQuestionShape),
});

export type StatisticWidget = z.infer<typeof statisticWidgetSchema>;

/** Body of `GET /api/v1/statistics/dashboard`: none while the caller keeps the default charts. */
export const statisticDashboardResponseSchema = z.object({
  widgets: z.array(statisticWidgetSchema).max(STATISTIC_WIDGETS_MAX),
});

export type StatisticDashboardResponse = z.infer<typeof statisticDashboardResponseSchema>;

/** The projects a chooser of statistics shows at once: past them, one searches. */
export const STATISTIC_PROJECTS_MAX = 50;

/** Query of `GET /api/v1/statistics/projects`: the projects the caller sees statistics in. */
export const statisticProjectsQuerySchema = z.object({
  /** Part of a key or a name, case and accents ignored. */
  search: z.string().trim().max(100).optional(),
  /** A project answered whatever the search, archived or not: the one already chosen. */
  include: projectKeySchema.optional(),
});

export type StatisticProjectsQuery = z.input<typeof statisticProjectsQuerySchema>;

/** Body of `GET /api/v1/statistics/projects`. */
export const statisticProjectsResponseSchema = z.object({
  /** By name, those not archived; then the one to include, when it is not among them. */
  projects: z
    .array(z.object({ key: z.string(), name: z.string() }))
    .max(STATISTIC_PROJECTS_MAX + 1),
  /** Whether more projects match than are answered. */
  more: z.boolean(),
});

export type StatisticProjectsResponse = z.infer<typeof statisticProjectsResponseSchema>;

/** Query of `GET /api/v1/statistics/fields`: what charts may be made of, in a project or in all. */
export const statisticFieldsQuerySchema = z.object({ projectKey: projectKeySchema.optional() });

const named = z.object({ id: z.uuid(), name: z.string() });

/** Body of `GET /api/v1/statistics/fields`. */
export const statisticFieldsResponseSchema = z.object({
  /** The properties issues are grouped by, or measured on, with how a number reads. */
  properties: z.array(
    named.extend({
      type: z.enum([...STATISTIC_GROUP_PROPERTY_TYPES, STATISTIC_MEASURE_PROPERTY_TYPE]),
      display: z.enum(['duration']).nullable(),
    }),
  ),
  priorities: z.array(named),
  categories: z.array(named),
});

export type StatisticFieldsResponse = z.infer<typeof statisticFieldsResponseSchema>;
