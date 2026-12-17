import { useQuery } from '@tanstack/react-query';
import type { Editor } from '@tiptap/react';
import { Avatar, cn, toneClassName } from '@toppo-tracker/ui';
import { useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '../../../../shared/i18n/i18n-provider.tsx';
import type { Mentionable, MentionQuery } from '../../models/mention.model.ts';
import { IssuesQueries } from '../../queries/issues.queries.ts';
import { mentionQueryAt, mentionsIn } from '../../utils/mentions.util.ts';
import type { EditorKeys } from '../markdown/markdown-editor.tsx';

/** The search goes to the server once typing pauses, not on every key. */
const SEARCH_DELAY_MS = 200;

/** The list's width (`w-72`), to keep it inside the text's width. */
const LIST_WIDTH_PX = 288;

/** Between the line of the `@` and the list. */
const LIST_OFFSET_PX = 4;

const sameQuery = (a: MentionQuery | null, b: MentionQuery | null) =>
  a?.start === b?.start && a?.search === b?.search;

/**
 * The mention being typed at the caret, `start` being where its `@` is in the document. None in
 * code, where an `@` is an `@`.
 */
function queryAt(editor: Editor): MentionQuery | null {
  const { selection } = editor.state;
  const { $from } = selection;
  if (!selection.empty || $from.parent.type.spec.code || editor.isActive('code')) {
    return null;
  }
  // A line break counts for one character, as it does in the document: a word may start after it.
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '\n');
  const typed = mentionQueryAt(before, before.length);
  return typed && { start: $from.pos - typed.search.length - 1, search: typed.search };
}

/** Where the list goes: under the `@`, from the corner of the text, inside its width. */
function anchorOf(editor: Editor, start: number): { top: number; left: number } {
  const field = editor.view.dom;
  const corner = field.getBoundingClientRect();
  const at = editor.view.coordsAtPos(start);
  return {
    top: at.bottom - corner.top + LIST_OFFSET_PX,
    left: Math.max(0, Math.min(at.left - corner.left, field.offsetWidth - LIST_WIDTH_PX)),
  };
}

/**
 * The people picked while a comment is written: `named()` answers whom its text still names on
 * sending, by id.
 */
export function useMentions() {
  const [picked, setPicked] = useState<Mentionable[]>([]);
  return {
    pick: (person: Mentionable) => setPicked((before) => [...before, person]),
    /** Whom the text names, as it reads, among the people picked: once each. */
    named: (text: string) => mentionsIn(text, picked),
    /** Forgets the people picked, once the text is sent. */
    reset: () => setPicked([]),
  };
}

/**
 * Lets a comment's text name people: typing `@` and the start of a name offers those the comment
 * may name, just under the `@`, picked with the arrows and Enter, or a tap. Shown beside the
 * editor's text, in the box that starts where the text does.
 */
