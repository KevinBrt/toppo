import { COMMENT_BODY_MAX_LENGTH, type IssueActivity } from '@toppo-tracker/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  ADA,
  fakeIssue,
  fakeProject,
  fakeServer,
  GRACE,
  renderApp,
} from '../../../test-helpers.tsx';

beforeEach(async () => {
  await page.viewport(1280, 800);
});

const COMMENT_ID = '01a1569b-9900-7000-8000-000000000950';
const JEAN_ID = '01a1569b-9900-7000-8000-000000000003';

/** WEB-1, its history a comment of Grace's: shown to `user`. */
function server(
  user = ADA,
  { archived = false, body = 'Seen on **Safari**.\nNot on Firefox.' } = {},
) {
  const fake = fakeServer({
    user,
    projects: [
      fakeProject('WEB', 'Website', {
        archived,
        members: [
          { userId: ADA.id, roleId: null },
          { userId: GRACE.id, roleId: null },
          { userId: JEAN_ID, roleId: null },
        ],
      }),
    ],
    issues: [fakeIssue('WEB', 1, 'Broken link')],
  });
  const graces: IssueActivity = {
    id: '01a1569b-9900-7000-8000-000000000850',
    type: 'issue.commented',
    actor: { id: GRACE.id, name: GRACE.name },
    createdAt: '2026-10-22T09:30:00.000Z',
    payload: {
      comment: {
        id: COMMENT_ID,
        body,
        editedAt: null,
        attachments: [],
        mentions: [],
        actions: [],
      },
    },
  };
  fake.state.activities.set('WEB-1', [graces]);
  return fake;
}

const activity = () => page.getByRole('region', { name: 'Activity' });
const commentBox = () => page.getByRole('textbox', { name: 'Add a comment' });
/** What the comment box holds, as it reads. */
const written = () => commentBox().element().textContent;
const menuOf = (name: string) =>
  page.getByRole('button', { name: `Actions on the comment of ${name}` });
const graces = () => activity().getByRole('listitem').filter({ hasText: 'Grace Hopper commented' });

/** Writes `text` over what the editor holds, as someone does: all of it selected, then typed over. */
async function rewrite(editor: { click: () => Promise<void> }, text: string) {
  await editor.click();
  await userEvent.keyboard(`{Control>}a{/Control}${text}`);
}

const mentionList = () => page.getByRole('listbox', { name: 'Mention a user' });

/** How far below the top of the comment box the list of people starts. */
const listOffset = () => {
  const list = mentionList().element().parentElement?.getBoundingClientRect().top ?? 0;
  return list - commentBox().element().getBoundingClientRect().top;
};

