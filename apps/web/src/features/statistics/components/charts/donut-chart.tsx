import { prefersLessMotion } from '@toppo-tracker/ui';
import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useI18n } from '../../../../shared/i18n/i18n-provider.tsx';
import type { ChartPoint } from '../../models/chart.model.ts';
import { type ChartProps, ChartTooltip, DRAWN_IN } from './chart-frame.tsx';

/**
 * The colors of the slices that have none of their own, in their fixed order: neighbors told
 * apart by any color vision. What stands for the rest is gray, the color of no group.
 */
const SLICE_COLORS = ['blue', 'pink', 'green', 'violet', 'orange', 'cyan'] as const;
const REST_COLOR = 'gray';

const inkOf = (color: string) => `var(--color-status-${color})`;

/**
 * The color of each slice: its own (a status's, a project's) when every slice has one and no two
 * share it, so that a status reads here as it does everywhere; else its place in the fixed order.
 */
function colorsOf(points: readonly ChartPoint[]): string[] {
  const named = points.filter(({ rest }) => !rest);
  const own = named.flatMap(({ color }) => (color ? [color] : []));
  const told = own.length === named.length && new Set(own).size === own.length;
  let placed = 0;
  return points.map(({ color, rest }) => {
    if (rest) {
      return inkOf(REST_COLOR);
    }
    if (told && color) {
      return inkOf(color);
    }
    placed += 1;
    return inkOf(SLICE_COLORS[(placed - 1) % SLICE_COLORS.length] ?? REST_COLOR);
  });
}

/**
 * The parts of a whole as a ring, the whole in its middle, each part named beside it with its
 * figure and its share: the list is what is read, by eyes and by screen readers alike, the ring
 * showing at a glance which part weighs most.
 */
export function DonutChart({ title, points, format }: Omit<ChartProps, 'whole'>) {
  const { locale } = useI18n();
  const colors = colorsOf(points);
  const slices = points.map(({ key, label, values }, at) => ({
    key,
    label,
    value: values[0] ?? 0,
    fill: colors[at] ?? inkOf(REST_COLOR),
  }));
  const total = slices.reduce((sum, { value }) => sum + value, 0);
  const share = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });

  return (
    <figure className="@container m-0 h-full min-h-44">
      <figcaption className="sr-only">{title}</figcaption>
      <div className="flex h-full flex-col items-center gap-4 @sm:flex-row @sm:gap-6">
        <div aria-hidden="true" className="relative size-40 shrink-0 text-xs">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 160, height: 160 }}
          >
            <PieChart accessibilityLayer={false}>
              <Tooltip
                isAnimationActive={false}
                content={({ active, payload }) => {
                  const slice = slices.find(({ label }) => label === payload[0]?.name);
                  return (
                    <ChartTooltip
                      active={active}
                      label={slice?.label ?? ''}
                      format={format}
                      items={slice ? [{ value: slice.value, color: slice.fill }] : []}
                    />
                  );
                }}
              />
              <Pie
                data={slices}
                dataKey="value"
                nameKey="label"
                innerRadius="66%"
                outerRadius="100%"
                // Slices keep apart: a gap of the card's color between two.
                paddingAngle={slices.length > 1 ? 2 : 0}
                cornerRadius={4}
                stroke="none"
                // The drawing is silent, the list beside it tells its figures: no stop for Tab in it.
                rootTabIndex={-1}
                startAngle={90}
                endAngle={-270}
                isAnimationActive={!prefersLessMotion()}
                animationBegin={0}
                animationDuration={DRAWN_IN}
              />
            </PieChart>
          </ResponsiveContainer>
          <p className="pointer-events-none absolute inset-0 m-0 flex items-center justify-center px-6 text-center text-xl font-semibold text-foreground tabular-nums">
            {format(total)}
          </p>
        </div>
        <ul className="m-0 flex w-full min-w-0 list-none flex-col gap-2 p-0 text-sm @sm:flex-1">
          {slices.map(({ key, label, value, fill }) => (
            <li key={key} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-[2px]"
                // The data's own color: the slice's.
                style={{ backgroundColor: fill }}
              />
              <span className="min-w-0 flex-1 truncate text-foreground">{label}</span>
              <span className="shrink-0 font-medium text-foreground tabular-nums">
                {format(value)}
              </span>
              <span className="w-10 shrink-0 text-right text-muted-foreground tabular-nums">
                {share.format(total > 0 ? value / total : 0)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}
