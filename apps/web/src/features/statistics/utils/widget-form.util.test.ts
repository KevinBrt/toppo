import type { StatisticFieldsResponse } from '@toppo-tracker/shared';
import { describe, expect, it } from 'vitest';
import type { Widget } from '../models/widget.model.ts';
import { choicesOf, formOf, problemsOf, questionOf } from './widget-form.util.ts';

const TEAM = { id: 'team', name: 'Team', type: 'list', display: null } as const;
const DONE = { id: 'done', name: 'Done', type: 'checkbox', display: null } as const;
const ESTIMATE = { id: 'estimate', name: 'Estimate', type: 'number', display: null } as const;
const PROPERTIES: StatisticFieldsResponse['properties'] = [TEAM, ESTIMATE, DONE];

const widget = (rest: Partial<Widget>): Widget => ({
  key: 'one',
  title: 'One',
  projectKey: null,
  projectName: null,
  lost: false,
  shape: 'bars',
  width: 2,
  height: 2,
  question: { measure: 'count', state: 'all', groupBy: 'status' },
  ...rest,
});

describe('formOf', () => {
  it('opens a new chart on bars of issues by status', () => {
    expect(formOf(null)).toMatchObject({
      title: '',
      projectKey: '',
      projectName: '',
      shape: 'bars',
      measure: 'count',
      barGroup: 'status',
      weekGroup: 'createdWeek',
      state: 'all',
      days: '',
      assignee: '',
    });
  });

  it('opens a chart on its own choices', () => {
    const form = formOf(
      widget({
        projectKey: 'WEB',
        shape: 'weeks',
        question: {
          measure: 'sum',
          property: 'estimate',
          state: 'closed',
          groupBy: 'closedWeek',
          days: 90,
          priority: 'p',
          category: 'c',
          assignee: 'me',
        },
      }),
    );

    expect(form).toMatchObject({
      projectKey: 'WEB',
      shape: 'weeks',
      measure: 'sum',
      property: 'estimate',
      weekGroup: 'closedWeek',
      // Not a grouping of bars: bars would start by status.
      barGroup: 'status',
      state: 'closed',
      days: '90',
      priority: 'p',
      category: 'c',
      assignee: 'me',
    });
  });

  it('asks an assignee it cannot offer of anyone', () => {
    const someone = '01a1569b-9900-7000-8000-000000000002';
    expect(formOf(widget({ question: { assignee: someone } })).assignee).toBe('');
  });
});

describe('choicesOf', () => {
  it('sorts the properties into those measured and those grouped by', () => {
    const choices = choicesOf(formOf(null), PROPERTIES);

    expect(choices.numbers).toEqual([ESTIMATE]);
    expect(choices.groupable).toEqual([TEAM, DONE]);
    expect(choices).toMatchObject({ flow: false, onNumber: false, byProperty: false });
  });

  it('keeps the property chosen, or stands the first in for one of another scope', () => {
    const form = { ...formOf(null), barGroup: 'property', groupProperty: 'done' } as const;

    expect(choicesOf(form, PROPERTIES).grouping).toEqual(DONE);
    expect(choicesOf({ ...form, groupProperty: 'elsewhere' }, PROPERTIES).grouping).toEqual(TEAM);
    expect(choicesOf(form, []).grouping).toBeUndefined();
  });

  it('measures no property in a chart of created and closed issues', () => {
    const form = { ...formOf(null), shape: 'flow', measure: 'sum' } as const;

    expect(choicesOf(form, PROPERTIES)).toMatchObject({ flow: true, onNumber: false });
  });
});

describe('problemsOf', () => {
  it('finds none in a titled chart of built-in fields', () => {
    expect(problemsOf({ ...formOf(null), title: 'By status' }, [])).toEqual([]);
  });

  it('wants a title, of more than spaces', () => {
    expect(problemsOf({ ...formOf(null), title: '  ' }, PROPERTIES)).toEqual(['title']);
  });

  it('wants a property where one is measured or grouped by', () => {
    const form = {
      ...formOf(null),
      title: 'Work',
      measure: 'average',
      barGroup: 'property',
    } as const;

    expect(problemsOf(form, [])).toEqual(['property', 'group']);
    expect(problemsOf(form, PROPERTIES)).toEqual([]);
  });
});

describe('questionOf', () => {
  it('asks what the form says, leaving out what is not chosen', () => {
    expect(questionOf({ ...formOf(null), title: 'By status' }, PROPERTIES)).toEqual({
      measure: 'count',
      state: 'all',
      groupBy: 'status',
    });
  });

  it('names the properties measured and grouped by, and the filters', () => {
    const form = {
      ...formOf(null),
      measure: 'sum',
      barGroup: 'property',
      state: 'open',
      days: '30',
      priority: 'p',
      category: 'c',
      assignee: 'none',
    } as const;

    expect(questionOf(form, PROPERTIES)).toEqual({
      measure: 'sum',
      property: 'estimate',
      state: 'open',
      groupBy: 'property',
      groupProperty: 'team',
      days: 30,
      priority: 'p',
      category: 'c',
      assignee: 'none',
    });
  });

  it('groups a figure by nothing, and weeks by the week chosen', () => {
    expect(questionOf({ ...formOf(null), shape: 'number' }, PROPERTIES)).toEqual({
      measure: 'count',
      state: 'all',
    });
    expect(
      questionOf({ ...formOf(null), shape: 'weeks', weekGroup: 'closedWeek' }, PROPERTIES),
    ).toEqual({ measure: 'count', state: 'all', groupBy: 'closedWeek' });
  });

  it('counts created and closed issues whatever their state', () => {
    const form = { ...formOf(null), shape: 'flow', state: 'open', days: '84' } as const;

    expect(questionOf(form, PROPERTIES)).toEqual({ days: 84 });
  });

  it('groups a chart pinned to a project by status rather than by project', () => {
    const form = { ...formOf(null), barGroup: 'project' } as const;

    expect(questionOf(form, PROPERTIES).groupBy).toBe('project');
    expect(questionOf({ ...form, projectKey: 'WEB' }, PROPERTIES).groupBy).toBe('status');
  });
});
