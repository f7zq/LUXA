import { PlusBadge } from './PlusBadge';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import { VirtualList } from './Virtual';
import { useStore } from '../store';
import { CAPS } from '../lib/caps';
import { handleOf, members } from '../content/members';
import { applyMention, mentionQuery, splitMentions, stripHandle } from '../lib/mentions';
import { ObjectMenu, type MenuItem } from './ObjectMenu';
import { Toast } from './Toast';
import { copyText } from '../lib/copy';
import { num } from '../lib/numbers';
import { LatinText } from './Latin';

/* The field every comment box uses. A mention is a token, not text: a handle written at the start of the value is
   lifted out of the input and drawn as a gold chip carrying the member's name, so a reply reads as being to that
   person instead of showing a raw UR_ code. Backspace at the start of the text removes the chip as one unit, and
   what the caller stores does not change: the handles still lead the plain text exactly as before. Typing @ still
   opens the member list, and a mention picked in the middle of a sentence stays inline as text. */

type Row = { handle: string; name: string; initials: string };

const LEADING = /^((?:UR_[A-Za-z0-9_]+[ \t]+)*)([\s\S]*)$/;

/** The value cut into the handles it starts with and the text that follows them. */
function splitValue(value: string): { chips: string[]; body: string } {
  const m = value.match(LEADING);
  if (!m) return { chips: [], body: value };
  const head = m[1].trim();
  return { chips: head ? head.split(/\s+/) : [], body: m[2] };
}

function joinValue(chips: string[], body: string): string {
  return chips.length ? `${chips.join(' ')} ${body}` : body;
}

