import { describe, expect, it } from 'vitest';
import type { Widget } from '../models/widget.model.ts';
import {
  cellsAfterDrag,
  dashboardRequestOf,
  defaultWidgets,
  keyedAs,
  moved,
  newWidget,
  reordered,
  resized,
  showsIn,
  widgetOf,
} from './widgets.util.ts';

const widget = (key: string, rest: Partial<Widget> = {}): Widget => ({
  key,
  title: key,
  projectKey: null,
  projectName: null,
  lost: false,
  shape: 'bars',
  width: 2,
  height: 2,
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
    // Each of the size of its shape: figures low, charts of time across the grid.
    expect(widgets.map(({ width, height }) => `${width}x${height}`)).toEqual([
      '2x1',
      '2x1',
      '2x2',
      '2x2',
      '2x2',
      '2x2',
      '4x2',
    ]);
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
      width: 3,
      height: 1,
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
          id: '01a1569b-9900-7000-8000-000000000801',
          title: 'By status',
          projectKey: 'WEB',
          shape: 'bars',
          width: 3,
          height: 1,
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

describe('newWidget', () => {
  it('makes a chart of the size of its shape, not yet the server’s', () => {
    const made = newWidget('new-1', {
      title: 'Flow',
      projectKey: null,
      projectName: null,
      shape: 'flow',
      question: {},
    });

    expect(made).toMatchObject({ key: 'new-1', lost: false, width: 4, height: 2 });
    expect(dashboardRequestOf([made]).widgets[0]).not.toHaveProperty('id');
  });
});

describe('keyedAs', () => {
  it('gives the charts saved the keys they had, and leaves any others theirs', () => {
    const widgets = [widget('id-1'), widget('id-2')];

    expect(keys(keyedAs(widgets, ['default-open', 'new-1']))).toEqual(['default-open', 'new-1']);
    expect(keys(keyedAs(widgets, []))).toEqual(['id-1', 'id-2']);
    expect(keys(keyedAs(widgets, ['a', 'b', 'c']))).toEqual(['id-1', 'id-2']);
  });
});

describe('reordered', () => {
  it('puts the charts shown in their new order, the hidden ones keeping their places', () => {
    const [a, hidden, b, c] = [widget('a'), widget('hidden'), widget('b'), widget('c')];

    expect(keys(reordered([a, hidden, b, c], [c, a, b]))).toEqual(['c', 'hidden', 'a', 'b']);
    expect(keys(reordered([a, hidden, b, c], [a, b, c]))).toEqual(['a', 'hidden', 'b', 'c']);
  });
});

describe('resized', () => {
  it('gives one chart another size, within the grid', () => {
    const widgets = [widget('a'), widget('b')];

    expect(resized(widgets, 'b', { width: 3, height: 1 })).toMatchObject([
      { key: 'a', width: 2, height: 2 },
      { key: 'b', width: 3, height: 1 },
    ]);
    expect(resized(widgets, 'a', { width: 9, height: 0 })[0]).toMatchObject({
      width: 4,
      height: 1,
    });
  });
});

describe('cellsAfterDrag', () => {
  // Two cells of 100 px, 16 px apart.
  const side = { length: 216, span: 2, gap: 16 };

  it('snaps to the nearest cell', () => {
    expect(cellsAfterDrag(side, 0)).toBe(2);
    expect(cellsAfterDrag(side, 40)).toBe(2);
    expect(cellsAfterDrag(side, 70)).toBe(3);
    expect(cellsAfterDrag(side, -70)).toBe(1);
  });

  it('stays within the grid', () => {
    expect(cellsAfterDrag(side, -1000)).toBe(1);
    expect(cellsAfterDrag(side, 1000)).toBe(4);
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
