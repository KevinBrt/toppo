import { DEFAULT_PRIORITIES, DEFAULT_STATUSES } from '@toppo-tracker/core';
import type { StatisticWidget } from '@toppo-tracker/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  ADA,
  defaultField,
  fakeIssue,
  fakeProject,
  fakeProperty,
  fakeServer,
  GRACE,
  renderApp,
} from '../../../test-helpers.tsx';

beforeEach(async () => {
  await page.viewport(1280, 900);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const URGENT = defaultField(DEFAULT_PRIORITIES, 'urgent');
const RESOLVED = defaultField(DEFAULT_STATUSES, 'resolved');
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

const TEAM = fakeProperty(1, 'Team', ['Core', 'Growth']);
const ESTIMATE = fakeProperty(2, 'Estimate', [], { type: 'number' });
const CORE = TEAM.options[0]?.id ?? '';
const GROWTH = TEAM.options[1]?.id ?? '';

/** A chart of one's own, as the server keeps it. */
function ownChart(
  seed: number,
  title: string,
  rest: Partial<StatisticWidget> = {},
): StatisticWidget {
  return {
    id: `01a1569b-9900-7000-8000-00000000080${seed}`,
    title,
    project: null,
    lost: false,
    shape: 'bars',
    width: 2,
    height: 2,
    question: { measure: 'count', state: 'all', groupBy: 'status' },
    ...rest,
  };
}

/**
 * WEB with three open issues and one closed in two days; API with one open issue. Three of them
 * have a team, two of WEB an estimate.
 */
function server(user = GRACE, statisticWidgets: StatisticWidget[] = []) {
  return fakeServer({
    user,
    statisticWidgets,
    properties: [TEAM, ESTIMATE],
    projects: [fakeProject('WEB', 'Website'), fakeProject('API', 'Zeta API')],
    issues: [
      fakeIssue('WEB', 1, 'Broken link', {
        assigneeId: GRACE.id,
        createdAt: daysAgo(3),
        properties: { [TEAM.id]: CORE, [ESTIMATE.id]: 3 },
      }),
      fakeIssue('WEB', 2, 'Export is empty', {
        priorityId: URGENT.id,
        createdAt: daysAgo(3),
        properties: { [TEAM.id]: CORE, [ESTIMATE.id]: 5 },
      }),
      fakeIssue('WEB', 3, 'Slow search', { createdAt: daysAgo(40) }),
      fakeIssue('WEB', 4, 'Typo', {
        statusId: RESOLVED.id,
        createdAt: daysAgo(4),
        closedAt: daysAgo(2),
      }),
      fakeIssue('API', 1, 'Rate limit too low', {
        createdAt: daysAgo(10),
        properties: { [TEAM.id]: GROWTH },
      }),
    ],
  });
}

/** What the card of a statistic says under its title, read again until it says what is expected. */
const card = (name: string) => () =>
  [...document.querySelectorAll('section')].find(
    (section) => section.querySelector('h2')?.textContent === name,
  )?.textContent ?? null;

/** The titles of the charts, in the order the page shows them. */
const titles = () => [...document.querySelectorAll('section h2')].map((title) => title.textContent);

describe('the statistics screen', () => {
  it('shows the figures and charts of every project one sees statistics in', async () => {
    server();
    const { screen } = await renderApp({ path: '/statistics' });

    await expect
      .element(screen.getByRole('heading', { level: 1, name: 'Statistics' }))
      .toBeVisible();
    await expect.poll(card('Average time to close, last 30 days')).toContain('2 days');
    await expect.poll(card('Open issues')).toContain('4');
    await expect.poll(card('Open issues by status')).toContain('New4');
    await expect.poll(card('Open issues by priority')).toContain('Urgent1');
    await expect.poll(card('Open issues by priority')).toContain('Normal3');
    await expect.poll(card('Open issues by assignee')).toContain('Unassigned3');
    await expect.poll(card('Open issues by assignee')).toContain('Grace Hopper1');
    await expect.poll(card('Open issues by project')).toContain('Website3');
    await expect.poll(card('Open issues by project')).toContain('Zeta API1');
    // Every week has its row for screen readers, the series their totals.
    const flow = card('Created and closed, last 12 weeks');
    await expect.poll(flow).toContain('Created5');
    await expect.poll(flow).toContain('Closed1');
    const weeks = screen.getByRole('table', { name: 'Created and closed, last 12 weeks' });
    expect(weeks.getByRole('row').elements().length).toBeGreaterThanOrEqual(13);
  });

  it('narrows to one project, kept in the address', async () => {
    server();
    const { screen, router } = await renderApp({ path: '/statistics' });
    await expect.poll(card('Open issues by project')).toContain('Zeta API1');

    await screen.getByLabelText('Project').selectOptions('Zeta API');

    await expect.poll(card('Open issues by status')).toContain('New1');
    expect(router.state.location.search).toMatchObject({ project: 'API' });
    await expect.poll(card('Open issues by project')).toBeNull();
    // Nothing closed there lately: no average of nothing.
    await expect.poll(card('Average time to close, last 30 days')).toContain('No issue to count.');
  });

  it('is offered to those who see statistics somewhere', async () => {
    server();
    const { screen } = await renderApp({ path: '/issues' });

    await expect.element(screen.getByRole('link', { name: 'Statistics' })).toBeVisible();
  });

  it('is not offered to those who see statistics nowhere', async () => {
    // Grace works in no project: there is nothing she may count.
    fakeServer({
      user: GRACE,
      projects: [fakeProject('WEB', 'Website', { members: [{ userId: ADA.id, roleId: null }] })],
    });
    const { screen } = await renderApp({ path: '/my-issues' });

    await expect.element(screen.getByRole('link', { name: 'My issues' })).toBeVisible();
    await expect.element(screen.getByRole('link', { name: 'Statistics' })).not.toBeInTheDocument();
  });

  it('adds a chart grouped by a property, which makes the charts one’s own', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(card('Open issues')).toContain('4');
    await expect
      .element(screen.getByRole('button', { name: 'Back to the default charts' }))
      .not.toBeInTheDocument();

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    await dialog.getByLabelText('Title').fill('Issues by team');
    await dialog.getByLabelText('Grouped by').selectOptions('A property');
    await expect.element(dialog.getByLabelText('Property', { exact: true })).toHaveValue(TEAM.id);
    await dialog.getByRole('button', { name: 'Apply' }).click();

    // Issues without a team are counted too, after the teams.
    await expect.poll(card('Issues by team')).toContain('Core2');
    await expect.poll(card('Issues by team')).toContain('Growth1');
    await expect.poll(card('Issues by team')).toContain('No value2');
    // The default charts came along, and may now be brought back.
    expect(fake.state.statisticWidgets).toHaveLength(8);
    expect(fake.state.statisticWidgets.at(-1)).toMatchObject({
      title: 'Issues by team',
      project: null,
      shape: 'bars',
      question: { measure: 'count', state: 'all', groupBy: 'property', groupProperty: TEAM.id },
    });
    await expect
      .element(screen.getByRole('button', { name: 'Back to the default charts' }))
      .toBeVisible();
  });

  it('adds up a number property in a chart pinned to a project', async () => {
    server();
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(card('Open issues by project')).toContain('Zeta API1');

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    await dialog.getByLabelText('Title').fill('Work estimated');
    await dialog.getByLabelText('Project').selectOptions('Website');
    await dialog.getByLabelText('Shown as').selectOptions('A figure');
    await dialog.getByLabelText('Measure').selectOptions('Sum of a property');
    await expect.element(dialog.getByLabelText('Property measured')).toHaveValue(ESTIMATE.id);
    await dialog.getByRole('button', { name: 'Apply' }).click();

    // Its project is told beside its title.
    await expect.poll(card('Work estimated')).toContain('Website8');

    // It keeps reading its own project, whichever the page shows.
    await screen.getByLabelText('Project').selectOptions('Zeta API');
    await expect.poll(card('Open issues by status')).toContain('New1');
    await expect.poll(card('Work estimated')).toContain('Website8');
  });

  it('refuses a chart without a title', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(card('Open issues')).toContain('4');

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    await dialog.getByRole('button', { name: 'Apply' }).click();

    await expect.element(dialog.getByText('Give the chart a title.')).toBeVisible();
    expect(fake.state.statisticWidgets).toHaveLength(0);
  });

  it('says when no property can be measured or grouped by', async () => {
    const fake = fakeServer({ user: GRACE, projects: [fakeProject('WEB', 'Website')] });
    const { screen } = await renderApp({ path: '/statistics' });

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    await dialog.getByLabelText('Title').fill('Work estimated');
    await dialog.getByLabelText('Measure').selectOptions('Average of a property');
    await dialog.getByLabelText('Grouped by').selectOptions('A property');
    await dialog.getByRole('button', { name: 'Apply' }).click();

    await expect.element(dialog.getByText('No number property to measure here.')).toBeVisible();
    await expect.element(dialog.getByText('No property to group by here.')).toBeVisible();
    expect(fake.state.statisticWidgets).toHaveLength(0);
  });

  it('changes a chart of one’s own', async () => {
    const fake = server(GRACE, [ownChart(1, 'By status')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(card('By status')).toContain('New4');

    await screen.getByRole('button', { name: 'Actions for By status' }).click();
    await screen.getByRole('menuitem', { name: 'Edit' }).click();
    const dialog = screen.getByRole('dialog', { name: 'Edit the chart' });
    await expect.element(dialog.getByLabelText('Title')).toHaveValue('By status');
    await dialog.getByLabelText('Title').fill('Urgent, by assignee');
    await dialog.getByLabelText('Grouped by').selectOptions('Assignee');
    await dialog.getByLabelText('Priority').selectOptions('Urgent');
    await dialog.getByLabelText('Issues').selectOptions('Open');
    await dialog.getByRole('button', { name: 'Apply' }).click();

    await expect.poll(card('Urgent, by assignee')).toContain('Unassigned1');
    expect(fake.state.statisticWidgets).toHaveLength(1);
    expect(fake.state.statisticWidgets[0]?.question).toEqual({
      measure: 'count',
      state: 'open',
      groupBy: 'assignee',
      priority: URGENT.id,
    });
  });

  it('moves and removes charts, then brings the default ones back', async () => {
    const fake = server(GRACE, [ownChart(1, 'First'), ownChart(2, 'Second')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(titles).toEqual(['First', 'Second']);

    await screen.getByRole('button', { name: 'Actions for First' }).click();
    await expect.element(screen.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
    await screen.getByRole('menuitem', { name: 'Move down' }).click();
    await expect.poll(titles).toEqual(['Second', 'First']);

    await screen.getByRole('button', { name: 'Actions for Second' }).click();
    await screen.getByRole('menuitem', { name: 'Remove' }).click();
    await expect.poll(titles).toEqual(['First']);
    expect(fake.state.statisticWidgets.map(({ title }) => title)).toEqual(['First']);

    await screen.getByRole('button', { name: 'Back to the default charts' }).click();
    const confirm = screen.getByRole('dialog', { name: 'Go back to the default charts?' });
    await confirm.getByRole('button', { name: 'Back to the default charts' }).click();
    await expect.poll(card('Open issues')).toContain('4');
    expect(fake.state.statisticWidgets).toHaveLength(0);
  });

  it('tells a chart whose project is out of reach, and lets it be removed only', async () => {
    const fake = server(GRACE, [ownChart(1, 'Old project', { lost: true }), ownChart(2, 'Kept')]);
    const { screen } = await renderApp({ path: '/statistics' });

    await expect.poll(card('Old project')).toContain('This chart’s project is out of your reach.');
    await screen.getByRole('button', { name: 'Actions for Old project' }).click();
    await expect.element(screen.getByRole('menuitem', { name: 'Edit' })).toBeDisabled();
    await screen.getByRole('menuitem', { name: 'Remove' }).click();

    await expect.poll(titles).toEqual(['Kept']);
    expect(fake.state.statisticWidgets.map(({ title }) => title)).toEqual(['Kept']);
  });

  it('says when the charts could not be saved', async () => {
    const fake = server(GRACE, [ownChart(1, 'First'), ownChart(2, 'Second')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(titles).toEqual(['First', 'Second']);
    // Signed out meanwhile: the server takes nothing.
    fake.state.user = null;

    await screen.getByRole('button', { name: 'Actions for First' }).click();
    await screen.getByRole('menuitem', { name: 'Remove' }).click();

    await expect.element(screen.getByText('Your charts could not be saved.')).toBeVisible();
  });

  it('moves a chart by its handle with the keyboard, and keeps it the same chart', async () => {
    const fake = server(GRACE, [ownChart(1, 'First'), ownChart(2, 'Second'), ownChart(3, 'Third')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(titles).toEqual(['First', 'Second', 'Third']);

    const handle = screen.getByRole('button', { name: 'Move First' });
    await expect.element(handle).toHaveAttribute('aria-roledescription', 'movable item');
    handle.element().focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard(' ');

    await expect.poll(titles).toEqual(['Second', 'First', 'Third']);
    await expect.element(screen.getByText('First dropped at position 2 of 3.')).toBeInTheDocument();
    // Saved under the ids they had: none was made anew.
    await expect
      .poll(() => fake.state.statisticWidgets.map(({ id }) => id.slice(-1)))
      .toEqual(['2', '1', '3']);
  });

  it('keeps a chart just added the same card once the server has saved it', async () => {
    server();
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(card('Open issues')).toContain('4');

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    await dialog.getByLabelText('Title').fill('Mine');
    await dialog.getByRole('button', { name: 'Apply' }).click();
    const handle = screen.getByRole('button', { name: 'Move Mine' });
    await expect.element(handle).toBeInTheDocument();
    const before = handle.element();

    // The server's answer names the chart by an id: its card is not drawn anew for that.
    await expect
      .element(screen.getByRole('button', { name: 'Back to the default charts' }))
      .toBeVisible();
    await expect.poll(card('Mine')).toContain('New4');
    expect(screen.getByRole('button', { name: 'Move Mine' }).element()).toBe(before);
  });

  it('resizes a chart by its corner with the keyboard, within the grid', async () => {
    const fake = server(GRACE, [ownChart(1, 'First')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(titles).toEqual(['First']);
    const sizes = () => fake.state.statisticWidgets.map(({ width, height }) => [width, height]);

    const corner = screen.getByRole('button', { name: 'Resize First' });
    await expect
      .element(corner)
      .toHaveAccessibleDescription(
        'Drag, or press the arrow keys: left and right change the width, up and down the height.',
      );
    corner.element().focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(sizes).toEqual([[3, 2]]);
    await userEvent.keyboard('{ArrowDown}');
    await expect.poll(sizes).toEqual([[3, 3]]);
    await expect
      .element(screen.getByText('First: width 3 of 4, height 3 of 4.'))
      .toBeInTheDocument();

    // No wider than the grid: nothing more is saved.
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(sizes).toEqual([[4, 3]]);
    const saved = fake.requests.length;
    await userEvent.keyboard('{ArrowRight}');
    await expect
      .element(screen.getByText('First: width 4 of 4, height 3 of 4.'))
      .toBeInTheDocument();
    expect(fake.requests.length).toBe(saved);
  });

  it('gives each chart the columns and rows of its size', async () => {
    server(GRACE, [
      ownChart(1, 'Small', { width: 1, height: 1 }),
      ownChart(2, 'Large', { width: 4, height: 3 }),
    ]);
    await renderApp({ path: '/statistics' });
    await expect.poll(titles).toEqual(['Small', 'Large']);

    const heightOf = (name: string) =>
      [...document.querySelectorAll('section')]
        .find((section) => section.querySelector('h2')?.textContent === name)
        ?.getBoundingClientRect() ?? { width: 0, height: 0 };
    expect(heightOf('Large').width).toBeGreaterThan(heightOf('Small').width * 3);
    expect(heightOf('Large').height).toBeGreaterThan(heightOf('Small').height * 3);
  });

  it('searches the projects when there are too many to list', async () => {
    const many = Array.from({ length: 60 }, (_, at) =>
      fakeProject(`P${String(at).padStart(2, '0')}`, `Project ${String(at).padStart(2, '0')}`),
    );
    fakeServer({ user: GRACE, projects: [...many, fakeProject('ZED', 'Zed, the last one')] });
    const { screen, router } = await renderApp({ path: '/statistics' });

    const choice = screen.getByLabelText('Project');
    await expect.element(choice.getByRole('option', { name: 'Project 00' })).toBeInTheDocument();
    await expect
      .element(choice.getByRole('option', { name: 'Zed, the last one' }))
      .not.toBeInTheDocument();

    await screen.getByRole('searchbox', { name: 'Search a project' }).fill('zed');
    await expect
      .element(choice.getByRole('option', { name: 'Zed, the last one' }))
      .toBeInTheDocument();
    await choice.selectOptions('Zed, the last one');

    expect(router.state.location.search).toMatchObject({ project: 'ZED' });
    // Still chosen once the search is emptied, though past the first fifty.
    await screen.getByRole('searchbox', { name: 'Search a project' }).fill('');
    await expect.element(choice.getByRole('option', { name: 'Project 00' })).toBeInTheDocument();
    await expect.element(choice).toHaveValue('ZED');
  });

  it('offers no search while every project is listed', async () => {
    server();
    const { screen } = await renderApp({ path: '/statistics' });

    await expect
      .element(screen.getByLabelText('Project').getByRole('option', { name: 'Zeta API' }))
      .toBeInTheDocument();
    await expect
      .element(screen.getByRole('searchbox', { name: 'Search a project' }))
      .not.toBeInTheDocument();
  });

  it('stacks its cards on phones, without scrolling sideways', async () => {
    await page.viewport(375, 800);
    server(ADA);
    await renderApp({ path: '/statistics' });

    await expect.poll(card('Average time to close, last 30 days')).toContain('2 days');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
  });
});