describe('naming people in a comment', () => {
  it('offers the people to name after an @, picked with the keyboard and told on sending', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await commentBox().fill('Thanks @gr');
    await expect
      .element(mentionList().getByRole('option', { name: /^Grace Hopper/ }))
      .toBeVisible();
    await expect.element(commentBox()).toHaveAttribute('aria-activedescendant');
    await userEvent.keyboard('{Enter}');

    // Enter picked: it started no new line.
    await expect.poll(written).toBe('Thanks @Grace Hopper ');
    await expect.element(mentionList()).not.toBeInTheDocument();
    await userEvent.keyboard('for the fix.');
    await screen.getByRole('button', { name: 'Send' }).click();

    await expect.poll(written).toBe('');
    // Set apart in the comment shown.
    const sent = activity().getByRole('listitem').first();
    await expect.element(sent.getByText('@Grace Hopper', { exact: true })).toBeVisible();
    expect(fake.requests).toContainEqual({
      method: 'POST',
      path: '/api/v1/issues/WEB-1/comments',
      body: { body: 'Thanks @Grace Hopper for the fix.', mentions: [GRACE.id] },
    });
  });

  it('opens just under the line of the @, each person shown with their role', async () => {
    server();
    await renderApp({ path: '/issues/WEB-1' });

    await commentBox().fill('@');
    const grace = mentionList().getByRole('option', { name: /^Grace Hopper/ });
    await expect.element(grace.getByText('Team', { exact: true })).toBeVisible();
    const onFirstLine = listOffset();
    expect(onFirstLine).toBeLessThan(commentBox().element().getBoundingClientRect().height);

    await commentBox().fill('Hello,');
    await userEvent.keyboard('{Enter}{Enter}@');
    // Two lines lower.
    await expect.poll(listOffset).toBeGreaterThan(onFirstLine + 30);
  });

  it('picks with a tap, and names nobody whose name left the text', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await commentBox().fill('@');
    await mentionList()
      .getByRole('option', { name: /^Grace Hopper/ })
      .click();
    await expect.poll(written).toBe('@Grace Hopper ');
    await commentBox().fill('Never mind.');
    await screen.getByRole('button', { name: 'Send' }).click();

    await expect.poll(written).toBe('');
    expect(fake.requests).toContainEqual({
      method: 'POST',
      path: '/api/v1/issues/WEB-1/comments',
      body: { body: 'Never mind.', mentions: [] },
    });
  });

  it('goes on after a name of one word, told by id whatever Markdown makes of the name', async () => {
    const fake = server();
    const [, grace] = fake.state.users;
    if (grace) {
      fake.state.users.push({ ...grace, id: JEAN_ID, name: 'Jean_Paul' });
    }
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await commentBox().fill('@je');
    await expect.element(mentionList().getByRole('option', { name: /^Jean_Paul/ })).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect.element(mentionList()).not.toBeInTheDocument();
    // What follows the name is the sentence, not a search for someone else.
    await userEvent.keyboard('thanks');
    await expect.poll(written).toBe('@Jean_Paul thanks');
    await expect.element(mentionList()).not.toBeInTheDocument();
    await screen.getByRole('button', { name: 'Send' }).click();

    await expect.poll(written).toBe('');
    expect(fake.requests).toContainEqual({
      method: 'POST',
      path: '/api/v1/issues/WEB-1/comments',
      body: { body: '@Jean\\_Paul thanks', mentions: [JEAN_ID] },
    });
    const sent = activity().getByRole('listitem').first();
    await expect.element(sent.getByText('@Jean_Paul', { exact: true })).toBeVisible();
  });

  it('closes the list with Escape, and offers nothing in an address or in code', async () => {
    server();
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await commentBox().fill('@Gra');
    await expect.element(mentionList()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(mentionList()).not.toBeInTheDocument();

    await commentBox().fill('Write to grace@example.com');
    await expect.element(mentionList()).not.toBeInTheDocument();

    await commentBox().fill('Run ');
    await screen.getByRole('button', { name: 'Code' }).click();
    await userEvent.keyboard('@Gra');
    await expect.poll(written).toBe('Run @Gra');
    await expect.element(mentionList()).not.toBeInTheDocument();
  });

  it('names people in an edited comment too', async () => {
    const fake = server(GRACE);
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await menuOf('Grace Hopper').click();
    await screen.getByRole('menuitem', { name: 'Edit' }).click();
    const editor = screen.getByRole('textbox', { name: 'Comment', exact: true });
    await rewrite(editor, 'Seen on Safari, @ad');
    await mentionList()
      .getByRole('option', { name: /^Ada Lovelace/ })
      .click();
    await screen.getByRole('button', { name: 'Save' }).click();
    // Saved: the words are those of the comment again, no longer of its editor.
    await expect.element(editor).not.toBeInTheDocument();

    await expect.element(activity().getByText('Seen on Safari, @Ada Lovelace')).toBeVisible();
    expect(fake.requests).toContainEqual({
      method: 'PATCH',
      path: `/api/v1/issues/WEB-1/comments/${COMMENT_ID}`,
      body: { body: 'Seen on Safari, @Ada Lovelace', mentions: [ADA.id] },
    });
  });
});

