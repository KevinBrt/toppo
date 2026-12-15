import { STATISTIC_SHAPES, type StatisticQuestion } from '@toppo-tracker/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { users } from '../auth.ts';
import { id, timestamps } from '../columns.ts';
import { projects } from '../projects.ts';

/**
 * The charts of someone's statistics, in the order they show: each a title, how it draws and the
 * question it asks, never figures (those are counted for whoever reads them). None while they
 * keep the default charts. A chart pinned to a project goes with it.
 */
export const statisticWidgets = pgTable(
  'statistic_widgets',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Its place among its owner's charts, from 0. */
    position: integer('position').notNull(),
    title: text('title').notNull(),
    /** The project it is pinned to; null when it follows the page's choice. */
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    shape: text('shape', { enum: STATISTIC_SHAPES }).notNull(),
    /** The columns and rows it takes in the dashboard's grid. */
    width: integer('width').notNull().default(6),
    height: integer('height').notNull().default(4),
    /** Checked by `statisticWidgetDraftSchema` as it is written and as it is read. */
    question: jsonb('question').$type<StatisticQuestion>().notNull(),
    ...timestamps,
  },
  (table) => [
    // Also the index of the owner's foreign key.
    unique('statistic_widgets_user_position_unique').on(table.userId, table.position),
    index('statistic_widgets_project_id_idx').on(table.projectId),
    check('statistic_widgets_position_check', sql`${table.position} >= 0`),
    check('statistic_widgets_title_not_blank', sql`btrim(${table.title}) <> ''`),
    // Mirrors STATISTIC_TITLE_MAX_LENGTH (`@toppo-tracker/shared`).
    check('statistic_widgets_title_length', sql`char_length(${table.title}) <= 80`),
    // Mirrors STATISTIC_SHAPES (`@toppo-tracker/shared`).
    check(
      'statistic_widgets_shape_check',
      sql`${table.shape} in ('number', 'bars', 'columns', 'donut', 'line', 'flow')`,
    ),
    // Mirror STATISTIC_SIZE_MIN and STATISTIC_SIZE_MAX (`@toppo-tracker/shared`).
    check('statistic_widgets_width_check', sql`${table.width} between 2 and 12`),
    check('statistic_widgets_height_check', sql`${table.height} between 2 and 12`),
    check('statistic_widgets_question_object', sql`jsonb_typeof(${table.question}) = 'object'`),
  ],
);
