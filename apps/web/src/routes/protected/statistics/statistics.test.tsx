import { DEFAULT_PRIORITIES, DEFAULT_STATUSES } from '@toppo-tracker/core';
import type { StatisticWidget } from '@toppo-tracker/shared';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

// What draws a chart comes when the first chart is drawn, and takes its time on a machine that
// runs slow: more than the second a test waits for a card to say its figures. Loaded here once,
// whichever test draws first.
beforeAll(async () => {
  await import('../../../features/statistics/components/charts/drawn-chart.tsx');
});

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
    width: 6,
    height: 4,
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

const sectionOf = (name: string) => {
  const section = [...document.querySelectorAll('section')].find(
    (candidate) => candidate.querySelector('h2')?.textContent === name,
  );
  if (!section) {
    throw new Error(`No chart called ${name}`);
  }
  return section;
};

/** An edge a chart is resized by with the pointer: no name, it is not the keyboard's. */
const edgeOf = (name: string, side: 'right' | 'bottom') => {
  const edge = sectionOf(name).querySelector(`[data-resize-edge="${side}"]`);
  if (!edge) {
    throw new Error(`No ${side} edge on ${name}`);
  }
  return edge;
};

const middleOf = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { clientX: left + width / 2, clientY: top + height / 2 };
};

const pointer = (type: string, at: { clientX: number; clientY: number }) =>
  new PointerEvent(type, { ...at, bubbles: true, isPrimary: true, button: 0 });

/** Presses on what is `from`, and travels to the middle of `to` in a few steps, as a hand does. */
async function dragTo(from: Element, to: Element) {
  const start = middleOf(from);
  const end = middleOf(to);
  from.dispatchEvent(pointer('pointerdown', start));
  for (const part of [0.25, 0.5, 0.75, 1, 1]) {
    document.dispatchEvent(
      pointer('pointermove', {
        clientX: start.clientX + (end.clientX - start.clientX) * part,
        clientY: start.clientY + (end.clientY - start.clientY) * part,
      }),
    );
    // What is drawn after a step is what the next one meets.
    await new Promise((drawn) => requestAnimationFrame(drawn));
  }
}

/** Opens the mode charts are arranged in: read only until then. */
const customize = (screen: { getByRole: typeof page.getByRole }) =>
  screen.getByRole('button', { name: 'Customize' }).click();

