import { randomInt } from 'node:crypto';
import { ADMIN } from './admin.ts';
import { expect, expectAccessible, test } from './fixtures.ts';

test.use({ locale: 'en-US' });

test('a comment is written, edited, then deleted', async ({ page, baseURL }) => {
  const key = `C${randomInt(36 ** 5)
    .toString(36)
    .toUpperCase()
    .padStart(5, '0')}`;
  const headers = { origin: baseURL ?? '' };
  expect(
    (
      await page.request.post('/api/v1/projects', { headers, data: { key, name: `Talk ${key}` } })
    ).status(),
  ).toBe(201);
  expect(
    (
      await page.request.post(`/api/v1/projects/${key}/issues`, {
        headers,
        data: { title: 'Invoices fail to download' },
      })
    ).status(),
  ).toBe(201);

  await page.goto(`/issues/${key}-1`);
  const activity = page.getByRole('region', { name: 'Activity' });
  const box = activity.getByRole('textbox', { name: 'Add a comment' });
  await expect(box).toHaveAttribute('aria-placeholder', 'Write a comment…');
  // Written as it reads, as a description is: what follows the Bold button is bold.
  await box.click();
  await page.keyboard.type('Seen on ');
  await activity.getByRole('button', { name: 'Bold' }).click();
  await page.keyboard.type('Safari');
  await activity.getByRole('button', { name: 'Bold' }).click();
  await page.keyboard.type('.');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Not on Firefox.');
  await expectAccessible(page);
  await activity.getByRole('button', { name: 'Send' }).click();

  const comment = activity.getByRole('listitem').filter({ hasText: `${ADMIN.name} commented` });
  await expect(comment.getByRole('strong')).toHaveText('Safari');
  await expect(comment.getByText('Not on Firefox.')).toBeVisible();
  await expect(comment.getByText('**')).toHaveCount(0);
  await expect(box).toHaveText('');
  await expectAccessible(page);

  await comment.getByRole('button', { name: `Actions on the comment of ${ADMIN.name}` }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const editor = comment.getByRole('textbox', { name: 'Comment', exact: true });
  await expect(editor.getByRole('strong')).toHaveText('Safari');
  // All of it selected, then typed over.
  await editor.press('ControlOrMeta+a');
  await page.keyboard.type('Seen on every browser.');
  await comment.getByRole('button', { name: 'Save' }).click();
  await expect(editor).toHaveCount(0);
  await expect(comment.getByText('Seen on every browser.')).toBeVisible();
  await expect(comment.getByText('edited', { exact: true })).toBeVisible();

  await comment.getByRole('button', { name: `Actions on the comment of ${ADMIN.name}` }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete this comment?' });
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Delete the comment' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(activity.getByText('Seen on every browser.')).toHaveCount(0);
  await expect(activity.getByText(`${ADMIN.name} created the issue`)).toBeVisible();
});
