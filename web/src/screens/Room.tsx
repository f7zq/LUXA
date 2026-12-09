import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { InviteDialog } from '../ui/InviteDialog';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { handleOf } from '../content/members';
import { useFocusTrap } from '../ui/FocusTrap';
import { useStored } from '../lib/useStored';

type Line = { id: string; from: string; text: string; time: string };

/* Small inline glyphs: the shared icon set has no mic, phone or send shape, and the room controls need those. */
function Glyph({ name, size = 20 }: { name: 'mic' | 'micOff' | 'phoneOff' | 'send'; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (name === 'mic' || name === 'micOff') {
    return (
      <svg {...common} aria-hidden="true">
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
        {name === 'micOff' ? <path d="M4 4l16 16" /> : null}
      </svg>
    );
  }
  if (name === 'phoneOff') {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M6.5 3.5l3 3-1.6 2.4a12 12 0 0 0 5.2 5.2l2.4-1.6 3 3-1.4 2.2c-.6 1-1.9 1.4-3 1A16.5 16.5 0 0 1 3.3 8.1c-.4-1.1 0-2.4 1-3l2.2-1.6z" />
        <path d="M3 3l18 18" />
      </svg>
    );
  }
  return (
    <svg {...common} aria-hidden="true">
      <path d="M4 12l16-8-6 16-3.2-6.2L4 12z" />
    </svg>
  );
}

/* One voice room, drawn as a single screen: the room column and the chat share the height under the app bar and
   nothing on the page scrolls except the chat itself. Sending a line adds it on this device, which is all a
   build without a server can honestly do. */