export function MentionList({
  editor,
  keys,
  issueKey,
  onPick,
}: {
  editor: Editor;
  /** Where the list takes the keys it reads, before the editor does. */
  keys: EditorKeys;
  issueKey: string;
  onPick: (person: Mentionable) => void;
}) {
  const { t } = useI18n();
  const listId = useId();
  const titleId = useId();
  const [query, setQuery] = useState<MentionQuery | null>(null);
  const [anchor, setAnchor] = useState({ top: 0, left: 0 });
  const [search, setSearch] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  // The `@` of the name just picked: what is typed after that name is no search for another.
  const settled = useRef<number | null>(null);
  // What the list last followed, to tell a caret that moved from one that stayed in its mention.
  const followed = useRef<MentionQuery | null>(null);
  const show = (next: MentionQuery | null) => {
    followed.current = next;
    setQuery(next);
    setActive(0);
  };
  const people = useQuery({
    ...IssuesQueries.mentionable(issueKey, search ?? ''),
    enabled: search !== null,
  });
  const options = query && search !== null ? (people.data ?? []) : [];
  const open = options.length > 0;

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query ? query.search.trim() : null), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const follow = () => {
      const typed = queryAt(editor);
      const next = typed?.start === settled.current ? null : typed;
      if (!typed) {
        settled.current = null;
      }
      if (next) {
        const under = anchorOf(editor, next.start);
        setAnchor((before) =>
          before.top === under.top && before.left === under.left ? before : under,
        );
      }
      if (!sameQuery(followed.current, next)) {
        followed.current = next;
        setQuery(next);
        setActive(0);
      }
    };
    const close = () => {
      followed.current = null;
      setQuery(null);
    };
    editor.on('transaction', follow);
    editor.on('blur', close);
    return () => {
      editor.off('transaction', follow);
      editor.off('blur', close);
    };
  }, [editor]);

  const pick = (person: Mentionable) => {
    if (!query) {
      return;
    }
    const { $from } = editor.state.selection;
    // A space already after the caret is the one the name ends with.
    const spaced = $from.parent.textBetween($from.parentOffset, $from.parent.content.size, '', '');
    settled.current = query.start;
    editor
      .chain()
      .focus()
      .insertContentAt(
        { from: query.start, to: $from.pos + (spaced.startsWith(' ') ? 1 : 0) },
        // As text, whatever the name holds: never read as HTML.
        { type: 'text', text: `@${person.name} ` },
      )
      .run();
    show(null);
    onPick(person);
  };

  // Taken before the editor reads them: Enter picks, it does not start a new line.
  useEffect(() => {
    if (!open) {
      return;
    }
    keys.current = (event) => {
      const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
      const move = moves[event.key];
      if (move !== undefined) {
        setActive((active + move + options.length) % options.length);
        return true;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        const person = options[active];
        if (person) {
          pick(person);
        }
        return person !== undefined;
      }
      if (event.key === 'Escape') {
        show(null);
        return true;
      }
      return false;
    };
    return () => {
      keys.current = null;
    };
  });

  // Told by the text box itself, which keeps the focus: it is where the list is read from.
  useEffect(() => {
    const field = editor.view.dom;
    field.setAttribute('aria-autocomplete', 'list');
    return () => field.removeAttribute('aria-autocomplete');
  }, [editor]);
  useEffect(() => {
    if (!open) {
      return;
    }
    const field = editor.view.dom;
    field.setAttribute('aria-controls', listId);
    field.setAttribute('aria-activedescendant', `${listId}-${active}`);
    return () => {
      field.removeAttribute('aria-controls');
      field.removeAttribute('aria-activedescendant');
    };
  }, [editor, open, active, listId]);

  if (!open) {
    return null;
  }
  return (
    <div
      // Where the `@` is, which only the text as it is laid out tells.
      style={anchor}
      className="absolute z-10 w-72 max-w-full overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
    >
      <p id={titleId} className="px-3 pt-3 pb-1.5 text-sm font-semibold text-muted-foreground">
        {t('issues.comments.mentionTitle')}
      </p>
      <div
        id={listId}
        role="listbox"
        aria-labelledby={titleId}
        className="max-h-72 overflow-y-auto px-1.5 pb-1.5"
      >
        {options.map((person, index) => (
          <div
            key={person.id}
            id={`${listId}-${index}`}
            role="option"
            tabIndex={-1}
            aria-selected={index === active}
            onMouseMove={() => setActive(index)}
            // The text keeps the focus, so that typing goes on.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => pick(person)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                pick(person);
              }
            }}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5',
              index === active && 'bg-primary-subtle',
            )}
          >
            <Avatar name={person.name} className={cn('size-9', toneClassName(person.role.color))} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-foreground">
                {person.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {person.role.name}
              </span>
            </span>
          </div>
        ))}
      </div>
      {/* The keys, for those who type: on a touch screen, a tap picks. */}
      <p
        aria-hidden="true"
        className="border-t border-border px-3 py-2 text-xs text-muted-foreground pointer-coarse:hidden"
      >
        {t('issues.comments.mentionKeys')}
      </p>
    </div>
  );
}
