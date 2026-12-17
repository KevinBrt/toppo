import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ATTACHMENTS_MAX,
  COMMENT_BODY_MAX_LENGTH,
  commentBodySchema,
  type UserRef,
} from '@toppo-tracker/shared';
import { Alert, Button, cn } from '@toppo-tracker/ui';
import { SendIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { requestErrorMessage } from '../../../../shared/forms/form-errors.util.ts';
import { useI18n } from '../../../../shared/i18n/i18n-provider.tsx';
import { Attachments, type FailedUpload } from '../../api/attachments.api.ts';
import { Comments } from '../../api/comments.api.ts';
import { COMMENT_ERRORS } from '../../constants/comments.constants.ts';
import type { FileDraft, RefusedFile } from '../../models/attachment-draft.model.ts';
import { IssuesQueries } from '../../queries/issues.queries.ts';
import { chooseFiles } from '../../utils/attachment-files.util.ts';
import { AttachButton, useFileDrop } from '../attachments/attach-button.tsx';
import { DraftFiles, FailedUploads, RefusedFiles } from '../attachments/draft-files.tsx';
import { MarkdownEditor } from '../markdown/markdown-editor.tsx';
import { MentionList, useMentions } from './mention-list.tsx';

/** A comment not begun: its words as Markdown, and as they read. */
const EMPTY = { markdown: '', text: '' };

/**
 * The way to comment, above the history: a few lines in a card, written as they will read
 * (Markdown, as a description is), addressed to whoever reported the issue, naming people with
 * `@`, files joined to it by the paperclip or dropped on the card, and one button to send it
 * all. Reports the comment once sent, and empties itself.
 */
export function CommentForm({
  issueKey,
  replyTo,
  onCommented,
}: {
  issueKey: string;
  /** Whom the comment answers: the reporter, unless it is the reader. */
  replyTo: UserRef | null;
  onCommented: () => Promise<void>;
}) {
  const { t } = useI18n();
  const fieldId = useId();
  const [draft, setDraft] = useState(EMPTY);
  // How many comments were sent: the editor keeps its own text, a new one starts empty.
  const [sent, setSent] = useState(0);
  const [tooLong, setTooLong] = useState(false);
  const [drafts, setDrafts] = useState<FileDraft[]>([]);
  const [refused, setRefused] = useState<RefusedFile[]>([]);
  const [failed, setFailed] = useState<FailedUpload[]>([]);
  const limits = useQuery(IssuesQueries.attachmentLimits);
  const mentions = useMentions();
  const add = useMutation({
    mutationFn: async (comment: { body: string; named: string[]; files: readonly FileDraft[] }) => {
      const commentId = await Comments.add(issueKey, comment.body, comment.named);
      return await Attachments.addAll(issueKey, comment.files, { commentId });
    },
    onSuccess: async (failures) => {
      setDraft(EMPTY);
      setSent(sent + 1);
      mentions.reset();
      setDrafts([]);
      setFailed(failures);
      await onCommented();
    },
  });
  const choose = (picked: File[]) => {
    if (!limits.data || add.isPending) {
      return;
    }
    const chosen = chooseFiles(picked, {
      maxFileSize: limits.data.maxFileSize,
      room: ATTACHMENTS_MAX - drafts.length,
    });
    setRefused(chosen.refused);
    setFailed([]);
    setDrafts([...drafts, ...chosen.drafts]);
  };
  const drop = useFileDrop(choose, limits.data !== undefined && !add.isPending);
  const firstName = replyTo?.name?.split(' ')[0];

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const checked = commentBodySchema.safeParse(draft.markdown);
        setTooLong(draft.markdown.length > COMMENT_BODY_MAX_LENGTH);
        if (checked.success) {
          add.mutate({ body: checked.data, named: mentions.named(draft.text), files: drafts });
        }
      }}
      className="flex flex-col gap-3"
    >
      {add.isError ? (
        <Alert tone="danger">{requestErrorMessage(add.error, t, COMMENT_ERRORS)}</Alert>
      ) : null}
      {tooLong ? (
        <Alert tone="danger">{t('validation.tooLong', { max: COMMENT_BODY_MAX_LENGTH })}</Alert>
      ) : null}
      <FailedUploads title={t('issues.attachments.commentedWithout')} failed={failed} />
      <RefusedFiles refused={refused} maxFileSize={limits.data?.maxFileSize ?? 0} />
      <div
        {...drop.handlers}
        className={cn(
          'rounded-xl border border-border bg-surface shadow-xs transition-colors has-[[role=textbox]:focus]:border-primary has-[[role=textbox]:focus]:outline-2 has-[[role=textbox]:focus]:outline-ring/30',
          drop.over && 'border-primary bg-primary-subtle',
        )}
      >
        <MarkdownEditor
          key={sent}
          look="reply"
          label={t('issues.comments.add')}
          control={{ id: fieldId, 'aria-invalid': tooLong }}
          value=""
          onChange={(markdown, text) => setDraft({ markdown, text })}
          placeholder={
            firstName
              ? t('issues.comments.replyTo', { name: firstName })
              : t('issues.comments.placeholder')
          }
          beside={(editor, keys) => (
            <MentionList editor={editor} keys={keys} issueKey={issueKey} onPick={mentions.pick} />
          )}
        />
        {drafts.length > 0 ? (
          <div className="px-3 pb-3">
            <DraftFiles
              drafts={drafts}
              sending={add.isPending}
              onRemove={(id) => setDrafts(drafts.filter((draft) => draft.id !== id))}
            />
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-2 px-3 pb-3">
          <AttachButton
            label={t('issues.attachments.attach')}
            iconOnly
            disabled={!limits.data || add.isPending || drafts.length >= ATTACHMENTS_MAX}
            onFiles={choose}
          />
          <Button type="submit" disabled={draft.markdown.trim() === '' || add.isPending}>
            <SendIcon aria-hidden="true" />
            {add.isPending ? t('issues.comments.sending') : t('issues.comments.send')}
          </Button>
        </div>
      </div>
    </form>
  );
}