export function MentionField({
  value,
  onChange,
  onSubmit,
  placeholder,
  ariaLabel,
  multiline = false,
  rows = 2,
  autoFocus = false,
  className = '',
  fieldClassName = '',
  extra = {},
  onBlur,
}: {
  value: string;
  onChange: (next: string) => void;
  onSubmit?: () => void;
  placeholder: string;
  ariaLabel?: string;
  multiline?: boolean;
  rows?: number;
  autoFocus?: boolean;
  className?: string;
  fieldClassName?: string;
  /** Attributes the caller needs on the field itself, such as a test hook or a form name. */
  extra?: Record<string, string>;
  onBlur?: () => void;
}) {
  const { t } = useI18n();
  const self = useStore().s.profile.username;
  const ref = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const pending = useRef<number | null>(null);
  const { chips, body } = splitValue(value);
  const [caret, setCaret] = useState(body.length);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(0);

  /* A chip shows the person, so the handle is looked up in the member directory and the name comes from the
     dictionary. A handle that is not a member keeps its own text, so nothing is ever guessed. */
  const nameOf = (handle: string) => {
    const m = members.find((x) => x.handle.toLowerCase() === handle.toLowerCase());
    return m && t.members[m.key].name.trim() ? t.members[m.key].name : handle;
  };

  const q = mentionQuery(body, caret);
  const rowsShown = useMemo<Row[]>(() => {
    if (!q) return [];
    const needle = q.query.trim().toLowerCase();
    return members
      .map((m) => ({ handle: m.handle, name: t.members[m.key].name, initials: t.members[m.key].initials }))
      .filter((m) => m.name.trim() !== '')
      .filter((m) => m.handle.toLowerCase() !== self.toLowerCase())
      .filter((m) => needle === '' || m.handle.toLowerCase().includes(needle) || m.name.toLowerCase().includes(needle))
      .slice(0, 6);
  }, [q, self, t]);

  const open = q !== null && !dismissed && rowsShown.length > 0;
  /* Nothing to offer is said out loud: a reader who typed @ and saw no list would take it for a fault. */
  const noMembers = q !== null && !dismissed && rowsShown.length === 0;

  useEffect(() => setActive(0), [q?.query]);
  useEffect(() => {
    if (pending.current === null) return;
    const at = pending.current;
    pending.current = null;
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(at, at);
    setCaret(at);
  }, [value]);

  const track = (el: HTMLInputElement | HTMLTextAreaElement) => {
    setCaret(el.selectionStart ?? el.value.length);
    setDismissed(false);
  };

  const pick = (handle: string) => {
    const next = applyMention(body, caret, handle);
    const combined = joinValue(chips, next.text);
    const parsed = splitValue(combined);
    onChange(combined);
    /* A handle that became a chip is no longer part of the text, so the caret moves back by its length. */
    pending.current = Math.max(0, next.caret - (combined.length - parsed.body.length));
    setDismissed(true);
  };

  const removeChip = (index: number) => {
    onChange(joinValue(chips.filter((_, i) => i !== index), body));
    pending.current = 0;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (open) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive((i) => (i + 1) % rowsShown.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((i) => (i - 1 + rowsShown.length) % rowsShown.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        pick(rowsShown[active].handle);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDismissed(true);
        return;
      }
    }
    /* Backspace at the very start of the text takes the chip before it away in one step. */
    if (e.key === 'Backspace' && chips.length > 0) {
      const el = e.currentTarget;
      if (el.selectionStart === 0 && el.selectionEnd === 0) {
        e.preventDefault();
        removeChip(chips.length - 1);
        return;
      }
    }
    if (e.key === 'Enter' && !multiline) {
      e.preventDefault();
      onSubmit?.();
    }
  };

  const shared = {
    ref: ref as never,
    value: body,
    placeholder,
    'aria-label': ariaLabel ?? placeholder,
    autoFocus,
    dir: 'auto' as const,
    onKeyDown,
    onBlur,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange(joinValue(chips, e.target.value));
      track(e.target);
    },
    onSelect: (e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => track(e.currentTarget),
    onClick: (e: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>) => track(e.currentTarget),
    ...extra,
  };

  const textClass = 'min-w-0 flex-1 resize-none bg-transparent p-0 text-ink outline-none placeholder:text-ink3/70';

  return (
    <div className={'relative ' + className}>
      {/* The chips live in the field's own box, so they sit at the start of it: right in Arabic, left in English. */}
      <div
        className={'flex flex-wrap items-center gap-1.5 ' + fieldClassName}
        onClick={() => ref.current?.focus()}
      >
        {chips.map((handle, i) => (
          <span
            key={`${handle}-${i}`}
            className="inline-flex max-w-full flex-none items-center gap-1 rounded-[6px] bg-gold/15 px-1.5 py-0.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
          >
            <span className="truncate">{nameOf(handle)}</span>
            <button
              type="button"
              aria-label={t.mentions.remove}
              onClick={(e) => {
                e.stopPropagation();
                removeChip(i);
              }}
              className="flex-none text-[calc(12px*var(--ui-scale,1))] leading-none text-goldBright/80"
            >
              ×
            </button>
          </span>
        ))}
        {multiline ? (
          <textarea {...shared} maxLength={CAPS.comment} rows={rows} className={textClass} />
        ) : (
          <input type="text" {...shared} maxLength={CAPS.comment} className={textClass} />
        )}
      </div>

      {open ? (
        <ul
          role="listbox"
          aria-label={t.mentions.listLabel}
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-[10px] border border-line bg-surface p-1 shadow-xl"
        >
          {rowsShown.map((m, i) => (
            <li key={m.handle} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(m.handle)}
                onMouseEnter={() => setActive(i)}
                className={
                  'flex w-full items-center gap-2 rounded-[8px] px-2 py-1.5 text-start ' +
                  (i === active ? 'bg-surface3' : '')
                }
              >
                <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-surface3 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldBright">
                  {m.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink">{m.name}</span>
                  <bdi dir="ltr" className="block truncate font-en text-[calc(10px*var(--ui-scale,1))] text-ink3">
                    {stripHandle(m.handle)}
                  </bdi>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {noMembers ? (
        <p
          role="status"
          className="absolute inset-x-0 top-full z-50 mt-1 rounded-[10px] border border-line bg-surface px-2 py-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink3"
        >
          {t.mentions.empty}
        </p>
      ) : null}
    </div>
  );
}

/** A posted body with its mentions turned back into links. Everything else is the stored text, unchanged. */
export function MentionText({ text, className = '' }: { text: string; className?: string }) {
  const nav = useNavigate();
  const parts = useMemo(() => splitMentions(text), [text]);
  return (
    <p className={'m-0 whitespace-pre-wrap break-words ' + className} dir="auto">
      {parts.map((part, i) =>
        part.mention ? (
          <button
            key={i}
            type="button"
            onClick={() => nav(`/u/${part.text}`)}
            className="inline rounded-[6px] bg-gold/15 px-1 font-semibold text-goldBright [unicode-bidi:isolate] hover:bg-gold/25"
          >
            <bdi dir="ltr">{part.text}</bdi>
          </button>
        ) : (
          <span key={i}>
            <LatinText text={part.text} />
          </span>
        ),
      )}
    </p>
  );
}

/* --------------------------------------------------------------------------------------------------------- */
/* Comments and replies                                                                                      */

export type ThreadRow = {
  id: string;
  name: string;
  initials: string;
  handle: string;
  text: string;
  /** The comment this row answers, so a reply sits under the comment it was written on. */
  replyTo?: string;
  replyToName?: string;
};

/** A member's sample comments under a post, resolved to the member's name, initials and handle. */
export function sampleRows(t: { members: Record<string, { name: string; initials: string }>; sampleComments: unknown }, key: string): ThreadRow[] {
  const list = ((t.sampleComments as Record<string, { member: string; text: string }[] | undefined>)[key] ?? []);
  return list.map((c, i) => {
    const info = t.members[c.member];
    return {
      id: `${key}-${i}`,
      name: info?.name ?? c.member,
      initials: info?.initials ?? '',
      handle: handleOf(c.member),
      text: c.text,
    };
  });
}

/** The comment list under a post. Replying to a comment starts the reply with that author's handle, which is how
    the person being answered is named; your own comments have no reply action. */
export function CommentThread({
  rows,
  selfHandle,
  onReply,
  replyLabel,
  replyToLabel,
  showRepliesLabel = '',
  hideRepliesLabel = '',
  pinnedId = '',
  onPin,
  pinLabel = '',
  unpinLabel = '',
  pinnedLabel = '',
  className = '',
}: {
  rows: ThreadRow[];
  selfHandle: string;
  onReply?: (handle: string, row: ThreadRow) => void;
  replyLabel: string;
  replyToLabel: string;
  /** The line under a comment that opens its answers: `{n}` is replaced with how many there are. */
  showRepliesLabel?: string;
  hideRepliesLabel?: string;
  /** The comment pinned under this post, if any. It is drawn first. */
  pinnedId?: string;
  /** Supplied only by the author of the post: the author pins any comment on it, nobody else sees the action. */
  onPin?: (commentId: string) => void;
  pinLabel?: string;
  unpinLabel?: string;
  pinnedLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  /* The «···» menu on a comment: the same actions a post carries, and edit and delete only on the reader's own. */
  const { t, lang } = useI18n();
  const d = t.objectActions;
  const { s, toggleSave, toggleHide, toggleMute, toggleBlock, report, editComment, deleteComment } = useStore();
  const [toast, setToast] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editDraft, setEditDraft] = useState('');
  /* The pinned comment leads the list; everything else keeps the order it came in. A comment the reader hid
     leaves the list on this device, and its menu brings it back. */
  const live = rows.filter((r) => s.hidden['c:' + r.id] !== true);
  const ordered = pinnedId ? [...live].sort((a, b) => (a.id === pinnedId ? -1 : b.id === pinnedId ? 1 : 0)) : live;
  /* A reply hangs under the comment it answers, behind a thin gold rule, instead of sitting in the list as if it
     were another top-level comment. A reply whose parent is gone falls back to the list. */
  const byId = new Map(ordered.map((r) => [r.id, r]));
  const children = new Map<string, ThreadRow[]>();
  for (const row of ordered) {
    const parent = row.replyTo && row.replyTo !== row.id ? byId.get(row.replyTo) : undefined;
    if (!parent) continue;
    const list = children.get(parent.id) ?? [];
    list.push(row);
    children.set(parent.id, list);
  }
  const roots = ordered.filter((row) => !(row.replyTo && row.replyTo !== row.id && byId.has(row.replyTo)));
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);
  /* Nothing to draw: said here, after every hook, so the hook order never depends on whether a post has comments.
     Above the hooks this line made React call a different number of hooks the moment the last comment went. */
  if (rows.length === 0) return null;

  const say = (line: string) => setToast(line);

  const menuFor = (row: ThreadRow, isSelf: boolean): MenuItem[] => {
    const key = 'c:' + row.id;
    const saved = s.saved[key] === true;
    const hidden = s.hidden[key] === true;
    const muted = row.handle !== '' && s.muted.includes(row.handle);
    const blocked = row.handle !== '' && s.blocked.includes(row.handle);
    return [
      ...(isSelf
        ? [
            {
              key: 'edit',
              label: d.edit,
              run: () => {
                setEditingId(row.id);
                setEditDraft(row.text);
              },
            },
            { key: 'delete', label: d.delete, run: () => deleteComment(row.id) },
          ]
        : []),
      { key: 'save', label: saved ? d.unsave : d.save, run: () => toggleSave(key) },
      {
        key: 'copy',
        label: d.copy,
        run: () => {
          void copyText(location.href).then((ok) => say(ok ? d.copied : t.failure.copyText));
        },
      },
      {
        key: 'hide',
        label: hidden ? d.unhide : d.hide,
        run: () => {
          toggleHide(key);
          say(hidden ? d.shown : d.hidden);
        },
      },
      { key: 'report', label: d.report, run: () => {
        report('comment', row.id, row.name);
        say(d.reported);
      } },
      ...(row.handle !== '' && !isSelf
        ? [
            {
              key: 'mute',
              label: muted ? d.unmute : d.mute,
              run: () => {
                toggleMute(row.handle);
                say(muted ? d.unmuted : d.muted);
              },
            },
            {
              key: 'block',
              label: blocked ? d.unblock : d.block,
              run: () => {
                toggleBlock(row.handle);
                say(blocked ? d.unblocked : d.blocked);
              },
            },
          ]
        : []),
    ];
  };

  const draw = (row: ThreadRow, nested: boolean) => {
    const isSelf = row.handle !== '' && row.handle.toLowerCase() === selfHandle.toLowerCase();
    const canReply = row.handle !== '' && !isSelf && !!onReply;
    const canPin = Boolean(onPin) && row.handle !== '';
    const isPinned = row.id === pinnedId;
    return (
      <li
        key={row.id}
        className={
          'rounded-[8px] border px-2.5 py-1.5 ' +
          (nested ? 'border-line bg-surface3 ' : 'bg-surface2 ' + (isPinned ? 'border-gold/45' : 'border-line'))
        }
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5">
            {/* a comment author opens that member's own profile page, like their name anywhere else */}
            {(() => {
              const face = (
                <>
                  {row.initials ? (
                    <span className="grid h-5 w-5 flex-none place-items-center rounded-full border border-line bg-surface3 text-[calc(9px*var(--ui-scale,1))] font-bold text-ink2">
                      {row.initials}
                    </span>
                  ) : null}
                  <b className="truncate text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2">{row.name}</b>
                  <PlusBadge name={row.name} />
                </>
              );
              return row.handle ? (
                <Link to={'/u/' + row.handle} className="flex min-w-0 items-center gap-1.5">
                  {face}
                </Link>
              ) : (
                <span className="flex min-w-0 items-center gap-1.5">{face}</span>
              );
            })()}
            {isPinned ? (
              <span className="flex-none rounded-full border border-gold/45 bg-gold/10 px-1.5 py-px text-[calc(8.5px*var(--ui-scale,1))] font-semibold text-goldBright">
                {pinnedLabel}
              </span>
            ) : null}
          </span>
          {canPin ? (
            <button
              type="button"
              aria-pressed={isPinned}
              onClick={() => onPin?.(row.id)}
              className="flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink2"
            >
              {isPinned ? unpinLabel : pinLabel}
            </button>
          ) : null}
          {canReply ? (
            <button
              type="button"
              aria-label={replyToLabel.replace('{name}', row.name)}
              onClick={() => onReply?.(row.handle, row)}
              className="flex-none rounded-full border border-line px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-goldBright"
            >
              {replyLabel}
            </button>
          ) : null}
          <ObjectMenu label={d.menu} items={menuFor(row, isSelf)} triggerClassName="text-[calc(13px*var(--ui-scale,1))]" />
        </div>
        {nested && row.replyToName ? (
          <span className="mt-0.5 block text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">{replyToLabel.replace('{name}', row.replyToName)}</span>
        ) : null}
        {editingId === row.id ? (
          <div className="mt-1 flex items-center gap-1.5">
            <input
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              aria-label={d.edit}
              className="h-8 min-w-0 flex-1 rounded-md border border-line bg-surface2 px-2 text-[calc(11px*var(--ui-scale,1))] text-ink outline-none"
            />
            <button
              type="button"
              onClick={() => {
                editComment(row.id, editDraft.trim());
                setEditingId('');
              }}
              className="flex-none rounded-full bg-goldgrad px-2.5 py-1 text-[calc(9.5px*var(--ui-scale,1))] font-bold text-goldInk"
            >
              {d.saveEdit}
            </button>
            <button type="button" onClick={() => setEditingId('')} className="flex-none text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
              {d.cancel}
            </button>
          </div>
        ) : (
          <MentionText text={row.text} className="mt-0.5 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2" />
        )}
      </li>
    );
  };

  return (
    <>
    {roots.length > 60 ? (
      /* A thread with thousands of comments draws the window on screen instead of the whole list: the same rows,
         the same markup, but the page does not have to lay out what nobody is looking at. */
      <VirtualList
        tag="ul"
        rowTag="li"
        className={'m-0 flex list-none flex-col gap-1.5 ' + className}
        count={roots.length}
        estimate={92}
        gap={6}
        rowKey={(i) => roots[i].id}
        label={String(roots.length)}
        row={(i) => {
          const row = roots[i];
          const answers = children.get(row.id) ?? [];
          return (
            <Fragment key={row.id}>
              {draw(row, false)}
              {answers.length > 0 ? (
                <>
                  <button
                    type="button"
                    aria-expanded={open[row.id] === true}
                    onClick={() => setOpen((o) => ({ ...o, [row.id]: !o[row.id] }))}
                    className="mt-1 flex items-center gap-1.5 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright"
                  >
                    <span aria-hidden="true" className="h-px w-4 bg-gold/50" />
                    {open[row.id] ? hideRepliesLabel : showRepliesLabel.replace('{n}', num(answers.length, lang))}
                  </button>
                  {open[row.id] ? (
                    <ul className="m-0 ms-6 mt-1.5 flex list-none flex-col gap-1.5 border-s-2 border-s-gold/60 ps-2.5">
                      {answers.map((child) => draw(child, true))}
                    </ul>
                  ) : null}
                </>
              ) : null}
            </Fragment>
          );
        }}
      />
    ) : (
    <ul className={'m-0 flex list-none flex-col gap-1.5 ' + className}>
      {roots.map((row) => {
        const answers = children.get(row.id) ?? [];
        return (
          <Fragment key={row.id}>
            {draw(row, false)}
            {answers.length > 0 ? (
              /* the answers stay folded behind one small gold line: the list stays readable, and opening the line
                 shows them behind a gold rail, indented 24px, on a darker card */
              <>
                <button
                  type="button"
                  aria-expanded={open[row.id] === true}
                  onClick={() => setOpen((o) => ({ ...o, [row.id]: !o[row.id] }))}
                  className="mt-1 flex items-center gap-1.5 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright"
                >
                  <span aria-hidden="true" className="h-px w-4 bg-gold/50" />
                  {open[row.id]
                    ? hideRepliesLabel
                    : showRepliesLabel.replace('{n}', num(answers.length, lang))}
                </button>
                {open[row.id] ? (
                  <ul className="m-0 ms-6 mt-1.5 flex list-none flex-col gap-1.5 border-s-2 border-s-gold/60 ps-2.5">
                    {answers.map((child) => draw(child, true))}
                  </ul>
                ) : null}
              </>
            ) : null}
          </Fragment>
        );
      })}
    </ul>
    )}
    {toast ? <Toast text={toast} /> : null}
    </>
  );
}
