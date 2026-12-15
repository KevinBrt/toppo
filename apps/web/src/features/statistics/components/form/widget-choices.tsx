import {
  STATISTIC_PROPERTY_MEASURES,
  STATISTIC_STATES,
  type StatisticFieldsResponse,
  type StatisticGroup,
} from '@toppo-tracker/shared';
import { cn, Field, Select } from '@toppo-tracker/ui';
import {
  CalendarCheckIcon,
  CalendarPlusIcon,
  ChartBarIcon,
  ChartColumnIcon,
  ChartLineIcon,
  ChartPieIcon,
  ChartSplineIcon,
  CircleDotIcon,
  ClockIcon,
  FlagIcon,
  FolderIcon,
  HashIcon,
  ListChecksIcon,
  SigmaIcon,
  TagIcon,
  TicketIcon,
  UserIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useI18n } from '../../../../shared/i18n/i18n-provider.tsx';
import {
  ASSIGNEES,
  addsUp,
  CARDS,
  cardOf,
  type choicesOf,
  GROUPS,
  groupOfForm,
  type MeasureCard,
  oneOf,
  PERIODS,
  SHAPES,
  type WidgetForm,
  withCard,
  withGroup,
  withMeasure,
  withShape,
} from '../../utils/widget-form.util.ts';
import { Options } from './options.tsx';
import { ProjectChoice } from './project-choice.tsx';

/** What every group of choices is given: the form, how to change it, and what it may ask for. */
interface ChoicesProps {
  form: WidgetForm;
  set: (changes: Partial<WidgetForm>) => void;
  choices: ReturnType<typeof choicesOf>;
  /** Its place among the questions of the form. */
  step: number;
}

const CARD_ICONS: Record<MeasureCard, ReactNode> = {
  count: <TicketIcon />,
  resolutionTime: <ClockIcon />,
  number: <SigmaIcon />,
  flow: <ChartSplineIcon />,
};

const SHAPE_ICONS: Record<(typeof SHAPES)[number], ReactNode> = {
  columns: <ChartColumnIcon />,
  bars: <ChartBarIcon />,
  donut: <ChartPieIcon />,
  line: <ChartLineIcon />,
  number: <HashIcon />,
};

const GROUP_ICONS: Record<StatisticGroup, ReactNode> = {
  status: <CircleDotIcon />,
  priority: <FlagIcon />,
  category: <TagIcon />,
  assignee: <UserIcon />,
  project: <FolderIcon />,
  property: <ListChecksIcon />,
  createdWeek: <CalendarPlusIcon />,
  closedWeek: <CalendarCheckIcon />,
};

/** A choice in a list, under its label. */
function Choice({
  label,
  value,
  onChange,
  error,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <Field label={label} error={error}>
      {(control) => (
        <Select {...control} value={value} onChange={(event) => onChange(event.target.value)}>
          {children}
        </Select>
      )}
    </Field>
  );
}

const named = (items: readonly { id: string; name: string }[]) =>
  items.map(({ id, name }) => (
    <option key={id} value={id}>
      {name}
    </option>
  ));

/**
 * What the chart measures: a card each, and under them, for a number property, which one and
 * whether it is added up or averaged. A number property is offered where there is one.
 */
export function MeasureChoices({
  form,
  set,
  choices,
  step,
  error,
}: ChoicesProps & { error: string | undefined }) {
  const { t } = useI18n();
  const card = cardOf(form);
  const cards = CARDS.filter(
    (candidate) => candidate !== 'number' || choices.numbers.length > 0 || card === 'number',
  );

  return (
    <div className="flex flex-col gap-3">
      <Options
        legend={t('statistics.form.measureStep')}
        step={step}
        look="card"
        value={card}
        onChange={(next) => set(withCard(form, next))}
        // Three side by side, or four two by two.
        className={cn('grid gap-2', cards.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}
        options={cards.map((value) => ({
          value,
          label: t(`statistics.measures.${value}`),
          hint: t(`statistics.measureHints.${value}`),
          icon: CARD_ICONS[value],
        }))}
      />
      {choices.onNumber ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Choice
            label={t('statistics.form.property')}
            value={choices.measured?.id ?? ''}
            onChange={(property) => set({ property })}
            error={error}
          >
            {named(choices.numbers)}
          </Choice>
          <Options
            legend={t('statistics.form.total')}
            look="segments"
            value={form.measure === 'average' ? 'average' : 'sum'}
            onChange={(measure) => set(withMeasure(form, measure))}
            options={STATISTIC_PROPERTY_MEASURES.map((value) => ({
              value,
              label: t(`statistics.totals.${value}`),
            }))}
          />
        </div>
      ) : null}
    </div>
  );
}

