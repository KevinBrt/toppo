import type { StatisticFieldsResponse } from '@toppo-tracker/shared';
import { describe, expect, it } from 'vitest';
import type { Translate } from '../../../shared/i18n/i18n.types.ts';
import type { Widget } from '../models/widget.model.ts';
import {
  cardOf,
  choicesOf,
  formOf,
  problemsOf,
  questionOf,
  type WidgetForm,
  withCard,
  withGroup,
  withMeasure,
  withShape,
} from './widget-form.util.ts';
import { suggestedTitle } from './widget-title.util.ts';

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
  width: 6,
  height: 4,
  question: { measure: 'count', state: 'all', groupBy: 'status' },
  ...rest,
});

const form = (rest: Partial<WidgetForm> = {}): WidgetForm => ({ ...formOf(null), ...rest });

describe('formOf', () => {
  it('opens a new chart on columns of issues by status, not yet named', () => {
    expect(formOf(null)).toMatchObject({
      title: null,
      projectKey: '',
      projectName: '',
      shape: 'columns',
      measure: 'count',
      group: 'status',
      state: 'all',
      days: '',
      assignee: '',
    });
  });

  it('opens a chart on its own choices', () => {
    const opened = formOf(
      widget({
        projectKey: 'WEB',
        shape: 'line',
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

    expect(opened).toMatchObject({
      title: 'One',
      projectKey: 'WEB',
      shape: 'line',
      measure: 'sum',
      property: 'estimate',
      group: 'closedWeek',
      state: 'closed',
      days: '90',
      priority: 'p',
      category: 'c',
      assignee: 'me',
    });
  });

  it('keeps a grouping ready for a chart that has none', () => {
    expect(formOf(widget({ shape: 'number', question: { state: 'open' } })).group).toBe('status');
  });

  it('asks an assignee it cannot offer of anyone', () => {
    const someone = '01a1569b-9900-7000-8000-000000000002';
    expect(formOf(widget({ question: { assignee: someone } })).assignee).toBe('');
  });
});

describe('the last choice wins', () => {
  it('gives a line the weeks it runs through, and a ring a grouping that is none', () => {
    expect(withShape(form({ group: 'priority' }), 'line')).toMatchObject({
      shape: 'line',
      group: 'createdWeek',
    });
    expect(withShape(form({ group: 'closedWeek' }), 'line').group).toBe('closedWeek');
    expect(withShape(form({ group: 'closedWeek' }), 'donut')).toMatchObject({
      shape: 'donut',
      group: 'status',
    });
    expect(withShape(form({ group: 'assignee' }), 'bars')).toMatchObject({
      shape: 'bars',
      group: 'assignee',
    });
  });

  it('takes no ring of what does not add up', () => {
    const timed = form({ measure: 'resolutionTime' });

    expect(withShape(timed, 'donut')).toBe(timed);
    expect(withShape(form({ measure: 'sum' }), 'donut').shape).toBe('donut');
  });

  it('turns a line or a ring that cannot draw a grouping into columns', () => {
    expect(withGroup(form({ shape: 'line', group: 'createdWeek' }), 'status')).toMatchObject({
      shape: 'columns',
      group: 'status',
    });
    expect(withGroup(form({ shape: 'donut' }), 'closedWeek').shape).toBe('columns');
    expect(withGroup(form({ shape: 'line', group: 'createdWeek' }), 'closedWeek').shape).toBe(
      'line',
    );
    expect(withGroup(form({ shape: 'donut' }), 'priority').shape).toBe('donut');
    expect(withGroup(form({ shape: 'bars' }), 'createdWeek').shape).toBe('bars');
  });

  it('turns a ring into bars when its measure stops adding up', () => {
    expect(withMeasure(form({ shape: 'donut' }), 'resolutionTime')).toMatchObject({
      shape: 'bars',
      measure: 'resolutionTime',
    });
    expect(withMeasure(form({ shape: 'donut' }), 'sum').shape).toBe('donut');
    expect(withMeasure(form({ shape: 'columns' }), 'average').shape).toBe('columns');
  });
});

describe('the cards of what is measured', () => {
  it('reads the card of a form', () => {
    expect(cardOf(form())).toBe('count');
    expect(cardOf(form({ measure: 'resolutionTime' }))).toBe('resolutionTime');
    expect(cardOf(form({ measure: 'sum' }))).toBe('number');
    expect(cardOf(form({ measure: 'average' }))).toBe('number');
    expect(cardOf(form({ shape: 'flow', measure: 'average' }))).toBe('flow');
  });

  it('measures what a card says', () => {
    expect(withCard(form(), 'resolutionTime').measure).toBe('resolutionTime');
    // A number property is added up, unless it was already averaged.
    expect(withCard(form(), 'number').measure).toBe('sum');
    expect(withCard(form({ measure: 'average' }), 'number').measure).toBe('average');
    expect(withCard(form({ shape: 'donut' }), 'resolutionTime').shape).toBe('bars');
  });

  it('makes issues created and closed a chart of their own, and columns of what follows', () => {
    const flow = withCard(form({ shape: 'donut' }), 'flow');

    expect(flow.shape).toBe('flow');
    expect(withCard(flow, 'count')).toMatchObject({ shape: 'columns', measure: 'count' });
  });
});

describe('choicesOf', () => {
  it('sorts the properties into those measured and those grouped by', () => {
    const choices = choicesOf(form(), PROPERTIES);

    expect(choices.numbers).toEqual([ESTIMATE]);
    expect(choices.groupable).toEqual([TEAM, DONE]);
    expect(choices).toMatchObject({
      flow: false,
      grouped: true,
      onNumber: false,
      byProperty: false,
    });
  });

  it('keeps the property chosen, or stands the first in for one of another scope', () => {
    const byProperty = form({ group: 'property', groupProperty: 'done' });

    expect(choicesOf(byProperty, PROPERTIES).grouping).toEqual(DONE);
    expect(choicesOf({ ...byProperty, groupProperty: 'elsewhere' }, PROPERTIES).grouping).toEqual(
      TEAM,
    );
    expect(choicesOf(byProperty, []).grouping).toBeUndefined();
  });

  it('groups nothing in a figure, and measures no property in created and closed issues', () => {
    expect(choicesOf(form({ shape: 'number', group: 'property' }), PROPERTIES)).toMatchObject({
      grouped: false,
      byProperty: false,
    });
    expect(choicesOf(form({ shape: 'flow', measure: 'sum' }), PROPERTIES)).toMatchObject({
      flow: true,
      grouped: false,
      onNumber: false,
    });
  });
});

describe('problemsOf', () => {
  it('finds none in a chart of built-in fields, named or not', () => {
    expect(problemsOf(form(), [])).toEqual([]);
    expect(problemsOf(form({ title: '  ' }), [])).toEqual([]);
  });

  it('wants a property where one is measured or grouped by', () => {
    const onProperties = form({ measure: 'average', group: 'property' });

    expect(problemsOf(onProperties, [])).toEqual(['property', 'group']);
    expect(problemsOf(onProperties, PROPERTIES)).toEqual([]);
  });
});

describe('questionOf', () => {
  it('asks what the form says, leaving out what is not chosen', () => {
    expect(questionOf(form(), PROPERTIES)).toEqual({
      measure: 'count',
      state: 'all',
      groupBy: 'status',
    });
  });

  it('names the properties measured and grouped by, and the filters', () => {
    const filtered = form({
      measure: 'sum',
      group: 'property',
      state: 'open',
      days: '30',
      priority: 'p',
      category: 'c',
      assignee: 'none',
    });

    expect(questionOf(filtered, PROPERTIES)).toEqual({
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

  it('groups a figure by nothing, and a line by the week chosen', () => {
    expect(questionOf(form({ shape: 'number' }), PROPERTIES)).toEqual({
      measure: 'count',
      state: 'all',
    });
    expect(questionOf(form({ shape: 'line', group: 'closedWeek' }), PROPERTIES)).toEqual({
      measure: 'count',
      state: 'all',
      groupBy: 'closedWeek',
    });
  });

  it('counts created and closed issues whatever their state', () => {
    expect(questionOf(form({ shape: 'flow', state: 'open', days: '84' }), PROPERTIES)).toEqual({
      days: 84,
    });
  });

  it('groups a chart pinned to a project by status rather than by project', () => {
    const byProject = form({ group: 'project' });

    expect(questionOf(byProject, PROPERTIES).groupBy).toBe('project');
    expect(questionOf({ ...byProject, projectKey: 'WEB' }, PROPERTIES).groupBy).toBe('status');
  });
});

describe('suggestedTitle', () => {
  /** The name of each message and what it is given, in place of its words: what is said. */
  const t = ((key: string, params: Record<string, string | number> = {}) => {
    const name = key.replace('statistics.titles.', '');
    if (name === 'grouped') {
      return `${params['measure']} ${params['group']}`;
    }
    const given = Object.values(params);
    return given.length > 0 ? `${name}(${given.join(', ')})` : name;
  }) as Translate;
  const titleOf = (asked: WidgetForm) => suggestedTitle(asked, choicesOf(asked, PROPERTIES), t);

  it('reads the measure and the grouping', () => {
    expect(titleOf(form({ state: 'open' }))).toBe('count.open by.status');
    expect(titleOf(form({ measure: 'resolutionTime', group: 'closedWeek' }))).toBe(
      'resolutionTime by.closedWeek',
    );
  });

  it('names the properties measured and grouped by', () => {
    expect(titleOf(form({ measure: 'average', group: 'property', groupProperty: 'done' }))).toBe(
      'average(Estimate) byProperty(Done)',
    );
  });

  it('reads the measure alone for a figure, and its own words for created and closed', () => {
    expect(titleOf(form({ shape: 'number', measure: 'sum' }))).toBe('sum(Estimate)');
    expect(titleOf(form({ shape: 'flow' }))).toBe('flow');
  });

  it('says by status what a chart pinned to a project would say by project', () => {
    expect(titleOf(form({ group: 'project' }))).toBe('count.all by.project');
    expect(titleOf(form({ group: 'project', projectKey: 'WEB' }))).toBe('count.all by.status');
  });

  it('stays within the length of a title', () => {
    const long = { ...TEAM, name: 'x'.repeat(200) };
    const asked = form({ group: 'property', groupProperty: 'team' });

    expect(suggestedTitle(asked, choicesOf(asked, [long]), t)).toHaveLength(80);
  });
});