export function Room() {
  const { t, lang } = useI18n();
  const { s } = useStore();
  const r = t.room;
  const { id } = useParams();
  /* A room made on this device lives in its own key, so the screen looks in both lists before saying a room
     does not exist. */
  const [made] = useStored<{ id: string; name: string }[]>('luxa-made-rooms', []);
  const room = t.rooms.list.find((x) => x.id === id);
  const own = room ? null : made.find((x) => x.id === id) ?? null;

  const [lines, setLines] = useState<Line[]>(() => t.room.chat.map((c) => ({ ...c })));
  const [draft, setDraft] = useState('');
  const [invite, setInvite] = useState(false);
  const [mic, setMic] = useState(true);
  const [people, setPeople] = useState(false);
  /* The listeners list opens over the room, so the keyboard stays in it until it closes. */
  const trap = useFocusTrap(people, () => setPeople(false));
  const box = useRef<HTMLDivElement | null>(null);
  const eye = useRef<HTMLSpanElement | null>(null);

  /* only the chat scrolls to the newest line; the page itself never moves */
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);

  /* the viewers panel closes on Escape or a click anywhere outside it */
  useEffect(() => {
    if (!people) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPeople(false);
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (eye.current?.contains(target) || target.closest('[data-viewers]'))) return;
      setPeople(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [people]);

  if (!room && own) {
    return (
      <Shell path="/rooms">
        <div className="flex flex-col gap-3">
          <h1 className="m-0 text-title font-bold leading-[1.3] text-ink">{own.name}</h1>
          <p className="m-0 text-meta text-ink3">{r.ownNote}</p>
          <Link to="/rooms" className="tap24 self-start text-sm2 font-semibold text-goldBright">
            {r.back}
          </Link>
        </div>
      </Shell>
    );
  }
  if (!room) {
    return (
      <Shell path="/rooms">
        <div className="flex flex-col gap-3">
          <p className="m-0 text-meta text-ink3">{r.missing}</p>
          <Link to="/rooms" className="text-sm2 font-semibold text-goldBright">
            {r.back}
          </Link>
        </div>
      </Shell>
    );
  }

  const listeners: readonly string[] = room.listeners;
  /* A seat is a speaker's place, and the member holds one only in a room whose speakers name them. Without a
     seat there is nothing to speak into, so the room gives them the chat and keeps the microphone off the row
     entirely rather than showing a control that could not work. */
  const seated = room.speakers.includes('you');
  const selfName = s.profile.name || s.profile.firstName || r.you;
  const selfInitials = (s.profile.firstName || s.profile.name || r.you).slice(0, 1);
  const name = (key: string) => (key === 'you' ? selfName : (t.members[key as keyof typeof t.members]?.name ?? key));
  const initials = (key: string) => (key === 'you' ? selfInitials : (t.members[key as keyof typeof t.members]?.initials ?? ''));
  const clock = () => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date());

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setLines((s) => [...s, { id: 'me' + s.length, from: 'you', text, time: clock() }]);
    setDraft('');
  };

  return (
    <Shell path="/rooms" panes>
      {/* one fixed screen: the height under the app bar, nothing scrolls but the chat */}
      <div className="flex h-[calc(100dvh-140px)] flex-col overflow-hidden pt-4 lg:h-full lg:min-h-0 lg:pt-0">
        <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)] lg:grid-rows-1">
          {/* the room: one card that holds the header, the stage, the facts and the controls */}
          <div className="flex min-h-0 flex-col">
            <section className="card relative flex min-h-0 flex-col p-3 lg:flex-1 lg:justify-between lg:p-3.5">
              <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(130%_100%_at_50%_-30%,rgba(212,175,55,0.12),transparent_62%)]" />

              <div className="relative grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1 lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-2">
                <h1 className="col-span-3 col-start-1 row-start-1 m-0 min-w-0 truncate text-[calc(15px*var(--ui-scale,1))] font-bold leading-tight text-ink lg:order-1 lg:flex-none lg:text-[calc(14px*var(--ui-scale,1))]">{room.name}</h1>
                <span className="col-start-1 row-start-2 min-w-0 truncate text-[calc(10.5px*var(--ui-scale,1))] leading-tight text-ink3 lg:order-2 lg:min-w-0 lg:flex-1 lg:text-[calc(10px*var(--ui-scale,1))]">{room.topic}</span>
                <span className="col-start-2 row-start-2 inline-flex flex-none items-center gap-1.5 rounded-full border border-gold/40 bg-gold/[0.08] px-1.5 py-1 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright lg:order-3">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-goldBright opacity-70" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-goldBright" />
                    </span>
                    {t.rooms.live} · {room.speakers.length + listeners.length}
                  </span>
                  <span ref={eye} className="col-start-3 row-start-2 inline-flex lg:order-4">
                    <button
                      type="button"
                      onClick={() => setPeople((v) => !v)}
                      aria-haspopup="dialog"
                      aria-expanded={people}
                      aria-label={r.listenersTitle}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface2 px-2 py-1 text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2"
                    >
                      <Icon name="eye" size={13} />
                      {listeners.length}
                    </button>
                  </span>
                  {people ? (
                      <div
                        ref={trap}
                        data-viewers
                        role="dialog"
                        aria-label={r.listenersTitle}
                        className="absolute start-0 top-full z-30 mt-2 w-[min(340px,100%)] rounded-[14px] border border-line bg-surface2 p-4 shadow-pop"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">
                            {r.listenersTitle} · {listeners.length}
                          </b>
                          <button
                            type="button"
                            onClick={() => setPeople(false)}
                            aria-label={t.invite.close}
                            className="grid h-6 w-6 place-items-center rounded-full border border-line text-ink3"
                          >
                            <Icon name="close" size={12} />
                          </button>
                        </div>
                        {listeners.length === 0 ? (
                          <p className="m-0 mt-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{r.noListeners}</p>
                        ) : (
                          <ul className="m-0 mt-3.5 grid list-none grid-cols-4 gap-x-2 gap-y-4 p-0">
                            {listeners.map((key) => {
                              const href = key === 'you' ? '' : handleOf(key);
                              const body = (
                                <>
                                  <span className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink2">
                                    {initials(key)}
                                  </span>
                                  <span className="w-full break-words text-center text-[calc(10.5px*var(--ui-scale,1))] leading-[1.5] text-ink3">
                                    {name(key).split(' ')[0]}
                                  </span>
                                </>
                              );
                              return (
                                <li key={key} className="flex flex-col items-center gap-1">
                                  {href ? (
                                    <Link to={'/u/' + href} aria-label={name(key)} className="flex flex-col items-center gap-1">
                                      {body}
                                    </Link>
                                  ) : (
                                    body
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    ) : null}
              </div>

              {/* the stage takes the room card's middle and holds the speakers */}
              <div className="relative flex min-h-0 flex-1 flex-col justify-center py-2 lg:max-h-[55vh] lg:py-4">
                <span className="mb-2 hidden text-[calc(10px*var(--ui-scale,1))] font-semibold tracking-wide text-ink3 lg:block lg:text-[calc(10.5px*var(--ui-scale,1))]">
                  {r.speakersLabel}
                </span>
                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 lg:justify-evenly lg:gap-x-4">
                  {room.speakers.map((key) => {
                      const href = key === 'you' ? '' : handleOf(key);
                      const body = (
                        <>
                          <span className="stage-avatar relative grid place-items-center rounded-full border border-gold/35 bg-gradient-to-b from-[#221d16] to-[#141210] font-bold text-goldBright shadow-[0_0_0_5px_rgba(212,175,55,0.06)] lg:shadow-[0_0_0_7px_rgba(212,175,55,0.07)]">
                            {initials(key)}
                            <span
                              className={
                                'absolute -bottom-1 end-0 grid h-5 w-5 place-items-center rounded-full border bg-[#12100e] lg:h-7 lg:w-7 ' +
                                (key === 'you' && !mic ? 'border-line text-ink3' : 'border-gold/50 text-goldBright')
                              }
                            >
                              <Glyph name={key === 'you' && !mic ? 'micOff' : 'mic'} size={13} />
                            </span>
                          </span>
                          <span className="stage-name w-full break-words text-center font-semibold leading-[1.5] text-ink">{name(key)}</span>
                        </>
                      );
                      return (
                        <div key={key} className="flex w-[96px] flex-col items-center gap-1.5 lg:w-[124px] lg:gap-2.5">
                          {href ? (
                            <Link to={'/u/' + href} aria-label={name(key)} className="flex w-full flex-col items-center gap-1.5 lg:gap-2.5">
                              {body}
                            </Link>
                          ) : (
                            body
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>

              <div className="relative hidden flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-3 text-[calc(10.5px*var(--ui-scale,1))] text-ink3 lg:flex">
                <span>
                  <span className="text-ink2">{r.host}: </span>
                  {name(room.speakers[0])}
                </span>
                {room.when ? (
                  <span>
                    <span className="text-ink2">{r.started}: </span>
                    {room.when}
                  </span>
                ) : null}
                <span className="min-w-0 truncate">
                  <span className="text-ink2">{r.topicLabel}: </span>
                  {room.topic}
                </span>
              </div>

              {/* one row of round controls, at the card's foot */}
              <div className="relative mt-3 flex flex-none items-center justify-center gap-2.5 border-t border-line pt-3">
                {seated ? (
                  <button
                    type="button"
                    onClick={() => setMic((v) => !v)}
                    aria-pressed={mic}
                    aria-label={mic ? r.micOn : r.micOff}
                    title={mic ? r.micOn : r.micOff}
                    className={
                      'grid h-11 w-11 place-items-center rounded-full border lg:h-12 lg:w-12 ' +
                      (mic ? 'border-gold/45 bg-gold/[0.1] text-goldBright' : 'border-line bg-surface2 text-ink3')
                    }
                  >
                    <Glyph name={mic ? 'mic' : 'micOff'} />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setInvite(true)}
                  aria-label={t.invite.title}
                  title={t.invite.title}
                  className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface2 text-ink2 lg:h-12 lg:w-12"
                >
                  <Icon name="plus" size={18} />
                </button>
                <Link
                  to="/rooms"
                  aria-label={r.leave}
                  title={r.leave}
                  className="grid h-11 w-11 place-items-center rounded-full border border-danger/50 bg-danger/10 text-danger lg:h-12 lg:w-12"
                >
                  <Glyph name="phoneOff" />
                </Link>
              </div>
            </section>
          </div>

          {/* the chat fills whatever height is left and scrolls inside itself */}
          <section className="card flex min-h-0 flex-col overflow-hidden p-0">
            <header className="flex flex-none items-center justify-between gap-2 border-b border-line px-3 py-2.5">
              <h2 className="m-0 text-[calc(11px*var(--ui-scale,1))] font-bold text-ink">{r.chatTitle}</h2>
              <span className="rounded-full border border-line bg-surface2 px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
                {lines.length}
              </span>
            </header>
            <div ref={box} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3">
              {lines.length === 0 ? (
                <div className="grid flex-1 place-items-center px-4 text-center">
                  <p className="m-0 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">{r.chatEmpty}</p>
                </div>
              ) : (
                <div className="mt-auto flex flex-col gap-2.5">
                  {lines.map((l) => (
                    <div key={l.id} className={l.from === 'you' ? 'flex justify-end' : 'flex justify-start'}>
                      <div
                        className={
                          'max-w-[85%] rounded-2xl border px-3 py-2 ' +
                          (l.from === 'you' ? 'border-gold/35 bg-gold/[0.08]' : 'border-line bg-surface2')
                        }
                      >
                        <div className="flex items-baseline justify-between gap-3">
                          <b className={'text-[calc(10px*var(--ui-scale,1))] font-bold ' + (l.from === 'you' ? 'text-goldBright' : 'text-ink2')}>
                            {l.from === 'you' ? r.you : name(l.from)}
                          </b>
                          <span className="text-[calc(9px*var(--ui-scale,1))] text-ink3">{l.time}</span>
                        </div>
                        <p className="m-0 mt-1 text-[calc(11px*var(--ui-scale,1))] leading-[1.85] text-ink3">{l.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="flex-none border-t border-line p-2.5"
            >
              <div className="flex items-center gap-2 rounded-full border border-line bg-surface2 ps-3 pe-1.5 py-1.5">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={r.sendPlaceholder}
                  aria-label={r.sendPlaceholder}
                  className="h-8 min-w-0 flex-1 border-0 bg-transparent text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none"
                />
                <button
                  type="submit"
                  aria-label={r.send}
                  title={r.send}
                  className="grid h-8 w-8 flex-none place-items-center rounded-full border border-gold/45 bg-gold/[0.1] text-goldBright"
                >
                  <Glyph name="send" size={16} />
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>

      {invite ? (
        <InviteDialog
          open
          heading={t.invite.voiceHeading}
          link={`${window.location.origin}/rooms/${room.id}`}
          onClose={() => setInvite(false)}
        />
      ) : null}
    </Shell>
  );
}
