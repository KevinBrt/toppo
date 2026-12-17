import { cn } from '@toppo-tracker/ui';
import { CheckIcon } from 'lucide-react';
import { type ReactNode, useId } from 'react';

export interface Option<Value extends string> {
  value: Value;
  label: string;
  /** A few words under the label, on a card. */
  hint?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

/**
 * How the choices look: a `card` says what it is in a sentence, a `tile` is a picture over a
 * word, a `chip` a picture beside a word, and `segments` are a few words side by side.
 */
type Look = 'card' | 'tile' | 'chip' | 'segments';

/** The square a picture sits in, which takes the accent with its choice. */
const PICTURE =
  'flex size-8 shrink-0 items-center justify-center rounded-md bg-surface-hover text-muted-foreground transition-colors group-has-[:checked]:bg-primary group-has-[:checked]:text-primary-foreground [&_svg]:size-4';

const BOXED =
  'rounded-lg border border-border bg-surface hover:border-border-strong has-[:checked]:border-primary has-[:checked]:bg-primary-subtle has-[:checked]:ring-1 has-[:checked]:ring-primary';

const LOOKS: Record<Look, { choice: string; picture: string }> = {
  // The mark of the chosen card sits in its corner: its words keep clear of it.
  card: { choice: cn(BOXED, 'items-center gap-3 py-2 pr-8 pl-3'), picture: PICTURE },
  tile: {
    choice: cn(BOXED, 'flex-col items-center justify-center gap-2 px-2 py-3 text-center'),
    picture: PICTURE,
  },
  chip: {
    choice:
      'items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 hover:border-border-strong has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:font-medium has-[:checked]:text-primary-foreground',
    picture:
      'shrink-0 text-muted-foreground group-has-[:checked]:text-primary-foreground [&_svg]:size-4',
  },
  segments: {
    choice:
      'flex-1 items-center justify-center rounded-md px-2 py-1.5 text-center text-muted-foreground has-[:checked]:bg-surface has-[:checked]:font-medium has-[:checked]:text-foreground has-[:checked]:shadow-xs',
    picture: '',
  },
};

/**
 * One choice among a few, all in sight: radio buttons under their question, drawn as cards,
 * tiles, chips or segments. Read and moved through as any radio group is: Tab reaches it, the
 * arrows change the choice.
 */
export function Options<Value extends string>({
  legend,
  step,
  look,
  value,
  options,
  onChange,
  className,
}: {
  /** The question the choices answer. */
  legend: string;
  /** Its place among the questions of the form, when they are numbered. */
  step?: number | undefined;
  look: Look;
  value: Value;
  options: readonly Option<Value>[];
  onChange: (value: Value) => void;
  /** How the choices are laid out: a grid, most often. */
  className?: string;
}) {
  const name = useId();
  const { choice, picture } = LOOKS[look];

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend
        className={cn(
          'mb-2 flex items-center gap-2 p-0',
          step === undefined
            ? 'text-xs font-medium text-muted-foreground'
            : 'text-sm font-semibold text-foreground',
        )}
      >
        {step === undefined ? null : (
          <span
            aria-hidden="true"
            className="flex size-5 items-center justify-center rounded-full bg-primary-subtle text-xs text-primary-subtle-foreground"
          >
            {step}
          </span>
        )}
        {legend}
      </legend>
      <div className={cn(look === 'segments' && 'flex rounded-lg bg-surface-hover p-1', className)}>
        {options.map((option, at) => (
          <label
            key={option.value}
            className={cn(
              'group relative flex min-w-0 cursor-pointer text-sm text-foreground transition-colors pointer-coarse:min-h-11',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
              'has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50',
              choice,
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
              // Named by its label alone: its hint is said after, as what describes it.
              aria-labelledby={`${name}-${at}-label`}
              aria-describedby={option.hint ? `${name}-${at}-hint` : undefined}
              className="sr-only"
            />
            {option.icon ? (
              <span aria-hidden="true" className={picture}>
                {option.icon}
              </span>
            ) : null}
            <span className="flex min-w-0 flex-col gap-0.5">
              <span
                id={`${name}-${at}-label`}
                className={cn(look === 'card' && 'font-semibold', look === 'chip' && 'truncate')}
              >
                {option.label}
              </span>
              {option.hint ? (
                <span id={`${name}-${at}-hint`} className="text-xs text-muted-foreground">
                  {option.hint}
                </span>
              ) : null}
            </span>
            {look === 'card' ? (
              <CheckIcon
                aria-hidden="true"
                className="absolute top-1/2 right-2.5 hidden size-4 -translate-y-1/2 rounded-full bg-primary p-0.5 text-primary-foreground group-has-[:checked]:block"
              />
            ) : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
