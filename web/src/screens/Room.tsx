import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { InviteDialog } from '../ui/InviteDialog';
import { useI18n } from '../i18n';

type Line = { id: string; from: string; text: string };

/* One voice room. The chat opens on the newest line and follows anything new; sending adds the line to the
   conversation on this device, which is all a build without a server can honestly do. */
export function Room() {
  const { t } = useI18n();
  const r = t.room;
  const { id } = useParams();
  const room = t.rooms.list.find((x) => x.id === id);

  const [lines, setLines] = useState<Line[]>(() => t.room.chat.map((c) => ({ ...c })));
  const [draft, setDraft] = useState('');
  const [invite, setInvite] = useState(false);
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(false);
  const end = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [lines.length]);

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

  const name = (key: string) => t.members[key as keyof typeof t.members]?.name ?? key;
  const initials = (key: string) => t.members[key as keyof typeof t.members]?.initials ?? '';

  return (
    <Shell path="/rooms" panes>
      <div className="flex min-h-0 flex-col gap-2.5 lg:h-full">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to="/rooms" className="text-[10px] text-ink3 underline-offset-4 hover:underline">
              {r.back}
            </Link>
            <h1 className="m-0 mt-1 text-title font-bold text-ink">{room.name}</h1>
            <span className="text-[10.5px] text-ink3">{room.topic}</span>
          </div>
          <button
            type="button"
            onClick={() => setInvite(true)}
            className="h-9 flex-none rounded-full border border-gold/45 bg-gold/[0.08] px-4 text-[11px] font-semibold text-goldBright"
          >
            {t.invite.title}
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
          <div className="flex min-h-0 flex-col gap-2.5 lg:h-full">
            <section className="card p-3 lg:flex lg:min-h-0 lg:flex-[1.15] lg:flex-col">
              <h2 className="m-0 text-[11px] font-bold text-ink">{r.speakersTitle}</h2>
              <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-3 lg:content-center lg:gap-2.5">
                {room.speakers.map((key) => (
                  <li
                    key={key}
                    className="flex items-center gap-2 rounded-[10px] border border-gold/35 bg-gold/[0.06] px-2.5 py-1.5 lg:flex-col lg:justify-center lg:gap-2 lg:px-3 lg:py-6"
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-gold/40 text-[10px] font-bold text-goldBright lg:h-14 lg:w-14 lg:text-[15px]">
                      {initials(key)}
                    </span>
                    <span className="text-[11px] font-semibold text-ink lg:text-[13.5px]">{name(key)}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card p-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
              <h2 className="m-0 text-[11px] font-bold text-ink">{r.listenersTitle}</h2>
              <ul className="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0 lg:content-center">
                {room.listeners.map((key) => (
                  <li
                    key={key}
                    className="flex items-center gap-1.5 rounded-full border border-line bg-surface2 px-2 py-1"
                  >
                    <span className="grid h-5 w-5 place-items-center rounded-full border border-line text-[8.5px] font-bold text-ink3">
                      {initials(key)}
                    </span>
                    <span className="text-[10px] text-ink2">{name(key)}</span>
                  </li>
                ))}
              </ul>
            </section>

            <div className="flex items-center gap-1.5 lg:mt-auto">
              <button
                type="button"
                onClick={() => setMic((v) => !v)}
                aria-pressed={mic}
                className={
                  'h-9 flex-1 rounded-[9px] border text-[10.5px] font-semibold ' +
                  (mic ? 'border-gold/45 bg-gold/[0.08] text-goldBright' : 'border-line text-ink3')
                }
              >
                {mic ? r.micOn : r.micOff}
              </button>
              <button
                type="button"
                onClick={() => setCamera((v) => !v)}
                aria-pressed={camera}
                className={
                  'h-9 flex-1 rounded-[9px] border text-[10.5px] font-semibold ' +
                  (camera ? 'border-gold/45 bg-gold/[0.08] text-goldBright' : 'border-line text-ink3')
                }
              >
                {camera ? r.cameraOn : r.cameraOff}
              </button>
              <Link
                to="/rooms"
                className="flex h-9 flex-1 items-center justify-center rounded-[9px] border border-line text-[10.5px] font-semibold text-ink2"
              >
                {r.leave}
              </Link>
            </div>
          </div>

          <section className="card flex min-h-0 flex-col overflow-hidden p-0">
            <h2 className="m-0 border-b border-line px-3 py-2 text-[11px] font-bold text-ink">{r.chatTitle}</h2>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-2.5">
              {/* the stack is pushed to the bottom so the chat reads as open on the newest line */}
              <div className="mt-auto flex flex-col gap-2">
              {lines.length === 0 ? <p className="m-0 text-[10.5px] text-ink3">{r.chatEmpty}</p> : null}
              {lines.map((l) => (
                <div key={l.id} className="flex items-start gap-2">
                  <span className="grid h-6 w-6 flex-none place-items-center rounded-full border border-line bg-surface2 text-[9px] font-bold text-goldBright">
                    {l.from === 'you' ? r.you.slice(0, 1) : initials(l.from)}
                  </span>
                  <div className="min-w-0">
                    <b className="block text-[10px] font-bold text-ink2">{l.from === 'you' ? r.you : name(l.from)}</b>
                    <span className="block text-[10.5px] leading-[1.8] text-ink3">{l.text}</span>
                  </div>
                </div>
              ))}
              </div>
              <div ref={end} />
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = draft.trim();
                if (!text) return;
                setLines((s) => [...s, { id: 'me' + s.length, from: 'you', text }]);
                setDraft('');
              }}
              className="flex items-center gap-1.5 border-t border-line p-2"
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={r.sendPlaceholder}
                aria-label={r.sendPlaceholder}
                className="h-9 min-w-0 flex-1 rounded-[9px] border border-line bg-surface2 px-2.5 text-[11px] text-ink"
              />
              <button
                type="submit"
                className="h-9 flex-none rounded-[9px] border border-gold/45 bg-gold/[0.08] px-3 text-[10.5px] font-semibold text-goldBright"
              >
                {r.send}
              </button>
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
