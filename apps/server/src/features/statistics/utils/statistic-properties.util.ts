import { type Db, schema } from '@toppo-tracker/db';
import {
  STATISTIC_GROUP_PROPERTY_TYPES,
  STATISTIC_MEASURE_PROPERTY_TYPE,
  type StatisticFieldsResponse,
} from '@toppo-tracker/shared';
import { and, asc, inArray, isNull } from 'drizzle-orm';
import { HttpError } from '../../../platform/http/http-error.ts';
import { propertiesOf } from '../../../platform/plugins/plugin-properties.ts';

const { properties } = schema;

export type StatisticProperty = StatisticFieldsResponse['properties'][number];

const TYPES: StatisticProperty['type'][] = [
  ...STATISTIC_GROUP_PROPERTY_TYPES,
  STATISTIC_MEASURE_PROPERTY_TYPE,
];

const isStatisticType = (type: string): type is StatisticProperty['type'] =>
  (TYPES as readonly string[]).includes(type);

/**
 * The properties statistics group by or measure: those a project's issues take when it is one,
 * the instance's otherwise (a project's own mean nothing across projects). Texts and dates are
 * left out: neither groups nor adds up.
 */
export async function statisticProperties(
  db: Pick<Db, 'select'>,
  projectId: string | null,
): Promise<StatisticProperty[]> {
  const rows = await db
    .select({
      id: properties.id,
      name: properties.name,
      type: properties.type,
      display: properties.display,
    })
    .from(properties)
    .where(
      and(
        projectId === null ? isNull(properties.projectId) : propertiesOf(projectId),
        inArray(properties.type, TYPES),
      ),
    )
    .orderBy(asc(properties.createdAt), asc(properties.id));
  return rows.flatMap(({ type, ...row }) => (isStatisticType(type) ? [{ ...row, type }] : []));
}

/** The property a statistic names, of one of the kinds it may be: refused otherwise. */
export async function statisticPropertyOf(
  db: Pick<Db, 'select'>,
  projectId: string | null,
  propertyId: string,
  use: 'group' | 'measure',
): Promise<StatisticProperty> {
  const found = (await statisticProperties(db, projectId)).find(({ id }) => id === propertyId);
  const measured = found?.type === STATISTIC_MEASURE_PROPERTY_TYPE;
  if (!found || measured !== (use === 'measure')) {
    throw new HttpError(400, 'PROPERTY_NOT_FOUND', 'This property cannot be counted here');
  }
  return found;
}
