import type { StatisticsQuery } from '@toppo-tracker/shared';
import { useI18n } from '../../../../shared/i18n/i18n-provider.tsx';
import type { Widget } from '../../models/widget.model.ts';
import { WidgetContent } from '../widget-content.tsx';

/**
 * The chart as its choices make it, before it is kept: asked of the server as it will be, so
 * that what shows is what the dashboard will show, the reader's own figures.
 */
export function WidgetPreview({
  widget,
  state,
  days,
  problem,
  pageProjectKey,
}: {
  /** The chart the form describes. */
  widget: Widget;
  /** Which issues it keeps, said under its title: their state, unless it counts them all. */
  state: StatisticsQuery['state'] | null;
  /** How far back it reads, in days; `''` for all time. */
  days: string;
  /** Why it cannot be drawn yet, if it cannot. */
  problem: string | undefined;
  pageProjectKey: string | undefined;
}) {
  const { t } = useI18n();
  const period = days ? t('statistics.form.lastDays', { days }) : t('statistics.form.allTime');
  const subtitle = state ? `${t(`statistics.states.${state}`)} · ${period}` : period;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-xs font-medium text-muted-foreground uppercase">
          {t('statistics.form.preview')}
        </p>
        <span className="rounded-full bg-surface-hover px-2 py-0.5 text-xs text-muted-foreground">
          {t('statistics.form.yourData')}
        </span>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="m-0 truncate text-sm font-semibold text-foreground">{widget.title}</p>
          <p className="m-0 truncate text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <div
          // biome-ignore lint/a11y/noNoninteractiveTabindex: what scrolls takes the focus, to be scrolled with the keyboard too.
          tabIndex={0}
          className="h-64 overflow-y-auto rounded-md pr-1 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {problem ? (
            <p className="m-0 text-sm text-muted-foreground">{problem}</p>
          ) : (
            <WidgetContent widget={widget} pageProjectKey={pageProjectKey} />
          )}
        </div>
      </div>
      {widget.projectKey ? null : (
        <p className="m-0 text-xs text-muted-foreground">{t('statistics.form.followsPageNote')}</p>
      )}
    </div>
  );
}
