import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import type { IconName } from '../ui/icons';
import { Toast } from '../ui/Toast';
import { useStored } from '../lib/useStored';
import { Emoji } from '../ui/Emoji';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { AutoText } from '../ui/AutoText';
import { EmojiPanel } from '../ui/EmojiPanel';
import { VirtualList } from '../ui/Virtual';
import { CAPS } from '../lib/caps';
import { num } from '../lib/numbers';
import { members } from '../content/members';
import { stressData } from '../content/stress';

/* 03 · الرسائل (390) and 16 · الرسائل (1440), 13 · المحادثة (390), 28 · المحادثة · رد (1440),
   29 · المحادثة · منتقي الإيموجي (1440).
   The shapes, the order and the colours come from the approved mockups. The behaviour the user's own group chat
   showed is here too: a quoted reply inside the bubble, a badge for the moderator, a reply counter, messages from
   the same sender grouped, and a typing line under the thread. No server and no real people: the rows and the
   messages are the short samples in the dictionary. */

type Mode = 'base' | 'reply' | 'emoji';

/* The header menu changes things the list shows as well, so these three flags live outside the screen: muting and
   blocking put a badge in the header, deleting takes the conversation out of the list. Nothing is saved anywhere. */
const threadState = { muted: false, blocked: false, deleted: false, toast: '' };

/* The third sample conversation is the daily reading community, so it is what the groups tab shows. */

type Row = { id: string; name: string; initials: string; preview: string; time: string; unread: number; online: boolean; active: boolean; group: boolean; handle: string; notify: Notify; archived: boolean; blocked: boolean };

/* The sample conversations are the same members the rest of the app shows, so their names and avatars open the
   member page. A conversation the reader starts locally has no member behind it and stays a plain chat row. */
const CONVO_HANDLE: Record<number, string> = { 0: 'UR_salma_r', 1: 'UR_yousef_k', 3: 'UR_nourhan_s', 4: 'UR_karim_f', 5: 'UR_mariam_g' };

type Notify = 'all' | 'mentions' | 'mute';
type RowPref = { notify: Notify; archived: boolean; blocked: boolean };
const NO_PREF: RowPref = { notify: 'all', archived: false, blocked: false };
type Tab = 'all' | 'unread' | 'groups' | 'requests';

