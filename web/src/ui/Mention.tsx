import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { handleOf, members } from '../content/members';
import { applyMention, mentionQuery, splitMentions } from '../lib/mentions';

/* The field every comment box uses. Typing @ opens the member list, the list narrows as the reader types, and
   picking a row writes that member's handle into the text. The handle is the mention: it is what gets stored and
   what the renderer turns back into a link, so nothing about the comment changes shape after it is posted. */

type Row = { handle: string; name: string; initials: string };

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
  const [caret, setCaret] = useState(value.length);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(0);

  const q = mentionQuery(value, caret);
  const rowsShown = useMemo<Row[]>(() => {
    if (!q) return [];
    const needle = q.query.trim().toLowerCase();
    return members
      .map((m) => ({ handle: m.handle, name: t.members[m.key].name, initials: t.members[m.key].initials }))
      .filter((m) => m.handle.toLowerCase() !== self.toLowerCase())
      .filter((m) => needle === '' || m.handle.toLowerCase().includes(needle) || m.name.toLowerCase().includes(needle))
      .slice(0, 6);
  }, [q, self, t]);

  const open = q !== null && !dismissed && rowsShown.length > 0;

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
    const next = applyMention(value, caret, handle);
    onChange(next.text);
    pending.current = next.caret;
    setDismissed(true);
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
    if (e.key === 'Enter' && !multiline) {
      e.preventDefault();
      onSubmit?.();
    }
  };

  const shared = {
    ref: ref as never,
    value,
    placeholder,
    'aria-label': ariaLabel ?? placeholder,
    autoFocus,
    dir: 'auto' as const,
    onKeyDown,
    onBlur,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onChange(e.target.value);
      track(e.target);
    },
    onSelect: (e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => track(e.currentTarget),
    onClick: (e: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>) => track(e.currentTarget),
    ...extra,
  };

  return (
    <div className={'relative ' + className}>
      {multiline ? (
        <textarea {...shared} rows={rows} className={'resize-none ' + fieldClassName} />
      ) : (
        <input type="text" {...shared} className={fieldClassName} />
      )}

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
                <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-surface3 text-[10px] font-bold text-goldBright">
                  {m.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11.5px] font-semibold text-ink">{m.name}</span>
                  <bdi dir="ltr" className="block truncate font-en text-[10px] text-ink3">
                    {m.handle}
                  </bdi>
                </span>
              </button>
            </li>
          ))}
        </ul>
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
          <span key={i}>{part.text}</span>
        ),
      )}
    </p>
  );
}

/* --------------------------------------------------------------------------------------------------------- */
/* Comments and replies                                                                                      */

export type ThreadRow = { id: string; name: string; initials: string; handle: string; text: string };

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
  className = '',
}: {
  rows: ThreadRow[];
  selfHandle: string;
  onReply: (handle: string) => void;
  replyLabel: string;
  replyToLabel: string;
  className?: string;
}) {
  if (rows.length === 0) return null;
  return (
    <ul className={'m-0 flex list-none flex-col gap-1.5 ' + className}>
      {rows.map((row) => {
        const canReply = row.handle !== '' && row.handle.toLowerCase() !== selfHandle.toLowerCase();
        return (
          <li key={row.id} className="rounded-[8px] border border-line bg-surface2 px-2.5 py-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5">
                {row.initials ? (
                  <span className="grid h-5 w-5 flex-none place-items-center rounded-full border border-line bg-surface3 text-[9px] font-bold text-ink2">
                    {row.initials}
                  </span>
                ) : null}
                <b className="truncate text-[10px] font-semibold text-ink2">{row.name}</b>
              </span>
              {canReply ? (
                <button
                  type="button"
                  aria-label={replyToLabel.replace('{name}', row.name)}
                  onClick={() => onReply(row.handle)}
                  className="flex-none rounded-full border border-line px-2 py-0.5 text-[9.5px] font-semibold text-goldBright"
                >
                  {replyLabel}
                </button>
              ) : null}
            </div>
            <MentionText text={row.text} className="mt-0.5 text-[11px] leading-[1.8] text-ink2" />
          </li>
        );
      })}
    </ul>
  );
}
