import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { InviteDialog } from '../ui/InviteDialog';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';

type Line = { id: string; from: string; text: string; time: string };

/* Small inline glyphs: the shared icon set has no mic, camera, phone or send shape, and the room controls need
   exactly those four. */
function Glyph({ name, size = 20 }: { name: 'mic' | 'micOff' | 'camera' | 'cameraOff' | 'phoneOff' | 'send'; size?: number }) {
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
  if (name === 'camera' || name === 'cameraOff') {
    return (
      <svg {...common} aria-hidden="true">
        <rect x="3" y="6.5" width="12" height="11" rx="3" />
        <path d="M15 11l6-3.5v9L15 13" />
        {name === 'cameraOff' ? <path d="M4 4l16 16" /> : null}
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

/* One voice room. The chat opens on the newest line and follows anything new; sending adds the line to the
   conversation on this device, which is all a build without a server can honestly do. */
export function Room() {
  const { t, lang } = useI18n();
  const r = t.room;
  const { id } = useParams();
  const room = t.rooms.list.find((x) => x.id === id);

  const [lines, setLines] = useState<Line[]>(() => t.room.chat.map((c) => ({ ...c })));
  const [draft, setDraft] = useState('');
  const [invite, setInvite] = useState(false);
  const [mic, setMic] = useState(true);
  const [people, setPeople] = useState(false);
  const eye = useRef<HTMLSpanElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);

  /* only the chat scrolls to the newest line; scrolling the window would push the room header off screen */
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

  /* the room always opens at the top of the page, not wherever the chat pushed it */
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
  const name = (key: string) => t.members[key as keyof typeof t.members]?.name ?? key;
  const initials = (key: string) => t.members[key as keyof typeof t.members]?.initials ?? '';
  const clock = () => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date());

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setLines((s) => [...s, { id: 'me' + s.length, from: 'you', text, time: clock() }]);
    setDraft('');
  };

  return (
    <Shell path="/rooms" panes>
      <div className="flex flex-col gap-3 pt-4 lg:pt-1">
        {/* the room header: name, topic, live chip with the real head count, and the two actions */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="m-0 text-title font-bold text-ink">{room.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-ink3">{room.topic}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/[0.08] px-2.5 py-1 text-[10px] font-semibold text-goldBright">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-goldBright opacity-70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-goldBright" />
                </span>
                {t.rooms.live} · {room.speakers.length + room.listeners.length}
              </span>
              <span ref={eye} className="relative inline-flex">
                <button
                  type="button"
                  onClick={() => setPeople((v) => !v)}
                  aria-haspopup="dialog"
                  aria-expanded={people}
                  aria-label={r.listenersTitle}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface2 px-2.5 py-1 text-[10px] font-semibold text-ink2"
                >
                  <Icon name="eye" size={13} />
                  {listeners.length}
                </button>
                {people ? (
                  <div
                    data-viewers
                    role="dialog"
                    aria-label={r.listenersTitle}
                    className="absolute start-0 top-full z-30 mt-2 w-[340px] rounded-[14px] border border-line bg-surface2 p-4 shadow-pop"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <b className="text-[12px] font-bold text-ink">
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
                      <p className="m-0 mt-2 text-[10.5px] leading-[1.8] text-ink3">{r.noListeners}</p>
                    ) : (
                      <ul className="m-0 mt-3.5 grid list-none grid-cols-4 gap-x-2 gap-y-4 p-0">
                        {listeners.map((key) => (
                          <li key={key} className="flex flex-col items-center gap-1">
                            <span className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-[11.5px] font-bold text-ink2">
                              {initials(key)}
                            </span>
                            <span className="w-full break-words text-center text-[10.5px] leading-[1.5] text-ink3">
                              {name(key).split(' ')[0]}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}
              </span>
            </div>
          </div>
          <div className="flex flex-none items-center gap-2">
            <button
              type="button"
              onClick={() => setInvite(true)}
              className="h-9 rounded-full border border-gold/45 bg-gold/[0.08] px-4 text-[11px] font-semibold text-goldBright"
            >
              {t.invite.title}
            </button>
            <Link
              to="/rooms"
              className="grid h-9 place-items-center rounded-full border border-line px-4 text-[11px] font-semibold text-ink2"
            >
              {r.back}
            </Link>
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] lg:items-stretch">
          <div className="flex min-w-0 flex-col gap-3 lg:h-full">
            {/* the stage: the speakers, each with a mic badge on the edge of the circle */}
            <section className="card relative overflow-hidden p-4 lg:flex lg:flex-1 lg:flex-col">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(130%_100%_at_50%_-30%,rgba(212,175,55,0.12),transparent_62%)]" />
              <div className="relative flex w-full flex-wrap items-start justify-center gap-x-6 gap-y-4 lg:flex-1 lg:content-center lg:items-center">
                {room.speakers.map((key) => (
                  <div key={key} className="flex w-[112px] flex-col items-center gap-2">
                    <span className="relative grid h-[76px] w-[76px] place-items-center rounded-full border border-gold/35 bg-gradient-to-b from-[#221d16] to-[#141210] text-[19px] font-bold text-goldBright shadow-[0_0_0_6px_rgba(212,175,55,0.06)]">
                      {initials(key)}
                      <span className="absolute -bottom-1 end-0 grid h-6 w-6 place-items-center rounded-full border border-gold/50 bg-[#12100e] text-goldBright">
                        <Glyph name="mic" size={12} />
                      </span>
                    </span>
                    <span className="w-full break-words text-center text-[11.5px] font-semibold leading-[1.6] text-ink">{name(key)}</span>
                  </div>
                ))}
              </div>
              <div className="relative mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-3 text-[10.5px] text-ink3">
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
                <span>
                  <span className="text-ink2">{r.topicLabel}: </span>
                  {room.topic}
                </span>
              </div>
            </section>

            {/* one row of round controls, at the foot of the stage column */}
            <div className="flex items-center justify-center gap-2.5 lg:mt-auto">
              <button
                type="button"
                onClick={() => setMic((v) => !v)}
                aria-pressed={mic}
                aria-label={mic ? r.micOn : r.micOff}
                title={mic ? r.micOn : r.micOff}
                className={
                  'grid h-12 w-12 place-items-center rounded-full border ' +
                  (mic ? 'border-gold/45 bg-gold/[0.1] text-goldBright' : 'border-line bg-surface2 text-ink3')
                }
              >
                <Glyph name={mic ? 'mic' : 'micOff'} />
              </button>
              <button
                type="button"
                onClick={() => setInvite(true)}
                aria-label={t.invite.title}
                title={t.invite.title}
                className="grid h-12 w-12 place-items-center rounded-full border border-line bg-surface2 text-ink2"
              >
                <Icon name="plus" size={18} />
              </button>
              <Link
                to="/rooms"
                aria-label={r.leave}
                title={r.leave}
                className="grid h-12 w-12 place-items-center rounded-full border border-[#e05a4e]/50 bg-[#e05a4e]/10 text-[#f08a80]"
              >
                <Glyph name="phoneOff" />
              </Link>
            </div>
          </div>

          {/* the written chat: opens on the newest line, follows new ones, and sends from the box below */}
          <section className="card flex min-h-0 flex-col overflow-hidden p-0 lg:min-h-[420px]">
            <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
              <h2 className="m-0 text-[11px] font-bold text-ink">{r.chatTitle}</h2>
              <span className="rounded-full border border-line bg-surface2 px-2 py-0.5 text-[9.5px] font-semibold text-ink3">
                {lines.length}
              </span>
            </header>
            <div ref={box} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3">
              {lines.length === 0 ? (
                <div className="grid flex-1 place-items-center px-4 text-center">
                  <p className="m-0 text-[11px] leading-[1.9] text-ink3">{r.chatEmpty}</p>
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
                          <b className={'text-[10px] font-bold ' + (l.from === 'you' ? 'text-goldBright' : 'text-ink2')}>
                            {l.from === 'you' ? r.you : name(l.from)}
                          </b>
                          <span className="text-[9px] text-ink3">{l.time}</span>
                        </div>
                        <p className="m-0 mt-1 text-[11px] leading-[1.85] text-ink3">{l.text}</p>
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
              className="border-t border-line p-2.5"
            >
              <div className="flex items-center gap-2 rounded-full border border-line bg-surface2 ps-3 pe-1.5 py-1.5">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={r.sendPlaceholder}
                  aria-label={r.sendPlaceholder}
                  className="h-8 min-w-0 flex-1 border-0 bg-transparent text-[11.5px] text-ink outline-none"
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
