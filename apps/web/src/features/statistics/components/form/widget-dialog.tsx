import { useQuery } from '@tanstack/react-query';
import { STATISTIC_DEFAULT_SIZES, STATISTIC_TITLE_MAX_LENGTH } from '@toppo-tracker/shared';
import { Button, Dialog, DialogClose, DialogContent, Field, Input } from '@toppo-tracker/ui';
import { PlusIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useI18n } from '../../../../shared/i18n/i18n-provider.tsx';
import type { Widget, WidgetFields } from '../../models/widget.model.ts';
import { StatisticsQueries } from '../../queries/statistics.queries.ts';
import {
  choicesOf,
  formOf,
  problemsOf,
  questionOf,
  type WidgetForm,
} from '../../utils/widget-form.util.ts';
import { suggestedTitle } from '../../utils/widget-title.util.ts';
import { FilterChoices, GroupChoices, MeasureChoices, ShapeChoices } from './widget-choices.tsx';
import { WidgetPreview } from './widget-preview.tsx';

/**
 * A chart of one's own, new (`widget` null) or changed, made by answering a few questions in
 * sight of the result: what it measures, how it draws, what it compares and which issues it
 * keeps, beside the chart those answers make, drawn from the reader's own figures. It is called
 * as its choices read until its owner names it. What its scope does not have (a project's own
 * property, across projects) is not offered. Applied, it is saved with the rest.
 */
export function WidgetDialog({
  widget,
  pageProjectKey,
  onApply,
  onClose,
}: {
  widget: Widget | null;
  /** The project the page shows, which the chart follows unless pinned to one. */
  pageProjectKey: string | undefined;
  onApply: (fields: WidgetFields) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState(() => formOf(widget));
  const set = (changes: Partial<WidgetForm>) => setForm((before) => ({ ...before, ...changes }));
  const fields = useQuery(StatisticsQueries.fields(form.projectKey || undefined));
  const properties = fields.data?.properties ?? [];
  const choices = choicesOf(form, properties);
  const problems = problemsOf(form, properties);
  const noNumber = problems.includes('property') ? t('statistics.form.noNumber') : undefined;
  const noProperty = problems.includes('group') ? t('statistics.form.noProperty') : undefined;
  const suggested = suggestedTitle(form, choices, t);
  const title = form.title?.trim() || suggested;
  const drafted: WidgetFields = {
    title,
    projectKey: form.projectKey || null,
    projectName: form.projectName || null,
    shape: form.shape,
    question: questionOf(form, properties),
  };
  // The questions are numbered as they show: those a shape does not ask are not counted.
  const shapeStep = choices.flow ? 1 : 2;
  const groupStep = shapeStep + (choices.grouped ? 1 : 0);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Stops here: the page's own form, if any, is not submitted.
    event.stopPropagation();
    if (problems.length === 0) {
      onApply(drafted);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        title={widget ? t('statistics.form.editTitle') : t('statistics.form.newTitle')}
        description={t('statistics.form.description')}
        closeLabel={t('statistics.form.close')}
        className="max-w-6xl"
      >
        <form noValidate onSubmit={apply} className="flex flex-col gap-5">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="flex min-w-0 flex-col gap-6">
              <MeasureChoices form={form} set={set} choices={choices} step={1} error={noNumber} />
              {choices.flow ? null : <ShapeChoices form={form} set={set} step={shapeStep} />}
              {choices.grouped ? (
                <GroupChoices
                  form={form}
                  set={set}
                  choices={choices}
                  step={groupStep}
                  error={noProperty}
                />
              ) : null}
              <FilterChoices
                form={form}
                set={set}
                choices={choices}
                step={groupStep + 1}
                fields={fields.data}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-4 self-start rounded-lg bg-background p-4 lg:sticky lg:top-0">
              <Field
                label={t('statistics.form.title')}
                description={form.title?.trim() ? undefined : t('statistics.form.suggested')}
              >
                {(control) => (
                  <Input
                    {...control}
                    value={form.title ?? suggested}
                    placeholder={suggested}
                    maxLength={STATISTIC_TITLE_MAX_LENGTH}
                    autoComplete="off"
                    onChange={(event) => set({ title: event.target.value })}
                  />
                )}
              </Field>
              <WidgetPreview
                widget={{
                  ...drafted,
                  key: 'preview',
                  lost: false,
                  ...STATISTIC_DEFAULT_SIZES[form.shape],
                }}
                state={choices.flow ? null : form.state}
                days={form.days}
                problem={noNumber ?? noProperty}
                pageProjectKey={pageProjectKey}
              />
            </div>
          </div>
          <Actions adding={widget === null} blocked={problems.length > 0} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** What ends the dialog: giving up, or keeping the chart, which a new one says where it goes. */
function Actions({ adding, blocked }: { adding: boolean; blocked: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="m-0 text-sm text-muted-foreground">
        {adding ? t('statistics.form.addedLast') : null}
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <DialogClose asChild>
          <Button variant="secondary">{t('statistics.form.cancel')}</Button>
        </DialogClose>
        <Button type="submit" disabled={blocked}>
          {adding ? <PlusIcon aria-hidden="true" /> : null}
          {adding ? t('statistics.form.add') : t('statistics.form.apply')}
        </Button>
      </div>
    </div>
  );
}
