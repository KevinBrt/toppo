import { DEFAULT_PRIORITIES, DEFAULT_STATUSES } from '@toppo-tracker/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import {
  ADA,
  defaultField,
  fakeIssue,
  fakeProject,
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

/** WEB with three open issues and one closed in two days; API with one open issue. */
function server(user = GRACE) {
  return fakeServer({
    user,
    projects: [fakeProject('WEB', 'Website'), fakeProject('API', 'Zeta API')],
    issues: [
      fakeIssue('WEB', 1, 'Broken link', { assigneeId: GRACE.id, createdAt: daysAgo(3) }),
      fakeIssue('WEB', 2, 'Export is empty', { priorityId: URGENT.id, createdAt: daysAgo(3) }),
      fakeIssue('WEB', 3, 'Slow search', { createdAt: daysAgo(40) }),
      fakeIssue('WEB', 4, 'Typo', {
        statusId: RESOLVED.id,
        createdAt: daysAgo(4),
        closedAt: daysAgo(2),
      }),
      fakeIssue('API', 1, 'Rate limit too low', { createdAt: daysAgo(10) }),
    ],
  });
}

/** What the card of a statistic says under its title, read again until it says what is expected. */
const card = (name: string) => () =>
  [...document.querySelectorAll('section')].find(
    (section) => section.querySelector('h2')?.textContent === name,
  )?.textContent ?? null;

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

  it('stacks its cards on phones, without scrolling sideways', async () => {
    await page.viewport(375, 800);
    server(ADA);
    await renderApp({ path: '/statistics' });

    await expect.poll(card('Average time to close, last 30 days')).toContain('2 days');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
  });
});
