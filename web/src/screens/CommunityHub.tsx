import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon, type IconName } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { kidsMode } from '../lib/kidsPlan';
import { StoryFeed } from './StoryFeed';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';

/* 24 — /community/hub. سؤال اليوم، النقاش الأسبوعي، النوادي، وصندوق الاقتراحات،
   والشرائح فوق بتوديك للقسم بتاعها وبتفضل معلّمة عليه. */

type Tab = 'daily' | 'discuss' | 'clubs' | 'ideas' | 'fix' | 'stories';

/* «صحّح لي» sits on its own between the suggestions box and success stories: it is the tab where a member posts
   a line and the community answers what was good and what needs fixing. */
const TABS: Tab[] = ['daily', 'discuss', 'clubs', 'ideas', 'fix', 'stories'];
/* The tab labels and club names are plain text; the feed block is an object, so read those as strings. */
const text = (d: Record<string, unknown>, k: string): string => String(d[k] ?? '');

const CLUBS: { name: string; sub: string; icon: IconName }[] = [
  { name: 'club1', sub: 'club1sub', icon: 'book' },
  { name: 'club2', sub: 'club2sub', icon: 'headphones' },
  { name: 'club3', sub: 'club3sub', icon: 'pencil' },
];

export function CommunityHub({ embedded = false }: { embedded?: boolean } = {}) {
  const { t } = useI18n();
  const { s, acceptRules } = useStore();
  /* the rules gate: nothing is written here before they are read and accepted, and the acceptance is kept */
  const rulesAccepted = !!s.rulesAccepted?.hub;
  /* moderation is a mode of its own, and only a moderator sees the switch */
  const canModerate = s.role === 'moderator' || s.role === 'admin' || s.role === 'owner';
  const [modMode, setModMode] = useState(false);
  /* the kids plan reads the hub and writes nothing: no answer, no club join, no suggestion */
  const kids = kidsMode(s);
  const d = t.communityHub;
  const [tab, setTab] = useState<Tab>('daily');
  const [picked, setPicked] = useState<number | null>(null);
  const [joined, setJoined] = useState<Record<string, boolean>>({});
  const [idea, setIdea] = useState('');
  const [sent, setSent] = useState(false);
  const refs: Record<Tab, React.RefObject<HTMLDivElement | null>> = {
    daily: useRef<HTMLDivElement>(null),
    discuss: useRef<HTMLDivElement>(null),
    clubs: useRef<HTMLDivElement>(null),
    ideas: useRef<HTMLDivElement>(null),
    fix: useRef<HTMLDivElement>(null),
    stories: useRef<HTMLDivElement>(null),
  };

  const go = (k: Tab) => {
    setTab(k);
    refs[k].current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const options: string[] = [];

  const body = (
      <>
      <div className="flex flex-col gap-3">
        <header className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <Eyebrow ar="" en={d.kicker} />
          </div>
          <span className="text-end text-[calc(10.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.sub}</span>
        </header>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {TABS.map((k) => (
            <button
              key={k}
              type="button"
              data-tab={k}
              onClick={() => go(k)}
              className={
                'min-h-8 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                (tab === k ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line text-ink3')
              }
            >
              {text(d, 'tab_' + k)}
            </button>
          ))}
        </div>

        <div ref={refs.daily}>
          <section className="card flex flex-col gap-2.5 p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="m-0 text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.dailyTitle}</h2>
              {d.dailyQ ? <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{d.dailyLabel}</span> : null}
            </div>
            <p className="m-0 text-end text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.dailyQ || d.dailyEmpty}</p>
            <div className="flex flex-col gap-1.5">
              {options.map((o, i) => {
                const on = picked === i;
                return (
                  <button
                    key={o}
                    type="button"
                    data-opt={i}
                    disabled={kids}
                    onClick={kids ? undefined : () => setPicked(i)}
                    className={
                      'flex min-h-9 items-center gap-2 rounded-[8px] border px-3 text-start text-[calc(10.5px*var(--ui-scale,1))] disabled:cursor-not-allowed disabled:opacity-55 ' +
                      (on ? 'border-gold/50 bg-gold/10 text-ink' : 'border-line bg-surface2 text-ink2')
                    }
                  >
                    <span className={'flex-none text-[calc(10px*var(--ui-scale,1))] font-bold ' + (on ? 'text-goldBright' : 'text-ink3')}>
                      {i + 1}
                    </span>
                    <span className="flex-1">{o}</span>
                    {on ? (
                      <span className="flex-none text-goldBright">
                        <Icon name="check" size={11} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <span className="text-end text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{picked === null ? d.hint : d.chosen}</span>
          </section>
        </div>

        <div ref={refs.discuss} className="grid gap-3 md:grid-cols-2">
          <section className="card flex flex-col gap-2 p-3.5">
            <h2 className="m-0 text-end text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.discussTitle}</h2>
            <span className="text-end text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.discussLine || d.discussEmpty}</span>
            <div className="flex items-center justify-end gap-1.5">
              {d.day ? <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink2">{d.day}</span> : null}
              {d.time ? <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink2">{d.time}</span> : null}
            </div>
            <Link
              to="/rooms"
              className="flex h-8 items-center justify-center rounded-[9px] border border-gold/40 bg-gold/[0.08] text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
            >
              {t.rooms.open}
            </Link>
          </section>
          <section className="card flex flex-col gap-2 p-3.5">
            <h2 className="m-0 text-end text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.memberTitle}</h2>
            <span className="text-end text-[calc(10px*var(--ui-scale,1))] leading-[1.7] text-ink3">{d.memberLine}</span>
            <div className="flex items-center justify-end">
              <span className="rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-ink3">{d.memberChip}</span>
            </div>
          </section>
        </div>

        <div ref={refs.clubs}>
          <section className="card flex flex-col p-0">
            <h2 className="m-0 border-b border-line px-3.5 py-2.5 text-end text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.clubsTitle}</h2>
            {CLUBS.map((c, i) => {
              const on = !!joined[c.name];
              return (
                <div
                  key={c.name}
                  className={'flex items-center gap-2.5 px-3.5 py-2.5 ' + (i ? 'border-t border-line' : '')}
                >
                  <span className="flex-none text-ink3">
                    <Icon name="arrowUpRight" size={12} />
                  </span>
                  <button
                    type="button"
                    data-club={c.name}
                    aria-label={(on ? d.joined : d.join) + ': ' + c.name}
                    disabled={kids}
                    onClick={kids ? undefined : () => setJoined((p) => ({ ...p, [c.name]: !p[c.name] }))}
                    className={
                      'min-h-7 flex-none rounded-full border px-2.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold disabled:cursor-not-allowed disabled:opacity-55 ' +
                      (on ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line text-ink2')
                    }
                  >
                    {on ? d.joined : d.join}
                  </button>
                  <div className="min-w-0 flex-1 text-end">
                    <b className="block text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{text(d, c.name)}</b>
                    <span className="mt-0.5 block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{text(d, c.sub)}</span>
                  </div>
                  <span className="flex-none text-ink3">
                    <Icon name={c.icon} size={13} />
                  </span>
                </div>
              );
            })}
          </section>
        </div>

        <div ref={refs.ideas}>
          <section className="card flex flex-col gap-2 p-3.5">
            <h2 className="m-0 text-end text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.ideasTitle}</h2>
            <span className="text-end text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.ideasSub}</span>
            {kids ? (
              <p className="m-0 text-end text-[calc(10px*var(--ui-scale,1))] leading-[1.85] text-ink2">{t.kidsSafe.allowed}</p>
            ) : !rulesAccepted ? (
              <div className="flex flex-col gap-2" data-rules-gate="1">
                <b className="text-end text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{t.rulesGate.title}</b>
                <span className="text-end text-[calc(10px*var(--ui-scale,1))] text-ink3">{t.rulesGate.note}</span>
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                  {t.joinSteps.rules.map((r, i) => (
                    <li key={r} className="flex items-start gap-2 rounded-[10px] border border-line bg-surface2 px-3 py-2 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink2">
                      <span className="mt-0.5 grid h-4 w-4 flex-none place-items-center rounded-full border border-line text-[calc(9px*var(--ui-scale,1))] font-bold text-ink3">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 text-end">{r}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  data-accept-rules="1"
                  onClick={() => acceptRules('hub')}
                  className="h-10 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
                >
                  {t.rulesGate.accept}
                </button>
              </div>
            ) : (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!idea.trim()) return;
                setIdea('');
                setSent(true);
              }}
            >
              <button
                type="submit"
                className="min-h-9 flex-none rounded-[8px] bg-goldgrad px-3.5 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldInk"
              >
                {d.send}
              </button>
              <input
                value={idea}
                onChange={(e) => {
                  setIdea(e.target.value);
                  setSent(false);
                }}
                placeholder={d.ideasPlaceholder}
                aria-label={d.ideasPlaceholder}
                className="h-9 min-w-0 flex-1 rounded-[8px] border border-line bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3/70"
              />
            </form>
            )}
            {sent ? <span className="text-end text-[calc(9.5px*var(--ui-scale,1))] text-goldBright">{d.thanks}</span> : null}
          </section>
        </div>

        <div ref={refs.fix}>
          {canModerate ? (
            <div className="mb-2 flex items-center justify-start gap-2">
              <button
                type="button"
                data-mod-toggle="1"
                aria-pressed={modMode}
                onClick={() => setModMode((v) => !v)}
                className={
                  'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                  (modMode ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line bg-surface2 text-ink')
                }
              >
                <Icon name="shield" size={12} />
                <span>{modMode ? t.moderation.on : t.moderation.title}</span>
              </button>
            </div>
          ) : null}
          <StoryFeed locked={!rulesAccepted} modMode={modMode} />
        </div>

        <div ref={refs.stories}>
          <section className="card flex flex-col gap-1 p-3.5">
            <h2 className="m-0 text-end text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.storiesTitle}</h2>
            <span className="text-end text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.storiesEmpty}</span>
          </section>
        </div>
      </div>
      <NextSteps
        rows={[
            { to: '/communities', icon: 'users', label: t.communities.title },
            { to: '/messages', icon: 'message', label: t.messages.title },
            { to: '/profile', icon: 'user', label: t.profile.title },
        ]}
      />
      </>
  );
  if (embedded) return body;
  return (
    <Shell
      path="/community/hub"
      head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{d.title}</h1>}
    >
      {body}
    </Shell>
  );
}
