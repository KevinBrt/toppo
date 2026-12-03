import { describe, expect, it } from 'vitest';
import type { Widget } from '../models/widget.model.ts';
import { dashboardRequestOf, defaultWidgets, moved, showsIn, widgetOf } from './widgets.util.ts';

const widget = (key: string, rest: Partial<Widget> = {}): Widget => ({
  key,
  title: key,
  projectKey: null,
  projectName: null,
  lost: false,
  shape: 'bars',
  question: { measure: 'count', state: 'all', groupBy: 'status' },
  ...rest,
});

const keys = (widgets: readonly Widget[]) => widgets.map(({ key }) => key);

describe('defaultWidgets', () => {
  it('titles the seven charts everyone starts with', () => {
    const widgets = defaultWidgets({
      open: 'Open',
      resolution: 'Resolution',
      byStatus: 'Status',
      byPriority: 'Priority',
      byAssignee: 'Assignee',
      byProject: 'Project',
      flow: 'Flow',
    });

    expect(widgets.map(({ title }) => title)).toEqual([
      'Open',
      'Resolution',
      'Status',
      'Priority',
      'Assignee',
      'Project',
      'Flow',
    ]);
    expect(new Set(keys(widgets)).size).toBe(7);
    expect(widgets.every(({ projectKey }) => projectKey === null)).toBe(true);
  });
});

describe('widgetOf and dashboardRequestOf', () => {
  it('reads a chart of the server, then saves it as it was', () => {
    const read = widgetOf({
      id: '01a1569b-9900-7000-8000-000000000801',
      title: 'By status',
      project: { key: 'WEB', name: 'Website' },
      lost: false,
      shape: 'bars',
      question: { measure: 'count', state: 'open', groupBy: 'status' },
    });

    expect(read).toMatchObject({
      key: '01a1569b-9900-7000-8000-000000000801',
      projectKey: 'WEB',
      projectName: 'Website',
    });
    expect(dashboardRequestOf([read])).toEqual({
      widgets: [
        {
          title: 'By status',
          projectKey: 'WEB',
          shape: 'bars',
          question: { measure: 'count', state: 'open', groupBy: 'status' },
        },
      ],
    });
  });

  it('leaves out a chart that lost its project', () => {
    const request = dashboardRequestOf([widget('kept'), widget('lost', { lost: true })]);

    expect(request.widgets.map(({ title }) => title)).toEqual(['kept']);
  });
});

describe('moved', () => {
  const widgets = [widget('a'), widget('b'), widget('c')];

  it('moves a chart a place up or down', () => {
    expect(keys(moved(widgets, 'b', -1))).toEqual(['b', 'a', 'c']);
    expect(keys(moved(widgets, 'b', 1))).toEqual(['a', 'c', 'b']);
  });

  it('leaves the charts as they were at either end, and for a chart unknown', () => {
    expect(keys(moved(widgets, 'a', -1))).toEqual(['a', 'b', 'c']);
    expect(keys(moved(widgets, 'c', 1))).toEqual(['a', 'b', 'c']);
    expect(keys(moved(widgets, 'z', 1))).toEqual(['a', 'b', 'c']);
  });
});

describe('showsIn', () => {
  const byProject = widget('p', { question: { groupBy: 'project' } });

  it('shows a chart by project across projects only', () => {
    expect(showsIn(byProject, undefined)).toBe(true);
    expect(showsIn(byProject, 'WEB')).toBe(false);
    expect(showsIn({ ...byProject, projectKey: 'WEB' }, undefined)).toBe(false);
  });

  it('shows any other chart everywhere', () => {
    expect(showsIn(widget('s'), 'WEB')).toBe(true);
    expect(showsIn(widget('s', { projectKey: 'WEB' }), undefined)).toBe(true);
  });
});
