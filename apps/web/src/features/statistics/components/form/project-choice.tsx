import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Field, Input, Select } from '@toppo-tracker/ui';
import { useEffect, useState } from 'react';
import { useI18n } from '../../../../shared/i18n/i18n-provider.tsx';
import { StatisticsQueries } from '../../queries/statistics.queries.ts';

/** The search goes to the server once typing pauses, not on every key. */
const SEARCH_DELAY_MS = 300;

/**
 * Chooses one of the projects one sees statistics in, or none. The server lists them, the first
 * ones by name; when there are more, a search narrows them down. The project already chosen
 * stays among the choices whatever is searched.
 */
export function ProjectChoice({
  label,
  noneLabel,
  value,
  onChange,
}: {
  label: string;
  /** What choosing no project reads as. */
  noneLabel: string;
  /** The key of the project chosen; `''` for none. */
  value: string;
  onChange: (project: { key: string; name: string } | null) => void;
}) {
  const { t } = useI18n();
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const found = useQuery({
    ...StatisticsQueries.projects({
      ...(search ? { search } : {}),
      ...(value ? { include: value } : {}),
    }),
    // The choices stay while the next ones load: the select keeps what it shows.
    placeholderData: keepPreviousData,
  });
  const projects = found.data?.projects ?? [];
  const known = value === '' || projects.some(({ key }) => key === value);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Field label={label}>
        {(control) => (
          <Select
            {...control}
            value={value}
            onChange={(event) =>
              onChange(projects.find(({ key }) => key === event.target.value) ?? null)
            }
          >
            <option value="">{noneLabel}</option>
            {/* Until the server names it, or once it is out of reach. */}
            {known ? null : <option value={value}>{value}</option>}
            {projects.map(({ key, name }) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {found.data?.more || typed !== '' ? (
        <Input
          type="search"
          aria-label={t('statistics.searchProject')}
          placeholder={t('statistics.searchProject')}
          value={typed}
          maxLength={100}
          onChange={(event) => setTyped(event.target.value)}
        />
      ) : null}
    </div>
  );
}
