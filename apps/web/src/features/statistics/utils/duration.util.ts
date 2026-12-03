const MINUTE = 60;
const HOUR = 3600;
const DAY = 86_400;

/** The units a duration reads in, the largest first, each from its own size up. */
const UNITS = [
  ['day', DAY],
  ['hour', HOUR],
] as const;

/** A duration in seconds as people read one: in days, in hours under a day, else in minutes. */
export function formatDuration(locale: string, seconds: number): string {
  const [unit, size] = UNITS.find(([, least]) => seconds >= least) ?? (['minute', MINUTE] as const);
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'long',
    maximumFractionDigits: 1,
  }).format(seconds / size);
}
