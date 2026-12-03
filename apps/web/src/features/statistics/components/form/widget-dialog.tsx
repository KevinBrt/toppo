import { useQuery } from '@tanstack/react-query';
import { STATISTIC_TITLE_MAX_LENGTH } from '@toppo-tracker/shared';
import { Button, Dialog, DialogClose, DialogContent, Field, Input } from '@toppo-tracker/ui';
import { type FormEvent, useState } from 'react';
import { useI18n } from '../../../../shared/i18n/i18n-provider.tsx';
import type { Widget, WidgetFields } from '../../models/widget.model.ts';
import { StatisticsQueries } from '../../queries/statistics.queries.ts';
import {
  choicesOf,
  formOf,
  oneOf,
  problemsOf,
  questionOf,
  SHAPES,
  type WidgetForm,
} from '../../utils/widget-form.util.ts';
import { Choice, FilterChoices, GroupChoices, MeasureChoices } from './widget-choices.tsx';

/**
 * A chart of one's own, new (`widget` null) or changed: its title, where it reads, how it draws,
 * what it measures and groups by, and which issues it keeps. What its scope does not have (a
 * project's own property, across projects) is not offered. Applied, it is saved with the rest.
 */
export function WidgetDialog({
  widget,
  projects,
  onApply,
  onClose,
}: {
  widget: Widget | null;
  /** The projects one sees statistics in. */
  projects: readonly { key: string; name: string }[];
  onApply: (fields: WidgetFields) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState(() => formOf(widget));
  const [problems, setProblems] = useState<readonly string[]>([]);
  const set = (changes: Partial<WidgetForm>) => setForm((before) => ({ ...before, ...changes }));
  const fields = useQuery(StatisticsQueries.fields(form.projectKey || undefined));
  const properties = fields.data?.properties ?? [];
  const choices = choicesOf(form, properties);
  const problem = (field: string, message: string) =>
    problems.includes(field) ? message : undefined;

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Stops here: the page's own form, if any, is not submitted.
    event.stopPropagation();
    const found = problemsOf(form, properties);
    setProblems(found);
    if (found.length === 0) {
      onApply({
        title: form.title.trim(),
        projectKey: form.projectKey || null,
        projectName: projects.find(({ key }) => key === form.projectKey)?.name ?? null,
        shape: form.shape,
        question: questionOf(form, properties),
      });
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        title={widget ? t('statistics.form.editTitle') : t('statistics.form.newTitle')}
        closeLabel={t('statistics.form.close')}
      >
        <form noValidate onSubmit={apply} className="flex flex-col gap-4">
          <Field
            label={t('statistics.form.title')}
            required
            error={problem('title', t('statistics.form.blank'))}
          >
            {(control) => (
              <Input
                {...control}
                value={form.title}
                maxLength={STATISTIC_TITLE_MAX_LENGTH}
                autoComplete="off"
                onChange={(event) => set({ title: event.target.value })}
              />
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Choice
              label={t('statistics.scope')}
              value={form.projectKey}
              onChange={(projectKey) => set({ projectKey })}
            >
              <option value="">{t('statistics.form.followsPage')}</option>
              {projects.map(({ key, name }) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </Choice>
            <Choice
              label={t('statistics.form.shape')}
              value={form.shape}
              onChange={(value) => set({ shape: oneOf(SHAPES, value, 'bars') })}
            >
              {SHAPES.map((shape) => (
                <option key={shape} value={shape}>
                  {t(`statistics.shapes.${shape}`)}
                </option>
              ))}
            </Choice>
            <MeasureChoices
              form={form}
              set={set}
              choices={choices}
              error={problem('property', t('statistics.form.noNumber'))}
            />
            <GroupChoices
              form={form}
              set={set}
              choices={choices}
              error={problem('group', t('statistics.form.noProperty'))}
            />
            <FilterChoices form={form} set={set} choices={choices} fields={fields.data} />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="secondary">{t('statistics.form.cancel')}</Button>
            </DialogClose>
            <Button type="submit">{t('statistics.form.apply')}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
