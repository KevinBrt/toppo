import { STATISTIC_TITLE_MAX_LENGTH } from '@toppo-tracker/shared';
import type { Translate } from '../../../shared/i18n/i18n.types.ts';
import { type choicesOf, groupOfForm, type WidgetForm } from './widget-form.util.ts';

/**
 * What a chart is called until its owner names it: its choices, read as a title (`Open issues by
 * status`), within the length a title may have.
 */
export function suggestedTitle(
  form: WidgetForm,
  choices: ReturnType<typeof choicesOf>,
  t: Translate,
): string {
  if (choices.flow) {
    return t('statistics.titles.flow');
  }
  const measured = choices.measured?.name ?? t('statistics.measures.number');
  const measure = (() => {
    switch (form.measure) {
      case 'count':
        return t(`statistics.titles.count.${form.state}`);
      case 'resolutionTime':
        return t('statistics.titles.resolutionTime');
      default:
        return t(`statistics.titles.${form.measure}`, { property: measured });
    }
  })();
  if (!choices.grouped) {
    return measure.slice(0, STATISTIC_TITLE_MAX_LENGTH);
  }
  const by = groupOfForm(form);
  const group =
    by === 'property'
      ? t('statistics.titles.byProperty', {
          property: choices.grouping?.name ?? t('statistics.groups.property'),
        })
      : t(`statistics.titles.by.${by}`);
  return t('statistics.titles.grouped', { measure, group }).slice(0, STATISTIC_TITLE_MAX_LENGTH);
}
