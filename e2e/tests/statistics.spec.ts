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
  await expect(byProject.getByText(`Statistics ${key}`)).toBeVisible();
  await expectAccessible(page);

  await page.getByLabel('Project', { exact: true }).selectOption({ label: `Statistics ${key}` });
  await expect(page).toHaveURL(new RegExp(`project=${key}`));
  const byStatus = page.getByRole('region', { name: 'Open issues by status' });
  await expect(byStatus.getByRole('listitem')).toHaveText('New2');
  await expect(byProject).toBeHidden();
  await expect(
    page.getByRole('table', { name: 'Created and closed, last 12 weeks' }),
  ).toBeAttached();
  await expectAccessible(page);
});
