import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import type { IconName } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { Emoji } from '../ui/Emoji';
import { useI18n } from '../i18n';

/* 03 · الرسائل (390) and 16 · الرسائل (1440), 13 · المحادثة (390), 28 · المحادثة · رد (1440),
   29 · المحادثة · منتقي الإيموجي (1440).
   The shapes, the order and the colours come from the approved mockups. The behaviour the user's own group chat
   showed is here too: a quoted reply inside the bubble, a badge for the moderator, a reply counter, messages from
   the same sender grouped, and a typing line under the thread. No server and no real people: the rows and the
   messages are the short samples in the dictionary. */

type Mode = 'base' | 'reply' | 'emoji';
const EMOJI = ['❤', '😂', '😮', '😢', '👍', '👌', '😍', '😀', '😊', '😉', '😎', '⭐'];

/* The header menu changes things the list shows as well, so these three flags live outside the screen: muting and
   blocking put a badge in the header, deleting takes the conversation out of the list. Nothing is saved anywhere. */
const threadState = { muted: false, blocked: false, deleted: false, toast: '' };

function Conversations() {
  const { t } = useI18n();
  const m = t.messages;
  const [toast, setToast] = useState(threadState.toast);

  useEffect(() => {
    if (!toast) return;
    threadState.toast = '';
    const id = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);

  return (
    <section className="card flex flex-col gap-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="m-0 text-title font-bold">{m.title}</h1>
        </div>
        <button
          type="button"
          aria-label={m.newMessage}
          className="grid h-9 w-9 place-items-center rounded-full border border-gold/40 bg-surface2 text-goldBright"
        >
          <Icon name="plus" size={16} />
        </button>
      </div>

      <div className="relative">
        <input
          aria-label={m.search}
          placeholder={m.search}
          className="h-11 w-full rounded-full border border-line bg-surface3 px-4 pe-10 text-sm2 text-ink placeholder:text-ink3"
        />
        <span className="absolute inset-y-0 end-3.5 my-auto grid h-5 w-5 place-items-center text-ink3">
          <Icon name="search" size={16} />
        </span>
      </div>

      <div className="flex items-center gap-1 rounded-[10px] border border-line bg-surface2 p-1">
        {[m.tabs.all, m.tabs.unread, m.tabs.groups].map((label, i) => (
          <button
            key={label}
            type="button"
            className={
              'h-9 flex-1 rounded-[8px] text-sm2 font-semibold ' +
              (i === 0 ? 'bg-goldgrad text-goldInk shadow-goldBtn' : 'text-ink2')
            }
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {m.conversations
          .filter((c) => !(c.active && threadState.deleted))
          .map((c) => (
          <li key={c.name}>
            <Link
              to="/messages/thread"
              className={
                'flex items-center gap-3 rounded-[10px] px-2 py-2.5 ' + (c.active ? 'bg-surface2' : '')
              }
            >
              <span className="relative grid h-11 w-11 flex-none place-items-center rounded-full border border-gold/45 bg-surface3 text-sm2 font-bold text-goldBright">
                {c.initials}
                {c.online ? (
                  <span className="absolute -bottom-0.5 -start-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ok" />
                ) : null}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="truncate text-sm2 font-bold text-ink">{c.name}</b>
                  <span className="flex-none text-[11px] text-ink3">{c.time}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-meta text-ink3">{c.preview}</span>
                  {c.unread > 0 ? (
                    <span className="grid h-5 min-w-5 flex-none place-items-center rounded-full bg-gold px-1 text-[11px] font-bold text-goldInk">
                      {c.unread}
                    </span>
                  ) : null}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="m-0 text-center text-[11px] text-ink3">{m.note}</p>
      {toast ? <Toast text={toast} /> : null}
    </section>
  );
}

export function Messages() {
  return (
    <Shell path="/messages" wide>
      <Conversations />
    </Shell>
  );
}

export function Thread({ mode = 'base' }: { mode?: Mode }) {
  const { t } = useI18n();
  const th = t.messages.thread;
  const [list, setList] = useState(th.messages);
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState<number | null>(mode === 'reply' ? th.messages.findIndex((m) => m.replies > 0) : null);
  const [picker, setPicker] = useState(mode === 'emoji');
  const [liked, setLiked] = useState<number[]>([]);
  const [menu, setMenu] = useState(false);
  const [muted, setMuted] = useState(threadState.muted);
  const [blocked, setBlocked] = useState(threadState.blocked);
  const [toast, setToast] = useState('');
  const [toastIcon, setToastIcon] = useState<IconName>('check');
  const nav = useNavigate();

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);

  const menuItems = [
    { label: th.menuProfile, icon: 'user' as const, run: () => nav('/profile') },
    {
      label: th.menuReport,
      icon: 'flag' as const,
      run: () => {
        setMenu(false);
        setToastIcon('flag');
        setToast(th.menuReported);
      },
    },
    {
      label: th.menuMute,
      icon: 'bellOff' as const,
      run: () => {
        threadState.muted = !muted;
        setMuted(!muted);
        setMenu(false);
        setToastIcon(muted ? 'bell' : 'bellOff');
        setToast(muted ? th.menuUnmuted : th.menuMuted);
      },
    },
    {
      label: th.menuBlock,
      icon: 'eyeOff' as const,
      run: () => {
        threadState.blocked = !blocked;
        setBlocked(!blocked);
        setMenu(false);
        setToastIcon(blocked ? 'check' : 'eyeOff');
        setToast(blocked ? th.menuUnblocked : th.menuBlocked);
      },
    },
    {
      label: th.menuDelete,
      icon: 'close' as const,
      run: () => {
        threadState.deleted = true;
        threadState.toast = th.menuDeleted;
        nav('/messages');
      },
    },
  ];

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setList((prev) => [
      ...prev,
      {
        mine: true,
        name: th.you,
        initials: th.youInitial,
        text,
        time: th.now,
        quote: reply === null ? null : { name: prev[reply].name, text: prev[reply].text },
        replies: 0,
        admin: false,
        reactions: [],
      },
    ]);
    setDraft('');
    setReply(null);
    setPicker(false);
  };

  const target = reply === null ? null : list[reply];

  return (
    <Shell path="/messages" wide>
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <div className="hidden lg:block">
          <Conversations />
        </div>

        <section className="card flex h-[calc(100dvh-176px)] flex-col overflow-hidden p-0 lg:h-auto lg:min-h-[560px]">
          <header className="relative flex items-center gap-2.5 border-b border-line px-3 py-2.5">
            <span className="relative flex-none">
              <button
                type="button"
                aria-label={th.menu}
                aria-expanded={menu}
                onClick={() => setMenu((v) => !v)}
                className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface2 text-ink2"
              >
                <Icon name="dots" size={16} />
              </button>
              {menu ? (
                <div className="absolute start-0 top-full z-20 mt-2.5 w-52 rounded-[12px] border border-line bg-surface2 p-2 shadow-pop">
                  {menuItems.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.run}
                      className="flex h-11 w-full items-center gap-2.5 rounded-[8px] px-2.5 text-start text-sm2 text-ink hover:bg-surface3"
                    >
                      <span className="grid h-5 w-5 flex-none place-items-center text-goldBright">
                        <Icon name={item.icon} size={15} />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </span>
            <span className="relative grid h-10 w-10 flex-none place-items-center rounded-full border border-gold/50 bg-surface3 text-sm2 font-bold text-goldBright">
              {th.initials}
              <span className="absolute -bottom-0.5 -start-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ok" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <span className="flex items-center gap-1.5">
                <b className="truncate text-sm2 font-bold text-ink">{th.name}</b>
                {muted ? (
                  <span className="rounded-[4px] bg-surface3 px-1.5 py-px text-[9px] font-semibold text-ink2">{th.badgeMuted}</span>
                ) : null}
                {blocked ? (
                  <span className="rounded-[4px] bg-surface3 px-1.5 py-px text-[9px] font-semibold text-ink2">{th.badgeBlocked}</span>
                ) : null}
              </span>
              <span className="truncate text-[11px] text-ink3">{th.pinned}</span>
            </div>
            <Link to="/messages" aria-label={th.back} className="grid h-9 w-9 flex-none place-items-center rounded-full border border-line bg-surface2 text-ink2">
              <span className="rotate-180">
                <Icon name="chevron" size={16} />
              </span>
            </Link>
          </header>

          <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
            <span className="mx-auto rounded-full border border-line bg-surface2 px-3 py-1 text-[11px] text-ink3">{th.today}</span>
            {list.map((m, i) => {
              const prev = list[i - 1];
              const grouped = prev && prev.mine === m.mine;
              return (
                <div key={i} className={'flex w-full gap-2 ' + (m.mine ? 'justify-end' : 'justify-start')}>
                  {m.mine ? null : (
                    <span className="mt-auto w-7 flex-none">
                      {grouped ? null : (
                        <span className="grid h-7 w-7 place-items-center rounded-full border border-line bg-surface3 text-[10px] font-bold text-ink2">{m.initials}</span>
                      )}
                    </span>
                  )}
                  <div className={'flex min-w-0 max-w-[78%] flex-col gap-1 ' + (m.mine ? 'items-end' : 'items-start')}>
                    <div
                      className={
                        'min-w-0 break-words rounded-[14px] px-3 py-2 text-sm2 leading-[1.7] ' +
                        (m.mine ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink')
                      }
                    >
                      {m.admin ? (
                        <span className="mb-1 inline-block rounded-[4px] bg-ok/20 px-1.5 py-px text-[9px] font-semibold text-ok">{th.admin}</span>
                      ) : null}
                      {m.quote ? (
                        <span className={'mb-1.5 block min-w-0 overflow-hidden border-s-2 ps-2 ' + (m.mine ? 'border-goldInk/50' : 'border-gold/60')}>
                          <span className={'block text-[10.5px] font-bold ' + (m.mine ? 'text-goldInk/85' : 'text-goldBright')}>{m.quote.name}</span>
                          <span className={'block line-clamp-1 text-[11px] ' + (m.mine ? 'text-goldInk/75' : 'text-ink2')}>{m.quote.text}</span>
                        </span>
                      ) : null}
                      <span className="block">{m.text}</span>
                      <span className={'mt-1 block text-[10px] ' + (m.mine ? 'text-goldInk/70' : 'text-ink3')}>{m.time}</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-ink3">
                      <button type="button" aria-label={th.reply} onClick={() => setReply(i)} className="grid h-6 w-6 place-items-center rounded-full border border-line bg-surface2">
                        <Icon name="reply" size={12} />
                      </button>
                      <button
                        type="button"
                        aria-label={th.react}
                        aria-pressed={liked.includes(i)}
                        onClick={() => setLiked((l) => (l.includes(i) ? l.filter((x) => x !== i) : [...l, i]))}
                        className={'grid h-6 w-6 place-items-center rounded-full border border-line bg-surface2 ' + (liked.includes(i) ? 'text-goldBright' : '')}
                      >
                        <Icon name="heart" size={12} />
                      </button>
                      {m.replies > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface2 px-1.5">
                          <Icon name="reply" size={11} /> {m.replies}
                        </span>
                      ) : null}
                      {m.reactions.map((r) => (
                        <span key={r.emoji} className="rounded-full border border-line bg-surface2 px-1.5 py-px">
                          <Emoji char={r.emoji} size={13} /> {r.count}
                        </span>
                      ))}
                    </div>
                  </div>
                  {m.mine ? (
                    <span className="mt-auto w-7 flex-none">
                      {grouped ? null : (
                        <span className="grid h-7 w-7 place-items-center rounded-full border border-gold/45 bg-surface3 text-[10px] font-bold text-goldBright">{m.initials}</span>
                      )}
                    </span>
                  ) : null}
                </div>
              );
            })}
            <div className="flex items-center gap-2 pt-1 text-[11px] text-ink3">
              <span className="grid h-6 w-6 place-items-center rounded-full border border-line bg-surface3 text-[9px] font-bold">{th.initials}</span>
              {th.typing}
            </div>
          </div>

          {target ? (
            <div className="mx-3 mb-2 flex items-start gap-2 rounded-[10px] border border-gold/40 bg-surface2 px-3 py-2">
              <span className="mt-0.5 h-6 w-0.5 flex-none rounded-full bg-gold" />
              <span className="flex min-w-0 flex-1 flex-col items-start">
                <b className="text-[11px] font-bold text-goldBright">
                  {th.replyTo} {target.name}
                </b>
                <span className="truncate text-[11px] text-ink2">{target.text}</span>
              </span>
              <button type="button" aria-label={th.closeReply} onClick={() => setReply(null)} className="grid h-6 w-6 flex-none place-items-center text-ink3">
                <Icon name="close" size={14} />
              </button>
            </div>
          ) : null}

          <div className="relative border-t border-line p-3">
            {picker ? (
              <div className="absolute inset-x-3 bottom-[64px] z-10 rounded-[12px] border border-line bg-surface2 p-2 shadow-pop">
                <div className="grid grid-cols-6 gap-1">
                  {EMOJI.map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => setDraft((d) => d + e)}
                      className="grid h-9 place-items-center rounded-[8px] text-[18px] hover:bg-surface3"
                    >
                      <Emoji char={e} size={22} />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={send}
                disabled={blocked || draft.trim().length === 0}
                className="h-10 flex-none rounded-[10px] bg-goldgrad px-4 text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
              >
                {th.send}
              </button>
              <button
                type="button"
                aria-label={th.emoji}
                aria-expanded={picker}
                onClick={() => setPicker((v) => !v)}
                className="grid h-10 w-10 flex-none place-items-center rounded-full border border-line bg-surface2 text-ink2"
              >
                <Icon name="smile" size={18} />
              </button>
              <input
                aria-label={th.placeholder}
                placeholder={th.placeholder}
                disabled={blocked}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') send();
                }}
                className="h-10 flex-1 rounded-full border border-line bg-surface3 px-4 text-sm2 text-ink placeholder:text-ink3"
              />
            </div>
          </div>
        </section>
      </div>
      {toast ? <Toast text={toast} icon={toastIcon} /> : null}
    </Shell>
  );
}
