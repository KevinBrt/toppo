import { STATISTIC_STATES, type StatisticFieldsResponse } from '@toppo-tracker/shared';
import { Field, Select } from '@toppo-tracker/ui';
import type { ReactNode } from 'react';
import { useI18n } from '../../../../shared/i18n/i18n-provider.tsx';
import {
  ASSIGNEES,
  BAR_GROUPS,
  type choicesOf,
  MEASURES,
  oneOf,
  PERIODS,
  WEEK_GROUPS,
  type WidgetForm,
} from '../../utils/widget-form.util.ts';

/** What every group of choices is given: the form, how to change it, and what it may ask for. */
interface ChoicesProps {
  form: WidgetForm;
  set: (changes: Partial<WidgetForm>) => void;
  choices: ReturnType<typeof choicesOf>;
}

/** A choice among a few, under its label. */
export function Choice({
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

/** What the chart measures, and on which number property when it adds one up. */
export function MeasureChoices({
  form,
  set,
  choices,
  error,
}: ChoicesProps & { error: string | undefined }) {
  const { t } = useI18n();
  if (choices.flow) {
    return null;
  }
  return (
    <>
      <Choice
        label={t('statistics.form.measure')}
        value={form.measure}
        onChange={(value) => set({ measure: oneOf(MEASURES, value, 'count') })}
      >
        {MEASURES.map((measure) => (
          <option key={measure} value={measure}>
            {t(`statistics.measures.${measure}`)}
          </option>
        ))}
      </Choice>
      {choices.onNumber ? (
        <Choice
          label={t('statistics.form.property')}
          value={choices.measured?.id ?? ''}
          onChange={(property) => set({ property })}
          error={error}
        >
          {named(choices.numbers)}
        </Choice>
      ) : null}
    </>
  );
}

/** What bars or columns are grouped by, and on which property when it is one. */
export function GroupChoices({
  form,
  set,
  choices,
  error,
}: ChoicesProps & { error: string | undefined }) {
  const { t } = useI18n();
  if (form.shape === 'weeks') {
    return (
      <Choice
        label={t('statistics.form.groupBy')}
        value={form.weekGroup}
        onChange={(value) => set({ weekGroup: oneOf(WEEK_GROUPS, value, 'createdWeek') })}
      >
        {WEEK_GROUPS.map((group) => (
          <option key={group} value={group}>
            {t(`statistics.groups.${group}`)}
          </option>
        ))}
      </Choice>
    );
  }
  if (form.shape !== 'bars') {
    return null;
  }
  // A chart pinned to a project has nothing to tell by project.
  const groups = BAR_GROUPS.filter((group) => group !== 'project' || !form.projectKey);
  return (
    <>
      <Choice
        label={t('statistics.form.groupBy')}
        value={form.barGroup}
        onChange={(value) => set({ barGroup: oneOf(BAR_GROUPS, value, 'status') })}
      >
        {groups.map((group) => (
          <option key={group} value={group}>
            {t(`statistics.groups.${group}`)}
          </option>
        ))}
      </Choice>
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
    </>
  );
}

/** Which issues the chart keeps: their state, how far back, their priority, category, assignee. */
export function FilterChoices({
  form,
  set,
  choices,
  fields,
}: ChoicesProps & { fields: StatisticFieldsResponse | undefined }) {
  const { t } = useI18n();
  return (
    <>
      {choices.flow ? null : (
        <Choice
          label={t('statistics.form.state')}
          value={form.state}
          onChange={(value) => set({ state: oneOf(STATISTIC_STATES, value, 'all') })}
        >
          {STATISTIC_STATES.map((state) => (
            <option key={state} value={state}>
              {t(`statistics.states.${state}`)}
            </option>
          ))}
        </Choice>
      )}
      <Choice
        label={t('statistics.form.period')}
        value={form.days}
        onChange={(days) => set({ days })}
      >
        <option value="">{t('statistics.form.allTime')}</option>
        {PERIODS.map((days) => (
          <option key={days} value={days}>
            {t('statistics.form.lastDays', { days })}
          </option>
        ))}
      </Choice>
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
    </>
  );
}