/** Answers a question of the chart's editor by pressing one of its choices, as a hand does. */
const choose = (dialog: { getByRole: typeof page.getByRole }, question: string, answer: string) =>
  dialog.getByRole('group', { name: question }).getByText(answer, { exact: true }).click();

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
    await customize(screen);
    await expect.poll(card('Open issues')).toContain('4');
    await expect
      .element(screen.getByRole('button', { name: 'Back to the default charts' }))
      .not.toBeInTheDocument();

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    await dialog.getByLabelText('Title').fill('Issues by team');
    await choose(dialog, 'Group by', 'A property');
    await expect.element(dialog.getByLabelText('Property', { exact: true })).toHaveValue(TEAM.id);
    await dialog.getByRole('button', { name: 'Add the chart' }).click();

    // Issues without a team are counted too, after the teams.
    await expect.poll(card('Issues by team')).toContain('Core2');
    await expect.poll(card('Issues by team')).toContain('Growth1');
    await expect.poll(card('Issues by team')).toContain('No value2');
    // The default charts came along, and may now be brought back.
    expect(fake.state.statisticWidgets).toHaveLength(8);
    expect(fake.state.statisticWidgets.at(-1)).toMatchObject({
      title: 'Issues by team',
      project: null,
      shape: 'columns',
      question: { measure: 'count', state: 'all', groupBy: 'property', groupProperty: TEAM.id },
    });
    await expect
      .element(screen.getByRole('button', { name: 'Back to the default charts' }))
      .toBeVisible();
  });

  it('adds up a number property in a chart pinned to a project', async () => {
    server();
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(card('Open issues by project')).toContain('Zeta API1');

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    await dialog.getByLabelText('Title').fill('Work estimated');
    await dialog.getByRole('combobox', { name: 'Project' }).selectOptions('Website');
    await choose(dialog, 'How to show it?', 'Key figure');
    await choose(dialog, 'What do you want to measure?', 'A number property');
    await expect.element(dialog.getByLabelText('Property measured')).toHaveValue(ESTIMATE.id);
    await expect.element(dialog.getByRole('radio', { name: 'Sum' })).toBeChecked();
    // A figure compares nothing: what to group by is no longer asked.
    await expect.element(dialog.getByRole('group', { name: 'Group by' })).not.toBeInTheDocument();
    await dialog.getByRole('button', { name: 'Add the chart' }).click();

    // Its project is told beside its title.
    await expect.poll(card('Work estimated')).toContain('Website8');

    // It keeps reading its own project, whichever the page shows.
    await screen.getByLabelText('Project').selectOptions('Zeta API');
    await expect.poll(card('Open issues by status')).toContain('New1');
    await expect.poll(card('Work estimated')).toContain('Website8');
  });

  it('calls a chart as its choices read until it is given a title', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(card('Open issues')).toContain('4');

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    const title = dialog.getByLabelText('Title');
    await expect.element(title).toHaveValue('Issues by status');
    await expect.element(title).toHaveAccessibleDescription('Suggested automatically');

    await choose(dialog, 'Issues', 'Open');
    await choose(dialog, 'Group by', 'Priority');
    await expect.element(title).toHaveValue('Open issues by priority');
    await dialog.getByRole('button', { name: 'Add the chart' }).click();

    await expect.poll(card('Open issues by priority')).toContain('Urgent1');
    expect(fake.state.statisticWidgets.at(-1)).toMatchObject({
      title: 'Open issues by priority',
      question: { measure: 'count', state: 'open', groupBy: 'priority' },
    });
  });

  it('shows the chart being made, from one’s own figures', async () => {
    server();
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(card('Open issues')).toContain('4');

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    const preview = dialog.getByRole('table', { name: 'Issues by status' });
    await expect.element(preview.getByRole('row', { name: 'New 4' })).toBeInTheDocument();
    await expect.element(preview.getByRole('row', { name: 'Resolved 1' })).toBeInTheDocument();
    await expect.element(dialog.getByText('Open and closed · All time')).toBeVisible();

    // It follows each choice: the issues kept, then how far back.
    await choose(dialog, 'Issues', 'Closed');
    await choose(dialog, 'Period', '7 d');
    await expect.element(dialog.getByText('Closed · Last 7 days')).toBeVisible();
    const closed = dialog.getByRole('table', { name: 'Closed issues by status' });
    await expect.element(closed.getByRole('row', { name: 'Resolved 1' })).toBeInTheDocument();
    await expect.element(closed.getByRole('row', { name: 'New 4' })).not.toBeInTheDocument();
  });

  it('never scrolls sideways, whatever the table screen readers hear holds', async () => {
    server();
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });

    const title = 'Issues of every team, open or closed, by the status they are in today';
    await dialog.getByLabelText('Title').fill(title);
    await expect.element(dialog.getByRole('table', { name: title })).toBeInTheDocument();

    const { scrollWidth, clientWidth } = dialog.element();
    expect(scrollWidth).toBe(clientWidth);
  });

  it('keeps the shape, the measure and the grouping in step, the last choice winning', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(card('Open issues')).toContain('4');

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    const chosen = (name: string) => dialog.getByRole('radio', { name });
    await expect.element(chosen('Bars')).toBeChecked();

    // A line runs through weeks.
    await choose(dialog, 'How to show it?', 'Line');
    await expect.element(chosen('Week of creation')).toBeChecked();
    // Statuses are no weeks: columns draw them.
    await choose(dialog, 'Group by', 'Status');
    await expect.element(chosen('Bars')).toBeChecked();

    // A ring shows parts of a whole, which a time is not.
    await choose(dialog, 'How to show it?', 'Ring');
    await expect.element(chosen('Ring')).toBeChecked();
    await choose(dialog, 'What do you want to measure?', 'Time to close');
    await expect.element(chosen('Horizontal bars')).toBeChecked();
    await expect.element(chosen('Ring')).toBeDisabled();
    await expect
      .element(dialog.getByText('A ring shows the parts of a whole: a number of issues, or a sum.'))
      .toBeVisible();

    // Issues created and closed are a chart of their own.
    await choose(dialog, 'What do you want to measure?', 'Created and closed');
    await expect
      .element(dialog.getByRole('group', { name: 'How to show it?' }))
      .not.toBeInTheDocument();
    await expect.element(dialog.getByRole('group', { name: 'Group by' })).not.toBeInTheDocument();
    await expect.element(dialog.getByLabelText('Title')).toHaveValue('Issues created and closed');
    await dialog.getByRole('button', { name: 'Add the chart' }).click();

    await expect.poll(card('Issues created and closed')).toContain('Created5');
    expect(fake.state.statisticWidgets.at(-1)).toMatchObject({ shape: 'flow', question: {} });
  });

  it('draws a ring with its parts named beside it, each with its share', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(card('Open issues')).toContain('4');

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    await choose(dialog, 'How to show it?', 'Ring');
    await dialog.getByRole('button', { name: 'Add the chart' }).click();

    // Four of the five issues are new, one resolved.
    await expect.poll(card('Issues by status')).toContain('New480%');
    await expect.poll(card('Issues by status')).toContain('Resolved120%');
    expect(fake.state.statisticWidgets.at(-1)).toMatchObject({ shape: 'donut' });
  });

  it('offers no property where there is none, and says so of a chart that had one', async () => {
    fakeServer({
      user: GRACE,
      projects: [fakeProject('WEB', 'Website')],
      statisticWidgets: [
        ownChart(1, 'Work by team', {
          question: {
            measure: 'average',
            property: ESTIMATE.id,
            state: 'all',
            groupBy: 'property',
            groupProperty: TEAM.id,
          },
        }),
      ],
    });
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const adding = screen.getByRole('dialog', { name: 'New chart' });
    await expect.element(adding.getByRole('radio', { name: 'Number of issues' })).toBeChecked();
    await expect
      .element(adding.getByRole('radio', { name: 'A number property' }))
      .not.toBeInTheDocument();
    await expect.element(adding.getByRole('radio', { name: 'A property' })).not.toBeInTheDocument();
    await adding.getByRole('button', { name: 'Cancel' }).click();

    await screen.getByRole('button', { name: 'Actions for Work by team' }).click();
    await screen.getByRole('menuitem', { name: 'Edit' }).click();
    const dialog = screen.getByRole('dialog', { name: 'Edit the chart' });
    await expect
      .element(dialog.getByText('No number property to measure here.').first())
      .toBeVisible();
    await expect.element(dialog.getByText('No property to group by here.')).toBeVisible();
    await expect.element(dialog.getByRole('button', { name: 'Apply' })).toBeDisabled();
  });

  it('changes a chart of one’s own', async () => {
    const fake = server(GRACE, [ownChart(1, 'By status')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(card('By status')).toContain('New4');

    await screen.getByRole('button', { name: 'Actions for By status' }).click();
    await screen.getByRole('menuitem', { name: 'Edit' }).click();
    const dialog = screen.getByRole('dialog', { name: 'Edit the chart' });
    await expect.element(dialog.getByLabelText('Title')).toHaveValue('By status');
    await expect.element(dialog.getByRole('radio', { name: 'Horizontal bars' })).toBeChecked();
    await dialog.getByLabelText('Title').fill('Urgent, by assignee');
    await choose(dialog, 'Group by', 'Assignee');
    await dialog.getByRole('combobox', { name: 'Priority' }).selectOptions('Urgent');
    await choose(dialog, 'Issues', 'Open');
    await dialog.getByRole('button', { name: 'Apply' }).click();

    await expect.poll(card('Urgent, by assignee')).toContain('Unassigned1');
    expect(fake.state.statisticWidgets).toHaveLength(1);
    expect(fake.state.statisticWidgets[0]).toMatchObject({ shape: 'bars' });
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
    await customize(screen);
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
    await customize(screen);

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
    await customize(screen);
    await expect.poll(titles).toEqual(['First', 'Second']);
    // Signed out meanwhile: the server takes nothing.
    fake.state.user = null;

    await screen.getByRole('button', { name: 'Actions for First' }).click();
    await screen.getByRole('menuitem', { name: 'Remove' }).click();

    await expect.element(screen.getByText('Your charts could not be saved.')).toBeVisible();
  });

  it('only shows the charts until one chooses to customize, then until one is done', async () => {
    server(GRACE, [ownChart(1, 'First'), ownChart(2, 'Second')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await expect.poll(card('First')).toContain('New4');
    const arranging = [
      screen.getByRole('button', { name: 'Move First' }),
      screen.getByRole('button', { name: 'Resize First' }),
      screen.getByRole('button', { name: 'Actions for First' }),
      screen.getByRole('button', { name: 'Add a chart' }),
      screen.getByRole('button', { name: 'Back to the default charts' }),
    ];
    for (const control of arranging) {
      await expect.element(control).not.toBeInTheDocument();
    }

    await customize(screen);
    for (const control of arranging) {
      await expect.element(control).toBeVisible();
    }
    await expect.element(screen.getByText(/^You are arranging your charts/)).toBeVisible();
    // The charts themselves stay as they were, figures included.
    await expect.poll(card('First')).toContain('New4');

    await screen.getByRole('button', { name: 'Done' }).click();
    for (const control of arranging) {
      await expect.element(control).not.toBeInTheDocument();
    }
    await expect.element(screen.getByRole('button', { name: 'Customize' })).toBeVisible();
  });

  it('moves a chart by its handle with the keyboard, and keeps it the same chart', async () => {
    const fake = server(GRACE, [ownChart(1, 'First'), ownChart(2, 'Second'), ownChart(3, 'Third')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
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

  it('drags a chart by its header with the pointer, the others making room as it goes', async () => {
    const fake = server(GRACE, [ownChart(1, 'First'), ownChart(2, 'Second'), ownChart(3, 'Third')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(titles).toEqual(['First', 'Second', 'Third']);
    const title = sectionOf('First').querySelector('h2');
    if (!title) {
      throw new Error('No title to drag the chart by');
    }

    await dragTo(title, sectionOf('Second'));
    // Second already took the first place, a picture of First under the pointer.
    await expect.poll(() => titles().slice(0, 3)).toEqual(['Second', 'First', 'Third']);
    expect(fake.state.statisticWidgets.map(({ id }) => id.slice(-1))).toEqual(['1', '2', '3']);

    document.dispatchEvent(pointer('pointerup', { clientX: 0, clientY: 0 }));
    await expect.poll(titles).toEqual(['Second', 'First', 'Third']);
    await expect
      .poll(() => fake.state.statisticWidgets.map(({ id }) => id.slice(-1)))
      .toEqual(['2', '1', '3']);
  });

  it('opens the menu of a chart from its header without moving the chart', async () => {
    const fake = server(GRACE, [ownChart(1, 'First'), ownChart(2, 'Second')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(titles).toEqual(['First', 'Second']);
    const saved = fake.requests.length;

    await screen.getByRole('button', { name: 'Actions for First' }).click();
    await expect.element(screen.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
    expect(titles()).toEqual(['First', 'Second']);
    expect(fake.requests.length).toBe(saved);
  });

  it('resizes a chart by dragging its corner, to whole columns and rows', async () => {
    const fake = server(GRACE, [ownChart(1, 'First'), ownChart(2, 'Second')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(titles).toEqual(['First', 'Second']);
    const sizes = () => fake.state.statisticWidgets.map(({ width, height }) => [width, height]);

    // From the corner of First to the middle of Second, beside it: a quarter of the grid further,
    // half its height up.
    await userEvent.dragAndDrop(
      screen.getByRole('button', { name: 'Resize First' }),
      screen.getByRole('region', { name: 'Second' }),
    );

    await expect.poll(sizes).toEqual([
      [9, 2],
      [6, 4],
    ]);
    await expect
      .element(screen.getByText('First: width 9 of 12, height 2 of 12.'))
      .toBeInTheDocument();
    // Let go, the card is its cell's size again: nothing of the drag is left on it.
    await expect.poll(() => sectionOf('First').style.width).toBe('');
  });

  it('resizes a chart by its right edge in width only, by its bottom edge in height only', async () => {
    // Low charts: the three rows they come to take fit the screen, which does not scroll meanwhile.
    const fake = server(GRACE, [
      ownChart(1, 'First', { height: 2 }),
      ownChart(2, 'Second', { height: 2 }),
      ownChart(3, 'Third', { width: 12, height: 2 }),
    ]);
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(titles).toEqual(['First', 'Second', 'Third']);
    const sizes = () => fake.state.statisticWidgets.map(({ width, height }) => [width, height]);

    // To the middle of Second, beside it: a quarter of the grid further.
    await userEvent.dragAndDrop(
      edgeOf('First', 'right'),
      screen.getByRole('region', { name: 'Second' }),
    );
    await expect.poll(sizes).toEqual([
      [9, 2],
      [6, 2],
      [12, 2],
    ]);

    // To the middle of Third, under it: half the height of Third lower.
    await userEvent.dragAndDrop(
      edgeOf('Second', 'bottom'),
      screen.getByRole('region', { name: 'Third' }),
    );
    await expect.poll(sizes).toEqual([
      [9, 2],
      [6, 3],
      [12, 2],
    ]);
    await expect
      .element(screen.getByText('Second: width 6 of 12, height 3 of 12.'))
      .toBeInTheDocument();
  });

  it('keeps the width of a chart resized where the grid shows one column', async () => {
    // Tall enough for both charts: the page does not scroll under the pointer.
    await page.viewport(375, 1600);
    const fake = server(GRACE, [ownChart(1, 'First'), ownChart(2, 'Second')]);
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(titles).toEqual(['First', 'Second']);
    const sizes = () => fake.state.statisticWidgets.map(({ width, height }) => [width, height]);

    // From the corner of First to the middle of Second, under it: lower, and half a column back.
    await userEvent.dragAndDrop(
      screen.getByRole('button', { name: 'Resize First' }),
      screen.getByRole('region', { name: 'Second' }),
    );

    await expect.poll(sizes).toEqual([
      [6, 6],
      [6, 4],
    ]);
  });

  it('keeps a chart just added the same card once the server has saved it', async () => {
    server();
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
    await expect.poll(card('Open issues')).toContain('4');

    await screen.getByRole('button', { name: 'Add a chart' }).click();
    const dialog = screen.getByRole('dialog', { name: 'New chart' });
    await dialog.getByLabelText('Title').fill('Mine');
    await dialog.getByRole('button', { name: 'Add the chart' }).click();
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
    const fake = server(GRACE, [ownChart(1, 'First', { width: 10 })]);
    const { screen } = await renderApp({ path: '/statistics' });
    await customize(screen);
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
    await expect.poll(sizes).toEqual([[11, 4]]);
    await userEvent.keyboard('{ArrowDown}');
    await expect.poll(sizes).toEqual([[11, 5]]);
    await expect
      .element(screen.getByText('First: width 11 of 12, height 5 of 12.'))
      .toBeInTheDocument();

    // No wider than the grid: nothing more is saved.
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(sizes).toEqual([[12, 5]]);
    const saved = fake.requests.length;
    await userEvent.keyboard('{ArrowRight}');
    await expect
      .element(screen.getByText('First: width 12 of 12, height 5 of 12.'))
      .toBeInTheDocument();
    expect(fake.requests.length).toBe(saved);
  });

  it('gives each chart the columns and rows of its size', async () => {
    server(GRACE, [
      ownChart(1, 'Small', { width: 3, height: 2 }),
      ownChart(2, 'Large', { width: 12, height: 7 }),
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
