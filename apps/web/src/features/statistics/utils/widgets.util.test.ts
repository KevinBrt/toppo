import { describe, expect, it } from 'vitest';
import type { Widget } from '../models/widget.model.ts';
import {
  cellsAfterDrag,
  dashboardRequestOf,
  defaultWidgets,
  keyedAs,
  lengthAfterDrag,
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
  width: 6,
  height: 4,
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
    expect(widgets.map(({ shape }) => shape)).toEqual([
      'number',
      'number',
      'columns',
      'donut',
      'bars',
      'bars',
      'flow',
    ]);
    expect(widgets.every(({ projectKey }) => projectKey === null)).toBe(true);
    // Each of the size of its shape: figures low, charts of time across the grid.
    expect(widgets.map(({ width, height }) => `${width}x${height}`)).toEqual([
      '6x2',
      '6x2',
      '6x4',
      '6x4',
      '6x4',
      '6x4',
      '12x4',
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

    expect(made).toMatchObject({ key: 'new-1', lost: false, width: 12, height: 4 });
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

    expect(resized(widgets, 'b', { width: 3, height: 7 })).toMatchObject([
      { key: 'a', width: 6, height: 4 },
      { key: 'b', width: 3, height: 7 },
    ]);
    expect(resized(widgets, 'a', { width: 13, height: 1 })[0]).toMatchObject({
      width: 12,
      height: 2,
    });
  });
});

describe('cellsAfterDrag', () => {
  // Four cells of 100 px, 16 px apart.
  const side = { length: 448, span: 4, gap: 16 };

  it('snaps to the nearest cell', () => {
    expect(cellsAfterDrag(side, 0)).toBe(4);
    expect(cellsAfterDrag(side, 40)).toBe(4);
    expect(cellsAfterDrag(side, 70)).toBe(5);
    expect(cellsAfterDrag(side, -70)).toBe(3);
  });

  it('stays within what a chart may take', () => {
    expect(cellsAfterDrag(side, -1000)).toBe(2);
    expect(cellsAfterDrag(side, 5000)).toBe(12);
  });
});

describe('lengthAfterDrag', () => {
  // Four cells of 100 px, 16 px apart.
  const side = { length: 448, span: 4, gap: 16 };

  it('follows the pointer between the cells', () => {
    expect(lengthAfterDrag(side, 30)).toBe(478);
    expect(lengthAfterDrag(side, -30)).toBe(418);
  });

  it('stays between the two cells and the twelve a chart may take', () => {
    expect(lengthAfterDrag(side, -1000)).toBe(216);
    expect(lengthAfterDrag(side, 5000)).toBe(1376);
  });

  it('stays within a grid that shows fewer columns', () => {
    expect(lengthAfterDrag(side, 5000, 680)).toBe(680);
    // A single column, narrower than two cells of it: the grid has the last word.
    expect(lengthAfterDrag({ length: 300, span: 1, gap: 16 }, -50, 300)).toBe(300);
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