describe('the comments of an issue', () => {
  it('shows each comment as it reads, Markdown, the line breaks typed in it kept', async () => {
    server();
    await renderApp({ path: '/issues/WEB-1' });

    await expect.element(graces().getByRole('strong')).toHaveTextContent('Safari');
    const words = graces().getByRole('paragraph').filter({ hasText: 'Safari' });
    expect(words.element().textContent).toBe('Seen on Safari.\nNot on Firefox.');
    // A comment typed before comments were Markdown: one line under the other, as it was.
    expect(getComputedStyle(words.element()).whiteSpace).toBe('pre-line');
  });

  it('shows what was typed as HTML as text, never as HTML', async () => {
    server(ADA, { body: 'Wrap it in <b>bold</b>, not in <script>alert(1)</script>.' });
    await renderApp({ path: '/issues/WEB-1' });

    await expect
      .element(graces().getByText('Wrap it in <b>bold</b>, not in <script>alert(1)</script>.'))
      .toBeVisible();
    expect(graces().element().querySelector('b, script')).toBeNull();
  });

  it('comments from above the activity, the new comment first, the box then empty', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    const send = screen.getByRole('button', { name: 'Send' });
    await expect.element(send).toBeDisabled();
    await commentBox().fill('Fixed in 1.2.');
    await userEvent.keyboard('{Enter}Deployed tonight.');
    await send.click();

    const first = activity().getByRole('listitem').first();
    await expect.element(first.getByText('Fixed in 1.2.')).toBeVisible();
    await expect.element(first.getByText('Deployed tonight.')).toBeVisible();
    await expect.element(first.getByText('Ada Lovelace', { exact: true })).toBeVisible();
    await expect.poll(written).toBe('');
    await expect.element(send).toBeDisabled();
    expect(fake.requests).toContainEqual({
      method: 'POST',
      path: '/api/v1/issues/WEB-1/comments',
      body: { body: 'Fixed in 1.2.\n\nDeployed tonight.', mentions: [] },
    });
  });

  it('is written as it reads, with the toolbar of a description, and sent as Markdown', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await commentBox().fill('Fixed in ');
    await screen.getByRole('button', { name: 'Bold' }).click();
    await expect
      .element(screen.getByRole('button', { name: 'Bold' }))
      .toHaveAttribute('aria-pressed', 'true');
    await userEvent.keyboard('1.2');
    await expect.element(commentBox().getByRole('strong')).toHaveTextContent('1.2');
    await expect.poll(written).toBe('Fixed in 1.2');
    await screen.getByRole('button', { name: 'Send' }).click();

    const first = activity().getByRole('listitem').first();
    await expect.element(first.getByRole('strong')).toHaveTextContent('1.2');
    expect(fake.requests).toContainEqual({
      method: 'POST',
      path: '/api/v1/issues/WEB-1/comments',
      body: { body: 'Fixed in **1.2**', mentions: [] },
    });
  });

  it('refuses a comment longer than a comment may be, before sending it', async () => {
    const fake = server();
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await commentBox().fill('a'.repeat(COMMENT_BODY_MAX_LENGTH + 1));
    await screen.getByRole('button', { name: 'Send' }).click();

    await expect
      .element(screen.getByText(`Use at most ${COMMENT_BODY_MAX_LENGTH} characters.`))
      .toBeVisible();
    await expect.element(commentBox()).toHaveAttribute('aria-invalid', 'true');
    expect(fake.requests.filter(({ method }) => method === 'POST')).toStrictEqual([]);
  });

  it('addresses the reply to whoever reported the issue', async () => {
    server(GRACE);
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await expect
      .element(commentBox())
      .toHaveAttribute('aria-placeholder', 'Write your reply to Ada…');
    await expect.element(screen.getByText('Write your reply to Ada…')).toBeVisible();
    // Gone with the first word.
    await commentBox().fill('Thanks');
    await expect.element(screen.getByText('Write your reply to Ada…')).not.toBeInTheDocument();
  });

  it('asks for a plain comment on an issue one reported oneself', async () => {
    server(ADA);
    await renderApp({ path: '/issues/WEB-1' });

    await expect.element(commentBox()).toHaveAttribute('aria-placeholder', 'Write a comment…');
  });

  it('is edited in place by its author, as it reads, then marked as edited', async () => {
    const fake = server(GRACE);
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await menuOf('Grace Hopper').click();
    await screen.getByRole('menuitem', { name: 'Edit' }).click();
    const editor = screen.getByRole('textbox', { name: 'Comment', exact: true });
    // Its words as they read: no Markdown mark to write around.
    await expect.element(editor.getByRole('strong')).toHaveTextContent('Safari');
    await rewrite(editor, 'Seen on Firefox too.');
    await screen.getByRole('button', { name: 'Save' }).click();
    // Saved: the words are those of the comment again, no longer of its editor.
    await expect.element(editor).not.toBeInTheDocument();

    await expect.element(activity().getByText('Seen on Firefox too.')).toBeVisible();
    await expect.element(activity().getByText('edited', { exact: true })).toBeVisible();
    expect(fake.requests).toContainEqual({
      method: 'PATCH',
      path: `/api/v1/issues/WEB-1/comments/${COMMENT_ID}`,
      body: { body: 'Seen on Firefox too.', mentions: [] },
    });
  });

  it('is deleted after asking, and leaves the activity', async () => {
    server(GRACE);
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await menuOf('Grace Hopper').click();
    await screen.getByRole('menuitem', { name: 'Delete' }).click();
    const dialog = screen.getByRole('dialog', { name: 'Delete this comment?' });
    await dialog.getByRole('button', { name: 'Delete the comment' }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(activity().getByText(/Safari/)).not.toBeInTheDocument();
  });

  it('lets a moderator delete the comment of someone else, never change its words', async () => {
    server(ADA);
    const { screen } = await renderApp({ path: '/issues/WEB-1' });

    await menuOf('Grace Hopper').click();

    await expect.element(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
    await expect.element(screen.getByRole('menuitem', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('offers nothing to do in an archived project', async () => {
    server(GRACE, { archived: true });
    await renderApp({ path: '/issues/WEB-1' });

    await expect.element(activity().getByText(/Safari/)).toBeVisible();
    await expect.element(commentBox()).not.toBeInTheDocument();
    await expect.element(menuOf('Grace Hopper')).not.toBeInTheDocument();
  });
});