function Conversations({ composeSignal = 0 }: { composeSignal?: number }) {
  const { t, lang } = useI18n();
  const m = t.messages;
  const rm = m.rowMenu;
  const { s, addConvo } = useStore();
  const [toast, setToast] = useState(threadState.toast);
  const [q, setQ] = useState('');
  const [compose, setCompose] = useState(false);
  const [name, setName] = useState('');
  const [composeMsg, setComposeMsg] = useState('');
  /* Which list the reader is looking at. Requests from people outside their communities never reach the main
     inbox, so they get their own tab instead of a row in it. */
  const [tab, setTab] = useState<Tab>('all');
  /* Who may write to the reader, and how loudly each conversation notifies: kept on the device like every other
     setting that no server owns, so a reload shows what was chosen. */
  const [privacy, setPrivacy] = useStored<'all' | 'friends' | 'none'>('luxa-msg-privacy', 'friends');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [prefs, setPrefs] = useStored<Record<string, RowPref>>('luxa-msg-prefs', {});
  const [doneReq, setDoneReq] = useStored<string[]>('luxa-msg-requests-done', []);
  const [showArchived, setShowArchived] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const prefOf = (id: string): RowPref => prefs[id] ?? NO_PREF;
  const setPref = (id: string, patch: Partial<RowPref>) =>
    setPrefs((p) => ({ ...p, [id]: { ...(p[id] ?? NO_PREF), ...patch } }));
  const num = (v: number) => new Intl.NumberFormat(lang).format(v);
  const privacyLabel = privacy === 'all' ? m.privacy.all : privacy === 'friends' ? m.privacy.friends : m.privacy.none;
  const requests = m.requests.items.filter((r) => !doneReq.includes(r.name));
  /* الحقل بيسأل عن عضو من القائمة، مش عن عنوان: الاسم لازم يطابق عضوًا معروفًا، وإلا بيقول كده ومابيعملش محادثة */
  const submitConvo = () => {
    const typed = name.trim();
    if (!typed) return;
    const hit = members.find((mm) => t.members[mm.key].name.trim() === typed || t.members[mm.key].name.includes(typed));
    if (!hit) {
      setComposeMsg(m.newConvoUnknown);
      return;
    }
    const label = t.members[hit.key].name;
    addConvo(label, label.trim().slice(0, 2));
    setName('');
    setComposeMsg('');
    setCompose(false);
  };

  /* a request the reader accepts becomes a conversation in the main list */
  const acceptRequest = (r: { name: string; initials: string }) => {
    addConvo(r.name, r.initials);
    setDoneReq((d) => [...d, r.name]);
    setTab('all');
    setToast(m.requests.accepted);
  };
  const declineRequest = (r: { name: string }) => {
    setDoneReq((d) => [...d, r.name]);
    setToast(m.requests.declined);
  };

  /* the empty pane on the right asks the list to open a new conversation */
  useEffect(() => {
    if (composeSignal > 0) setCompose(true);
  }, [composeSignal]);

  /* the requests tab only exists while a request is waiting: once the last one is handled the list goes back */
  useEffect(() => {
    if (tab === 'requests' && requests.length === 0) setTab('all');
  }, [tab, requests.length]);

  useEffect(() => {
    if (!toast) return;
    threadState.toast = '';
    const id = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);

  /* What the reader sent is the newest line in the list, and a conversation they opened is no longer unread. */
  const lastOf = (id: string) => s.sent.filter((x) => x.conv === id).slice(-1)[0];
  /* The heavy set's sixty threads take the list's place while the load test is on. */
  const heavyRows: Row[] = s.stress
    ? stressData().threads.map((th) => ({
        id: th.id,
        name: th.author.name,
        initials: th.author.initials,
        preview: th.messages[th.messages.length - 1]?.text ?? '',
        time: '',
        unread: s.readConvs[th.id] ? 0 : th.unread,
        online: false,
        active: false,
        group: th.group,
        handle: th.author.handle,
        notify: 'all',
        archived: false,
        blocked: false,
      }))
    : [];
  /* The list is the reader's own conversations and nothing else: a new account has none, so it opens on the
     empty state, and the preview of a conversation is the last line actually sent in it. */
  const clock = new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' });
  const rows: Row[] = s.stress ? heavyRows : s.convos.map((c) => {
    const last = lastOf(c.id);
    const pref = prefOf(c.id);
    return {
      id: c.id,
      name: c.name,
      initials: c.initials,
      preview: last?.text ?? m.noMessages,
      time: last ? clock.format(new Date(last.at)) : '',
      unread: 0,
      online: false,
      active: false,
      group: false,
      handle: '',
      notify: pref.notify,
      archived: pref.archived,
      blocked: pref.blocked,
    };
  });
  const searched = rows.filter((r) => (q.trim() ? r.name.includes(q.trim()) || r.preview.includes(q.trim()) : true));
  const archivedCount = searched.filter((r) => r.archived).length;
  const visible = searched.filter((r) => showArchived || !r.archived);
  const shown = tab === 'unread' ? visible.filter((r) => r.unread > 0) : tab === 'groups' ? visible.filter((r) => r.group) : visible;

  return (
    <section className="card flex flex-col gap-3 p-3 lg:h-full lg:min-h-0">
      {/* من يستطيع مراسلتك: سطر واحد يقود إلى تغييره بضغطة */}
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className="text-ink3">
          <Icon name="shield" size={13} />
        </span>
        <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{m.privacy.label}:</span>
        <b data-privacy-value className="text-[calc(10.5px*var(--ui-scale,1))] font-bold text-ink">
          {privacyLabel}
        </b>
        <button
          type="button"
          aria-expanded={privacyOpen}
          onClick={() => setPrivacyOpen((v) => !v)}
          className="ms-auto grid h-11 w-11 place-items-center rounded-[10px] text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
        >
          {m.privacy.change}
        </button>
      </div>
      {privacyOpen ? (
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'friends', 'none'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={privacy === k}
              onClick={() => {
                setPrivacy(k);
                setToast(m.privacy.saved);
              }}
              className={
                'h-8 rounded-full border px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                (privacy === k ? 'border-gold/60 bg-gold/10 text-goldBright' : 'border-line bg-surface2 text-ink2')
              }
            >
              {k === 'all' ? m.privacy.all : k === 'friends' ? m.privacy.friends : m.privacy.none}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            aria-label={m.search}
            placeholder={m.search}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-11 w-full rounded-full border border-line bg-surface3 px-4 pe-10 text-sm2 text-ink placeholder:text-ink3"
          />
          <span className="absolute inset-y-0 end-3.5 my-auto grid h-5 w-5 place-items-center text-ink3">
            <Icon name="search" size={16} />
          </span>
        </div>
        <button
          type="button"
          aria-label={m.newMessage}
          aria-expanded={compose}
          onClick={() => setCompose((v) => !v)}
          className="flex h-11 flex-none items-center gap-1.5 rounded-full border border-gold/40 bg-surface2 px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
        >
          <Icon name={compose ? 'close' : 'plus'} size={16} />
          <span className="hidden sm:inline">{m.newMessage}</span>
        </button>
      </div>

      <div className={'grid gap-1 rounded-[10px] border border-line bg-surface3 p-1 ' + (requests.length > 0 ? 'grid-cols-4' : 'grid-cols-3')}>
        {(requests.length > 0 ? (['all', 'unread', 'groups', 'requests'] as const) : (['all', 'unread', 'groups'] as const)).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={tab === k}
            data-tab={k}
            onClick={() => {
              setTab(k);
              setMenuFor(null);
            }}
            className={
              'h-8 truncate rounded-[8px] px-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
              (tab === k ? 'bg-surface2 text-ink shadow-sm' : 'text-ink3')
            }
          >
            {k === 'all' ? m.tabs.all : k === 'unread' ? m.tabs.unread : k === 'groups' ? m.tabs.groups : m.tabs.requests}
            {k === 'requests' && requests.length > 0 ? (
              <span className="ms-1 rounded-full bg-surface3 px-1 font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{num(requests.length)}</span>
            ) : null}
          </button>
        ))}
      </div>

      {compose ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <input
              autoFocus
              list="luxa-member-names"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setComposeMsg('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitConvo();
              }}
              placeholder={m.newConvoHint}
              aria-label={m.newConvoHint}
              className="h-10 min-w-0 flex-1 rounded-[10px] border border-gold/45 bg-surface3 px-3 text-sm2 text-ink placeholder:text-ink3"
            />
            <datalist id="luxa-member-names">
              {members.map((mm) => (
                <option key={mm.key} value={t.members[mm.key].name} />
              ))}
            </datalist>
            <button
              type="button"
              disabled={!name.trim()}
              onClick={submitConvo}
              className="h-10 flex-none rounded-[10px] bg-goldgrad px-3.5 text-sm2 font-bold text-goldInk disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3"
            >
              {m.thread.send}
            </button>
          </div>
          {composeMsg ? <p className="m-0 text-[calc(10px*var(--ui-scale,1))] text-danger">{composeMsg}</p> : null}
        </div>
      ) : null}

      {tab === 'requests' ? (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{m.requests.note}</p>
          {privacy === 'none' ? (
            <p className="m-0 rounded-[10px] border border-dashed border-line px-3 py-6 text-center text-[calc(11px*var(--ui-scale,1))] text-ink3">
              {m.privacy.noneNote}
            </p>
          ) : requests.length === 0 ? (
            <p className="m-0 rounded-[10px] border border-dashed border-line px-3 py-6 text-center text-[calc(11px*var(--ui-scale,1))] text-ink3">
              {m.requests.empty}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {requests.map((r) => (
                <li key={r.name} className="flex items-center gap-2 rounded-[10px] border border-line px-2 py-2">
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-full border border-gold/45 bg-surface3 text-sm2 font-bold text-goldBright">
                    {r.initials}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-baseline justify-between gap-2">
                      <b className="min-w-0 truncate text-sm2 font-bold text-ink">{r.name}</b>
                      <span className="flex-none text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{r.time}</span>
                    </span>
                    <span className="line-clamp-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{r.text}</span>
                  </span>
                  <span className="flex flex-none flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => acceptRequest(r)}
                      className="h-8 min-w-[62px] rounded-full bg-goldgrad px-3 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldInk"
                    >
                      {m.requests.accept}
                    </button>
                    <button
                      type="button"
                      onClick={() => declineRequest(r)}
                      className="h-8 min-w-[62px] rounded-full border border-line bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
                    >
                      {m.requests.decline}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {tab !== 'requests' && shown.length === 0 ? (
        tab === 'all' ? (
          <div className="flex flex-col items-center gap-2 rounded-[10px] border border-dashed border-line px-3 py-6 text-center">
            <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{m.emptyTitle}</b>
            <span className="max-w-[280px] text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{m.emptySub}</span>
            <button
              type="button"
              onClick={() => setCompose(true)}
              className="mt-1 h-9 rounded-full border border-gold/45 bg-surface2 px-4 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
            >
              {m.emptyCta}
            </button>
          </div>
        ) : (
          <p className="m-0 rounded-[10px] border border-dashed border-line px-3 py-6 text-center text-[calc(11px*var(--ui-scale,1))] text-ink3">
            {tab === 'unread' ? m.emptyUnread : m.emptyGroups}
          </p>
        )
      ) : null}

      {tab !== 'requests' ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
          {shown.map((c) => {
            const pref = prefOf(c.id);
            return (
              <li key={c.id} className="relative">
                <div className={'flex items-center rounded-[10px] ' + (c.active ? 'bg-surface2' : 'hover:bg-surface2')}>
                  {/* The row is the conversation: the avatar, the name, the preview, the time and the badge all open
                      the thread. A person's name is a label here, not a second destination: the profile opens from
                      the thread header instead, so a tap on a conversation never lands somewhere else. */}
                  <Link
                    to="/messages/thread"
                    state={{ conv: c.id }}
                    data-open-conv={c.id}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-[10px] px-2 py-2.5"
                  >
                    <span className="relative grid h-11 w-11 flex-none place-items-center rounded-full border border-gold/45 bg-surface3 text-sm2 font-bold text-goldBright">
                      {c.initials}
                      {c.online ? (
                        <span className="absolute -bottom-0.5 -start-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ok" />
                      ) : null}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-baseline justify-between gap-2">
                        <b className="min-w-0 truncate text-sm2 font-bold text-ink">{c.name}</b>
                        <span className="flex flex-none items-center gap-1 text-[calc(11px*var(--ui-scale,1))] text-ink3">
                          {pref.notify === 'mute' ? (
                            <span data-muted-icon className="text-ink3">
                              <Icon name="bellOff" size={12} />
                            </span>
                          ) : null}
                          {c.time}
                        </span>
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-meta text-ink3">{c.preview || c.name}</span>
                        {pref.blocked ? (
                          <span data-blocked-chip className="flex-none rounded-[4px] bg-surface3 px-1.5 py-px text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink2">
                            {m.thread.badgeBlocked}
                          </span>
                        ) : null}
                        {c.unread > 0 ? (
                          <span className="grid h-5 min-w-5 flex-none place-items-center rounded-full bg-gold px-1 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk">
                            {c.unread}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={rm.open}
                    aria-expanded={menuFor === c.id}
                    data-row-menu={c.id}
                    onClick={() => setMenuFor(menuFor === c.id ? null : c.id)}
                    className="me-0.5 grid h-11 w-11 flex-none place-items-center rounded-full text-ink hover:bg-surface2"
                  >
                    <span className="rotate-90">
                      <Icon name="dots" size={18} />
                    </span>
                  </button>
                </div>

                {menuFor === c.id ? (
                  <>
                    <span className="fixed inset-0 z-20" onClick={() => setMenuFor(null)} />
                    <div
                      data-row-panel={c.id}
                      className="absolute end-1 top-full z-30 mt-1 w-[200px] rounded-[12px] border border-line bg-surface2 p-1.5 shadow-lg"
                    >
                      <p className="m-0 px-2 pb-1 pt-0.5 text-[calc(10px*var(--ui-scale,1))] font-bold text-ink3">{rm.notify}</p>
                      {(['all', 'mentions', 'mute'] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={pref.notify === k}
                          data-notify={k}
                          onClick={() => {
                            setPref(c.id, { notify: k });
                            setMenuFor(null);
                            setToast(k === 'mute' ? m.thread.menuMuted : m.thread.menuUnmuted);
                          }}
                          className="flex h-9 w-full items-center justify-between rounded-[8px] px-2 text-start text-[calc(11px*var(--ui-scale,1))] text-ink hover:bg-surface3"
                        >
                          <span>{k === 'all' ? rm.notifyAll : k === 'mentions' ? rm.notifyMentions : rm.notifyMute}</span>
                          {pref.notify === k ? (
                            <span className="text-goldBright">
                              <Icon name="check" size={13} />
                            </span>
                          ) : null}
                        </button>
                      ))}
                      <div className="my-1 h-px bg-line" />
                      <button
                        type="button"
                        data-row-action="archive"
                        onClick={() => {
                          setPref(c.id, { archived: !pref.archived });
                          setMenuFor(null);
                          setToast(pref.archived ? rm.unarchived : rm.archived);
                        }}
                        className="flex h-9 w-full items-center rounded-[8px] px-2 text-start text-[calc(11px*var(--ui-scale,1))] text-ink hover:bg-surface3"
                      >
                        {pref.archived ? rm.unarchive : rm.archive}
                      </button>
                      <button
                        type="button"
                        data-row-action="report"
                        onClick={() => {
                          setMenuFor(null);
                          setToast(rm.reported);
                        }}
                        className="flex h-9 w-full items-center rounded-[8px] px-2 text-start text-[calc(11px*var(--ui-scale,1))] text-ink hover:bg-surface3"
                      >
                        {rm.report}
                      </button>
                      <button
                        type="button"
                        data-row-action="block"
                        onClick={() => {
                          setPref(c.id, { blocked: !pref.blocked, ...(pref.blocked ? {} : { notify: 'mute' as Notify }) });
                          setMenuFor(null);
                          setToast(pref.blocked ? rm.unblocked : rm.blocked);
                        }}
                        className="flex h-9 w-full items-center rounded-[8px] px-2 text-start text-[calc(11px*var(--ui-scale,1))] text-danger hover:bg-surface3"
                      >
                        {pref.blocked ? rm.unblock : rm.block}
                      </button>
                    </div>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {tab !== 'requests' && archivedCount > 0 ? (
        <button
          type="button"
          data-archived-toggle
          onClick={() => setShowArchived((v) => !v)}
          className="m-0 text-center text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
        >
          {showArchived ? rm.hideArchived : rm.showArchived} ({num(archivedCount)})
        </button>
      ) : null}

      <p className="m-0 text-center text-[calc(11px*var(--ui-scale,1))] text-ink3">{m.note}</p>
      {toast ? <Toast text={toast} /> : null}
    </section>
  );
}

export function Messages() {
  const { t } = useI18n();
  const m = t.messages;
  const [composeSignal] = useState(0);
  return (
    <Shell path="/messages" panes head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{m.title}</h1>}>
      <div className="flex flex-col gap-3 lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-stretch lg:gap-4">
        <Conversations composeSignal={composeSignal} />
        {/* the second panel shows the open conversation from 1024 up, so the desktop screen is never a large
            empty card beside the list; below that the list is the whole screen */}
        <div className="hidden lg:block lg:h-full lg:min-h-0">
          <Thread embedded />
        </div>
      </div>
    </Shell>
  );
}

type Bubble = {
  /* the id a reply points at, and the id of the message this one answers */
  id: string;
  parent?: string | null;
  mine: boolean;
  name: string;
  initials: string;
  text: string;
  time: string;
  quote: { name: string; text: string } | null;
  replies: number;
  admin: boolean;
  reactions: { emoji: string; by: string[] }[];
};

export function Thread({ mode = 'base', embedded = false }: { mode?: Mode; embedded?: boolean }) {
  /* C7 وC8 حالتان داخل C6 كما في 12-SITE-IA: الردّ ومُنتقي الرموز يفتحان داخل المحادثة نفسها،
     والعنوان القديم يهبط على الحالة عبر ?mode=. */
  const [qs] = useSearchParams();
  const asked = qs.get('mode');
  const start: Mode = mode !== 'base' ? mode : asked === 'reply' || asked === 'emoji' ? (asked as Mode) : 'base';
  const { t, lang } = useI18n();
  /* A quoted line names the member who wrote it, so that name opens their page too. */
  const handleByName = Object.fromEntries(members.map((m) => [t.members[m.key].name, m.handle]));
  const th = t.messages.thread;
  const loc = useLocation();
  const convId = (loc.state as { conv?: string } | null)?.conv ?? 'c0';
  const { s, send: storeSend, readConv, deleteConvo } = useStore();
  /* One thread per conversation: the sample thread belongs to the first row, the rest start empty and grow
     from what the reader sends. Opening it marks it read, which is what the badge in the list follows. */
  const convo = s.convos.find((c) => c.id === convId);

  /* A thread of the heavy set draws its own records; the sample thread keeps its own. */
  const heavyThread = s.stress ? stressData().threads.find((x) => x.id === convId) : undefined;
  const bubbleTime = new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' });
  const name = convo?.name ?? heavyThread?.author.name ?? th.name;
  /* A sample conversation belongs to a member, so the name and the initials in the header open that member's page.
     A chat the reader started locally has nobody behind it and the header stays plain text. */
  const handle = convId.startsWith('c') ? (CONVO_HANDLE[Number(convId.slice(1))] ?? '') : heavyThread?.author.handle ?? '';
  const initials = convo?.initials ?? heavyThread?.author.initials ?? th.initials;
  /* The thread shows what was actually written in this conversation on this device. There is no sample thread:
     an empty conversation is empty. */
  const base = ((heavyThread?.messages ?? []).map((msg, i) => ({
        id: 'base-' + i,
        parent: null,
        mine: msg.from === 'me',
        name: msg.from === 'me' ? th.you : heavyThread?.author.name ?? '',
        initials: msg.from === 'me' ? th.youInitial : heavyThread?.author.initials ?? '',
        text: msg.text,
        time: bubbleTime.format(new Date(msg.at)),
        quote: null,
        replies: 0,
        admin: false,
        reactions: [],
      }))) as unknown as Bubble[];
  /* A thread that has no conversation behind it shows nothing, so a stray sent line cannot appear above the
     list's empty state. */
  const mine: Bubble[] = (convo || heavyThread ? s.sent : [])
    .filter((m) => m.conv === convId)
    .map((m) => ({
      id: m.id,
      parent: m.parent ?? null,
      mine: true,
      name: th.you,
      initials: th.youInitial,
      text: m.text,
      time: new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' }).format(new Date(m.at)),
      quote: m.quote ?? null,
      replies: 0,
      admin: false,
      reactions: [],
    }));
  const list: Bubble[] = [...base, ...mine];
  /* A thread between two people needs no avatar beside your own message; a group thread does. */
  const isGroup = Boolean(heavyThread?.group);

  useEffect(() => {
    readConv(convId);
  }, [convId, readConv]);

  /* A draft belongs to the conversation it was typed in: leaving the thread keeps it, coming back resumes it,
     and another conversation never inherits it. Keyed by the conversation so two open threads keep two drafts. */
  const [drafts, setDrafts] = useStored<Record<string, string>>('luxa-msg-draft', {});
  const draft = drafts[convId] ?? '';
  const emojiLabels = {
    title: th.emojiTitle,
    search: th.emojiSearch,
    tone: th.emojiTone,
    quick: th.emojiQuick,
    empty: th.emojiEmpty,
    faces: th.emojiFaces,
    hands: th.emojiHands,
    hearts: th.emojiHearts,
    things: th.emojiThings,
  };
  /* The folded run says how many answers are left in the words Arabic counts with, not in one flat phrase. */
  const moreLabel = (n: number) =>
    n === 1 ? th.showOneMoreReply : n === 2 ? th.showTwoMoreReplies : (n <= 10 ? th.showMoreReplies : th.showMoreRepliesMany).replace('{n}', num(n, lang));

  const setDraft = (next: string | ((d: string) => string)) => {
    const value = typeof next === 'function' ? next(draft) : next;
    setDrafts((all) => {
      const rest = { ...all };
      if (value) rest[convId] = value;
      else delete rest[convId];
      return rest;
    });
  };
  const [find, setFind] = useState('');
  const [lastFind, setLastFind] = useStored<Record<string, string>>('luxa-msg-find', {});
  const [findOpen, setFindOpen] = useState(false);
  /* A search over this conversation narrows what the list shows. The index is kept beside each match so a reply
     still points at the message itself, not at its place in the narrowed list. */
  const query = find.trim().toLowerCase();
  /* Answers are gathered under the message they answer, so the stream carries originals only; a search still
     looks through everything and shows the flat list, because a match inside an answer must be reachable. */
  const replyMap = list.reduce((acc, m) => {
    if (m.parent) (acc[m.parent] ??= []).push(m);
    return acc;
  }, {} as Record<string, Bubble[]>);
  const [openReplies, setOpenReplies] = useState<Record<string, boolean>>({});
  /* A long run of answers is folded after the first few, so reading a thread never becomes one endless
     chain: the reader opens the rest when they want them. */
  const [allReplies, setAllReplies] = useState<Record<string, boolean>>({});
  /* A reaction is a list of people, so pressing it opens who they are instead of leaving a bare figure. */
  const [whoFor, setWhoFor] = useState<{ i: number; emoji: string } | null>(null);
  const indexOf = query
    ? list.map((msg, i) => (msg.text.toLowerCase().includes(query) ? i : -1)).filter((i) => i >= 0)
    : list.map((_, i) => i).filter((i) => !list[i].parent);
  const shown = indexOf.map((i) => list[i]);
  const [reply, setReply] = useState<number | null>(start === 'reply' ? th.messages.findIndex((m) => m.replies > 0) : null);
  const [picker, setPicker] = useState(start === 'emoji');
  /* One message can carry a reaction: the heart opens the picker for that message, and what is picked is added
     to that message alone. */
  const [reactFor, setReactFor] = useState<number | null>(null);
  const [added, setAdded] = useState<Record<number, string[]>>({});
  const [menu, setMenu] = useState(false);
  const [muted, setMuted] = useState(threadState.muted);
  const [blocked, setBlocked] = useState(threadState.blocked);
  const [toast, setToast] = useState('');
  const [toastIcon, setToastIcon] = useState<IconName>('check');
  const nav = useNavigate();

  /* The thread follows its own end: it opens on the last message, follows new ones when the reader is already
     there, and waits with a «new messages» mark when they are up the thread reading. */
  const scroller = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [fresh, setFresh] = useState(0);
  const seen = useRef(list.length);

  /* The list measures each bubble as it draws it, so its height grows for a moment after a jump. A few frames of
     re-anchoring land the thread on its real last message instead of stopping short of it. */
  const settle = (frames = 6) => {
    let left = frames;
    const step = () => {
      const el = scroller.current;
      if (!el) return;
      el.scrollTop = el.scrollHeight;
      left -= 1;
      if (left > 0) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const toBottom = (smooth: boolean) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setFresh(0);
    setAtBottom(true);
    if (smooth) window.setTimeout(() => settle(3), 320);
    else settle(3);
  };

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    setAtBottom(near);
    if (near) setFresh(0);
  };

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);

  /* Opening a conversation lands on its last message before the browser paints: the list is already scrolled to
     its end in the same commit that draws it, so the thread never shows its middle for a frame and then jumps.
     A couple of frames follow for a bubble that draws taller than it measured. */
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
    settle(2);
    setAtBottom(true);
    setFresh(0);
    seen.current = list.length;
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [convId]);

  /* A search starts at its first match rather than wherever the thread was left, and closing it puts the reader
     back at the last message. */
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (find.trim()) {
      el.scrollTop = 0;
      setAtBottom(false);
      return;
    }
    settle(4);
    setAtBottom(true);
    setFresh(0);
  }, [find]);

  /* A new message follows itself when the reader is at the end; otherwise it waits behind the mark. */
  useEffect(() => {
    const added = list.length - seen.current;
    seen.current = list.length;
    if (added <= 0) return;
    if (atBottom) toBottom(true);
    else setFresh((n) => n + added);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [list.length, atBottom]);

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
        setDraft('');
        deleteConvo(convId);
        threadState.toast = th.menuDeleted;
        nav('/messages');
      },
    },
  ];

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    storeSend(convId, text, reply === null ? null : { name: list[reply].name, text: list[reply].text }, reply === null ? null : list[reply].id);
    setDraft('');
    setReply(null);
    setPicker(false);
    /* the reader's own message always takes the thread to the end */
    toBottom(true);
  };

  const target = reply === null ? null : list[reply];

  const pane = !convo && !heavyThread ? (
    <section className="card grid place-items-center p-6 text-center">
      <b className="text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{th.noConvoTitle}</b>
      <span className="mt-1 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{th.noConvoSub}</span>
    </section>
  ) : (
        <section className="card relative flex h-[calc(100dvh-176px)] flex-col overflow-hidden p-0 lg:h-full lg:min-h-0">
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
            <span className="relative flex-none">
              {handle ? (
                <Link
                  to={'/u/' + handle}
                  aria-label={name}
                  className="relative grid h-10 w-10 flex-none place-items-center rounded-full border border-gold/50 bg-surface3 text-sm2 font-bold text-goldBright"
                >
                  {initials}
                  <span className="absolute -bottom-0.5 -start-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ok" />
                </Link>
              ) : (
                <span className="relative grid h-10 w-10 flex-none place-items-center rounded-full border border-gold/50 bg-surface3 text-sm2 font-bold text-goldBright">
                  {initials}
                  <span className="absolute -bottom-0.5 -start-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ok" />
                </span>
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <h1 className="m-0 flex items-center gap-1.5">
                {handle ? (
                  <Link to={'/u/' + handle} className="truncate text-sm2 font-bold text-ink hover:underline">
                    {name}
                  </Link>
                ) : (
                  <b className="truncate text-sm2 font-bold text-ink">{name}</b>
                )}
                {muted ? (
                  <span className="rounded-[4px] bg-surface3 px-1.5 py-px text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink2">{th.badgeMuted}</span>
                ) : null}
                {blocked ? (
                  <span className="rounded-[4px] bg-surface3 px-1.5 py-px text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink2">{th.badgeBlocked}</span>
                ) : null}
              </h1>
            </div>
            <button
              type="button"
              aria-label={th.findLabel}
              aria-expanded={findOpen}
              onClick={() => {
                if (findOpen) {
                  setFind('');
                  setFindOpen(false);
                } else {
                  setFind(lastFind[convId] ?? '');
                  setFindOpen(true);
                }
              }}
              className={'grid h-9 w-9 flex-none place-items-center rounded-full border border-line bg-surface2 ' + (findOpen ? 'text-goldBright' : 'text-ink2')}
            >
              <Icon name="search" size={16} />
            </button>
            {/* inside the messages list the conversation is already the second panel, so there is nowhere to go
                back to; the standalone thread screen keeps its way out */}
            {embedded ? null : (
              <Link to="/messages" aria-label={th.back} className="grid h-9 w-9 flex-none place-items-center rounded-full border border-line bg-surface2 text-ink2">
                <span className="rotate-180">
                  <Icon name="chevron" size={16} />
                </span>
              </Link>
            )}
          </header>

          {findOpen ? (
            <div className="flex items-center gap-2 border-b border-line px-3 py-2">
              <input
                autoFocus
                value={find}
                onChange={(e) => {
                  setFind(e.target.value);
                  setLastFind((f) => ({ ...f, [convId]: e.target.value }));
                }}
                aria-label={th.findLabel}
                placeholder={th.find}
                className="h-9 min-w-0 flex-1 rounded-full border border-line bg-surface3 px-3 text-sm2 text-ink placeholder:text-ink3"
              />
              <span className="flex-none text-[calc(11px*var(--ui-scale,1))] text-ink3">
                {indexOf.length === 0 ? (
                  th.findNone
                ) : (
                  <>
                    {th.findResults}
                    <span className="ms-1.5 rounded-full bg-surface3 px-1.5 text-[calc(10px*var(--ui-scale,1))] text-ink2">
                      {new Intl.NumberFormat(lang, { useGrouping: false }).format(indexOf.length)}
                    </span>
                  </>
                )}
              </span>
              <button
                type="button"
                aria-label={th.findClose}
                onClick={() => {
                  setFind('');
                  setFindOpen(false);
                }}
                className="grid h-8 w-8 flex-none place-items-center rounded-full border border-line bg-surface2 text-ink2"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          ) : null}

          <div ref={scroller} onScroll={onScroll} className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 pb-6 pt-3">
            <span className="mx-auto rounded-full border border-line bg-surface2 px-3 py-1 text-[calc(11px*var(--ui-scale,1))] text-ink3">{th.today}</span>
            {shown.length === 0 && query ? (
              <span className="mx-auto rounded-[10px] border border-line bg-surface2 px-3 py-2 text-center text-[calc(12px*var(--ui-scale,1))] text-ink3">{th.findEmpty}</span>
            ) : null}
            {shown.length === 0 ? null : (
            <VirtualList
              className="flex-none"
              count={shown.length}
              estimate={66}
              gap={12}
              rowKey={(j) => indexOf[j]}
              label={th.findLabel}
              row={(j) => {
              const i = indexOf[j];
              const m = shown[j];
              const prev = shown[j - 1];
              const grouped = prev && prev.mine === m.mine;
              return (
                <div data-bubble={i} className={'flex w-full gap-2 ' + (m.mine ? 'justify-end' : 'justify-start')}>
                  {m.mine ? null : (
                    <span className="mt-auto w-7 flex-none">
                      {grouped ? null : (
                        <span className="grid h-7 w-7 place-items-center rounded-full border border-line bg-surface3 text-[calc(10px*var(--ui-scale,1))] font-bold text-ink2">{m.initials}</span>
                      )}
                    </span>
                  )}
                  <div className={'relative flex min-w-0 max-w-[78%] flex-col gap-1 ' + (m.mine ? 'items-end' : 'items-start')}>
                    <div
                      className={
                        'min-w-0 break-words rounded-[14px] px-3 py-2 leading-[1.7] ' +
                        (m.mine ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface2 text-ink')
                      }
                      style={{ fontSize: 'calc(13px * var(--read-scale, 1))' }}
                    >
                      {m.admin ? (
                        <span className="mb-1 inline-block rounded-[4px] bg-ok/20 px-1.5 py-px text-[calc(9px*var(--ui-scale,1))] font-semibold text-ok">{th.admin}</span>
                      ) : null}
                      {m.quote ? (
                        <span className={'mb-1.5 block min-w-0 overflow-hidden border-s-2 ps-2 ' + (m.mine ? 'border-goldInk/50' : 'border-gold/60')}>
                          {handleByName[m.quote.name] ? (
                            <Link
                              to={'/u/' + handleByName[m.quote.name]}
                              className={'block text-[calc(10.5px*var(--ui-scale,1))] font-bold hover:underline ' + (m.mine ? 'text-goldInk/85' : 'text-goldBright')}
                            >
                              {m.quote.name}
                            </Link>
                          ) : (
                            <span className={'block text-[calc(10.5px*var(--ui-scale,1))] font-bold ' + (m.mine ? 'text-goldInk/85' : 'text-goldBright')}>
                              {m.quote.name}
                            </span>
                          )}
                          <span className={'block line-clamp-1 text-[calc(11px*var(--ui-scale,1))] ' + (m.mine ? 'text-goldInk/75' : 'text-ink2')}>{m.quote.text}</span>
                        </span>
                      ) : null}
                      <AutoText text={m.text} />
                      <span className={'mt-1 block text-[calc(10px*var(--ui-scale,1))] ' + (m.mine ? 'text-goldInk/70' : 'text-ink3')}>
                        {m.time}
                        {m.mine ? <span data-msg-state className="ms-1">· {th.state.sent}</span> : null}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[calc(11px*var(--ui-scale,1))] text-ink3">
                      <button type="button" aria-label={th.reply} onClick={() => setReply(i)} className="grid h-6 w-6 place-items-center rounded-full border border-line bg-surface2">
                        <Icon name="reply" size={12} />
                      </button>
                      <button
                        type="button"
                        aria-label={th.react}
                        aria-expanded={reactFor === i}
                        onClick={() => setReactFor(reactFor === i ? null : i)}
                        className={'grid h-6 w-6 place-items-center rounded-full border border-line bg-surface2 ' + (reactFor === i ? 'text-goldBright' : '')}
                      >
                        <Icon name="heart" size={12} />
                      </button>
                      {(replyMap[m.id] ?? []).length > 0 ? (
                        <button
                          type="button"
                          data-replies-toggle={m.id}
                          aria-expanded={Boolean(openReplies[m.id])}
                          onClick={() => setOpenReplies((o) => ({ ...o, [m.id]: !o[m.id] }))}
                          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface2 px-1.5 py-0.5 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright"
                        >
                          <Icon name="reply" size={11} />
                          <span>{th.reply}</span>
                          <bdi className="font-en">{(replyMap[m.id] ?? []).length}</bdi>
                          <span className={openReplies[m.id] ? 'rotate-180 transition-transform' : 'transition-transform'}>
                            <Icon name="chevron" size={10} />
                          </span>
                        </button>
                      ) : null}
                      {m.replies > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface2 px-1.5">
                          <Icon name="reply" size={11} /> {m.replies}
                        </span>
                      ) : null}
                      {m.reactions.map((r) => (
                        <button
                          key={r.emoji}
                          type="button"
                          data-reaction-who={r.emoji}
                          aria-label={th.whoReacted + ' ' + r.by.join('، ')}
                          onClick={() => setWhoFor(whoFor && whoFor.i === i && whoFor.emoji === r.emoji ? null : { i, emoji: r.emoji })}
                          className="hit44 rounded-full border border-line bg-surface2 px-1.5 py-px"
                        >
                          <Emoji char={r.emoji} size={13} /> {num(r.by.length, lang)}
                        </button>
                      ))}
                      {(added[i] ?? []).map((e, k) => (
                        <button
                          key={e + k}
                          type="button"
                          data-mine-reaction
                          data-reaction-who={e}
                          aria-label={th.whoReacted + ' ' + th.you}
                          onClick={() => setWhoFor(whoFor && whoFor.i === i && whoFor.emoji === e ? null : { i, emoji: e })}
                          className="hit44 rounded-full border border-gold/50 bg-gold/10 px-1.5 py-px"
                        >
                          <Emoji char={e} size={13} /> ١
                        </button>
                      ))}
                      {whoFor && whoFor.i === i ? (
                        <span data-reaction-list className="absolute bottom-full end-0 z-20 mb-1 flex w-max max-w-[220px] flex-col gap-0.5 rounded-[10px] border border-line bg-surface2 px-2 py-1.5 shadow-pop">
                          <b className="text-[calc(9.5px*var(--ui-scale,1))] font-bold text-ink2">
                            <Emoji char={whoFor.emoji} size={12} /> {th.whoReacted}
                          </b>
                          {(added[i] ?? []).includes(whoFor.emoji)
                            ? [th.you].map((n) => (
                                <span key={n} className="text-[calc(10.5px*var(--ui-scale,1))] text-ink">
                                  {n}
                                </span>
                              ))
                            : (m.reactions.find((r) => r.emoji === whoFor.emoji)?.by ?? []).map((n) => (
                                <span key={n} className="text-[calc(10.5px*var(--ui-scale,1))] text-ink">
                                  {n}
                                </span>
                              ))}
                        </span>
                      ) : null}
                    </div>
                    {(replyMap[m.id] ?? []).length && openReplies[m.id] ? (
                      <ul data-thread-replies={m.id} className="m-0 flex w-full list-none flex-col gap-1 p-0">
                        {(allReplies[m.id] ? (replyMap[m.id] ?? []) : (replyMap[m.id] ?? []).slice(0, 3)).map((a) => (
                          <li key={a.id} className="rounded-[10px] border border-line bg-surface3 px-2 py-1 text-start">
                            <b className="block text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2">{a.name}</b>
                            <span className="block text-[calc(11px*var(--ui-scale,1))] leading-[1.7] text-ink"><AutoText text={a.text} /></span>
                            <span className="block text-[calc(9px*var(--ui-scale,1))] text-ink3">{a.time}</span>
                          </li>
                        ))}
                        {(replyMap[m.id] ?? []).length > 3 ? (
                          <li>
                            <button
                              type="button"
                              data-replies-more={m.id}
                              aria-expanded={Boolean(allReplies[m.id])}
                              onClick={() => setAllReplies((o) => ({ ...o, [m.id]: !o[m.id] }))}
                              className="hit44 inline-flex items-center gap-1 rounded-full border border-line bg-surface2 px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                            >
                              {allReplies[m.id] ? th.showFewerReplies : moreLabel((replyMap[m.id] ?? []).length - 3)}
                            </button>
                          </li>
                        ) : null}
                      </ul>
                    ) : null}
                    {reactFor === i ? (
                      /* a popover above the message, so the panel never sits on the row's avatar or the bubble */
                      <div data-react-picker className="absolute bottom-full end-0 z-20 mb-1">
                        <EmojiPanel
                          labels={emojiLabels}
                          onPick={(c) => {
                            setAdded((a) => ({ ...a, [i]: [...(a[i] ?? []), c] }));
                            setReactFor(null);
                          }}
                          onClose={() => setReactFor(null)}
                        />
                      </div>
                    ) : null}
                  </div>
                  {m.mine && isGroup ? (
                    <span className="mt-auto w-7 flex-none">
                      {grouped ? null : (
                        <span className="grid h-7 w-7 place-items-center rounded-full border border-gold/45 bg-surface3 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldBright">{m.initials}</span>
                      )}
                    </span>
                  ) : null}
                </div>
              );
              }}
            />
            )}
            {fresh > 0 ? (
              <button
                type="button"
                onClick={() => toBottom(true)}
                className="sticky bottom-1 z-10 mx-auto flex items-center gap-1.5 rounded-full border border-gold/50 bg-surface2 px-3 py-1.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright shadow-pop"
              >
                <span className="rotate-90">
                  <Icon name="chevron" size={12} />
                </span>
                {th.newMessages} · <span className="font-en">{fresh}</span>
              </button>
            ) : null}
          </div>

          {target ? (
            <div className="mx-3 mb-2 flex items-start gap-2 rounded-[10px] border border-gold/40 bg-surface2 px-3 py-2">
              <span className="mt-0.5 h-6 w-0.5 flex-none rounded-full bg-gold" />
              <span className="flex min-w-0 flex-1 flex-col items-start">
                <b className="flex w-full min-w-0 items-baseline gap-1 text-start text-[calc(11px*var(--ui-scale,1))] font-bold text-goldBright">
                  <span className="flex-none">{th.replyTo}</span>
                  {handleByName[target.name] ? (
                    <Link to={'/u/' + handleByName[target.name]} className="min-w-0 truncate hover:underline">
                      {target.name}
                    </Link>
                  ) : (
                    <span className="min-w-0 truncate">{target.name}</span>
                  )}
                </b>
                <span className="w-full truncate text-start text-[calc(11px*var(--ui-scale,1))] text-ink2">{target.text}</span>
              </span>
              <button type="button" aria-label={th.closeReply} onClick={() => setReply(null)} className="grid h-6 w-6 flex-none place-items-center text-ink3">
                <Icon name="close" size={14} />
              </button>
            </div>
          ) : null}

          <div className="relative border-t border-line p-3">
            {picker ? (
              <div className="absolute inset-x-3 bottom-[64px] z-10">
                <EmojiPanel labels={emojiLabels} onPick={(c) => setDraft((d) => d + c)} onClose={() => setPicker(false)} />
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
                data-send-input
                maxLength={CAPS.message}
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
  );

  /* The messages list can show the open conversation in its second panel, so the desktop screen is never
     a large empty card next to the list. Same pane, same state; the standalone thread screen adds the shell. */
  if (embedded) {
    return (
      <>
        {pane}
        {toast ? <Toast text={toast} icon={toastIcon} /> : null}
      </>
    );
  }

  return (
    <Shell path="/messages" panes>
      <div className="flex flex-col gap-3 lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-stretch lg:gap-4">
        <div className="hidden lg:block lg:h-full lg:min-h-0">
          <Conversations />
        </div>

        {pane}
      </div>
      {toast ? <Toast text={toast} icon={toastIcon} /> : null}
    </Shell>
  );
}
