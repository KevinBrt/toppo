import { randomInt } from 'node:crypto';
import { expect, expectAccessible, test } from './fixtures.ts';

test.use({ locale: 'en-US' });

test('an administrator reads the statistics of a project, among all of theirs', async ({
  page,
  baseURL,
}) => {
  const key = `S${randomInt(36 ** 5)
    .toString(36)
    .toUpperCase()}`;
  const headers = { origin: baseURL ?? '' };
  const created = await page.request.post('/api/v1/projects', {
    headers,
    data: { key, name: `Statistics ${key}` },
  });
  expect(created.status()).toBe(201);
  for (const title of ['Check the invoices', 'Empty CSV export']) {
    const issue = await page.request.post(`/api/v1/projects/${key}/issues`, {
      headers,
      data: { title },
    });
    expect(issue.status()).toBe(201);
  }

  await page.goto('/statistics');
  await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeVisible();
  const byProject = page.getByRole('region', { name: 'Open issues by project' });
  // The drawing is silent: the table beside it names each bar.
  await expect(byProject.getByRole('rowheader', { name: `Statistics ${key}` })).toBeAttached();
  await expectAccessible(page);

  await page.getByLabel('Project', { exact: true }).selectOption({ label: `Statistics ${key}` });
  await expect(page).toHaveURL(new RegExp(`project=${key}`));
  const byStatus = page.getByRole('region', { name: 'Open issues by status' });
  // Drawn as columns: its figures are told by the table screen readers hear.
  await expect(byStatus.getByRole('row', { name: 'New 2' })).toBeAttached();
  await expect(byProject).toBeHidden();
  await expect(
    page.getByRole('table', { name: 'Created and closed, last 12 weeks' }),
  ).toBeAttached();
  await expectAccessible(page);
});

// The dashboard is the administrator's, whom every test signs in as: changed alone, once the
// others are done, so that none reads charts another is replacing.
test('an administrator adds a chart of their own, pinned to a project, then goes back @instance', async ({
  page,
  baseURL,
}) => {
  const key = `S${randomInt(36 ** 5)
    .toString(36)
    .toUpperCase()}`;
  const headers = { origin: baseURL ?? '' };
  const created = await page.request.post('/api/v1/projects', {
    headers,
    data: { key, name: `Charts ${key}` },
  });
  expect(created.status()).toBe(201);
  for (const title of ['Check the invoices', 'Empty CSV export', 'Slow search']) {
    const issue = await page.request.post(`/api/v1/projects/${key}/issues`, {
      headers,
      data: { title },
    });
    expect(issue.status()).toBe(201);
  }

  await page.goto('/statistics');
  // Charts are only read until one chooses to arrange them.
  await page.getByRole('button', { name: 'Customize' }).click();
  await page.getByRole('button', { name: 'Add a chart' }).click();
  const dialog = page.getByRole('dialog', { name: 'New chart' });
  await dialog.getByLabel('Title').fill(`Statuses ${key}`);
  await dialog.getByRole('combobox', { name: 'Project' }).selectOption({ label: `Charts ${key}` });
  // A ring: the share of each status, named beside it.
  await dialog
    .getByRole('group', { name: 'How to show it?' })
    .getByText('Ring', { exact: true })
    .click();
  await expect(dialog.getByRole('radio', { name: 'Ring' })).toBeChecked();
  // The chart shows as it will be, from the issues just created.
  await expect(dialog.getByRole('listitem')).toHaveText('New3100%');
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Add the chart' }).click();

  const chart = page.getByRole('region', { name: `Statuses ${key}` });
  await expect(chart.getByText(`Charts ${key}`)).toBeVisible();
  await expect(chart.getByRole('listitem')).toHaveText('New3100%');
  // Kept by the server: still there once the page is loaded again.
  await page.reload();
  await page.getByRole('button', { name: 'Customize' }).click();
  await expect(chart.getByRole('listitem')).toHaveText('New3100%');
  await expectAccessible(page);

  // Added last: moved up with the keyboard, over the chart above, and made a column wider, both kept.
  const titles = page.locator('section h2');
  await expect(titles.last()).toHaveText(`Statuses ${key}`);
  await page.getByRole('button', { name: `Move Statuses ${key}` }).focus();
  // Each key once the one before was heard: the move listens to the arrows only once begun.
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: `Move Statuses ${key}` })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // The chart above is partly out of sight: the page scrolls as the chart goes up, an arrow at a
  // time, until it is over another.
  const over = page.getByText(new RegExp(`^Statuses ${key} is at position [1-7] of 8.$`));
  await expect(async () => {
    await page.keyboard.press('ArrowUp');
    await expect(over).toBeAttached({ timeout: 500 });
  }).toPass();
  await page.keyboard.press('Space');
  await expect(titles.last()).not.toHaveText(`Statuses ${key}`);
  await page.getByRole('button', { name: `Resize Statuses ${key}` }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText(`Statuses ${key}: width 7 of 12, height 4 of 12.`)).toBeAttached();
  await page.reload();
  await page.getByRole('button', { name: 'Customize' }).click();
  await expect(chart).toBeVisible();
  await expect(titles.last()).not.toHaveText(`Statuses ${key}`);
  await expectAccessible(page);

  // Dragged by its header with the mouse, onto the last chart, whose place it takes.
  const kept = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/statistics/dashboard') &&
      response.request().method() === 'PUT',
  );
  await chart.getByRole('heading').dragTo(titles.last(), { steps: 12 });
  await expect(titles).toHaveCount(8);
  await expect(titles.last()).toHaveText(`Statuses ${key}`);
  expect((await kept).status()).toBe(204);

  await page.getByRole('button', { name: `Actions for Statuses ${key}` }).click();
  await page.getByRole('menuitem', { name: 'Remove' }).click();
  await expect(chart).toBeHidden();

  // The session is shared by the tests: the default charts are brought back for the others.
  await page.getByRole('button', { name: 'Back to the default charts' }).click();
  await page
    .getByRole('dialog', { name: 'Go back to the default charts?' })
    .getByRole('button', { name: 'Back to the default charts' })
    .click();
  await expect(page.getByRole('button', { name: 'Back to the default charts' })).toBeHidden();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Add a chart' })).toBeHidden();
});