/** How the chart draws: a tile each. A ring is offered for what adds up. */
export function ShapeChoices({ form, set, step }: Omit<ChoicesProps, 'choices'>) {
  const { t } = useI18n();
  const ring = addsUp(form.measure);

  return (
    <div className="flex flex-col gap-2">
      <Options
        legend={t('statistics.form.shapeStep')}
        step={step}
        look="tile"
        value={oneOf(SHAPES, form.shape, 'columns')}
        onChange={(shape) => set(withShape(form, shape))}
        className="grid grid-cols-3 gap-2 sm:grid-cols-5"
        options={SHAPES.map((value) => ({
          value,
          label: t(`statistics.shapes.${value}`),
          icon: SHAPE_ICONS[value],
          disabled: value === 'donut' && !ring,
        }))}
      />
      {ring ? null : (
        <p className="m-0 text-xs text-muted-foreground">{t('statistics.form.ringOnly')}</p>
      )}
    </div>
  );
}

/** What the chart compares: a chip each, and the property when it is one. */
export function GroupChoices({
  form,
  set,
  choices,
  step,
  error,
}: ChoicesProps & { error: string | undefined }) {
  const { t } = useI18n();
  // A chart pinned to a project has nothing to tell by project; a property, where there is one.
  const groups = GROUPS.filter(
    (group) =>
      (group !== 'project' || !form.projectKey) &&
      (group !== 'property' || choices.groupable.length > 0 || form.group === 'property'),
  );

  return (
    <div className="flex flex-col gap-3">
      <Options
        legend={t('statistics.form.groupStep')}
        step={step}
        look="chip"
        value={groupOfForm(form)}
        onChange={(group) => set(withGroup(form, group))}
        className="grid grid-cols-2 gap-2 sm:grid-cols-3"
        options={groups.map((value) => ({
          value,
          label: t(`statistics.groups.${value}`),
          icon: GROUP_ICONS[value],
        }))}
      />
      {choices.byProperty ? (
        <Choice
          label={t('statistics.form.groupProperty')}
          value={choices.grouping?.id ?? ''}
          onChange={(groupProperty) => set({ groupProperty })}
          error={error}
        >
          {named(choices.groupable)}
        </Choice>
      ) : null}
    </div>
  );
}

/**
 * Which issues the chart keeps: their state and how far back in a glance, then their project,
 * priority, category and assignee.
 */
export function FilterChoices({
  form,
  set,
  choices,
  step,
  fields,
}: ChoicesProps & { fields: StatisticFieldsResponse | undefined }) {
  const { t } = useI18n();
  // A period of its own (the twelve weeks of the default charts) stays among the choices.
  const own = form.days && !PERIODS.some((days) => String(days) === form.days) ? [form.days] : [];
  const periods = [...PERIODS.map(String), ...own];

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 flex items-center gap-2 text-sm font-semibold text-foreground">
        <span
          aria-hidden="true"
          className="flex size-5 items-center justify-center rounded-full bg-primary-subtle text-xs text-primary-subtle-foreground"
        >
          {step}
        </span>
        {t('statistics.form.filterStep')}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {choices.flow ? null : (
          <Options
            legend={t('statistics.form.state')}
            look="segments"
            value={form.state}
            onChange={(state) => set({ state })}
            options={STATISTIC_STATES.map((value) => ({
              value,
              label:
                value === 'all' ? t('statistics.form.everyState') : t(`statistics.states.${value}`),
            }))}
          />
        )}
        <Options
          legend={t('statistics.form.period')}
          look="segments"
          value={form.days}
          onChange={(days) => set({ days })}
          options={[
            ...periods.map((days) => ({ value: days, label: t('statistics.form.days', { days }) })),
            { value: '', label: t('statistics.form.always') },
          ]}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ProjectChoice
          label={t('statistics.scope')}
          noneLabel={t('statistics.form.followsPage')}
          value={form.projectKey}
          onChange={(project) =>
            set({ projectKey: project?.key ?? '', projectName: project?.name ?? '' })
          }
        />
        <Choice
          label={t('statistics.form.priority')}
          value={form.priority}
          onChange={(priority) => set({ priority })}
        >
          <option value="">{t('statistics.form.any')}</option>
          {named(fields?.priorities ?? [])}
        </Choice>
        <Choice
          label={t('statistics.form.category')}
          value={form.category}
          onChange={(category) => set({ category })}
        >
          <option value="">{t('statistics.form.any')}</option>
          {named(fields?.categories ?? [])}
        </Choice>
        <Choice
          label={t('statistics.form.assignee')}
          value={form.assignee}
          onChange={(value) => set({ assignee: oneOf(ASSIGNEES, value, '') })}
        >
          <option value="">{t('statistics.form.anyone')}</option>
          <option value="me">{t('statistics.form.me')}</option>
          <option value="none">{t('statistics.unassigned')}</option>
        </Choice>
      </div>
    </div>
  );
}
