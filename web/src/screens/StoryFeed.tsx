import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { LatinText } from '../ui/Latin';
import { MentionField, MentionText } from '../ui/Mention';
import { startWithMention } from '../lib/mentions';
import { handleOf } from '../content/members';
import { useStore } from '../store';
import { initialsOf } from '../lib/initials';
import { kidsMode } from '../lib/kidsPlan';

/* «صحّح لي» — the community hub tab where a member posts a line of their own and the others answer in the two
   ways that help: what was good about it, and what needs fixing. The encouragement counter sits on the post
   itself. Text only; the sample authors are the only other people here and everything the reader writes stays
   in this browser. */

type Bi = { ar: string; en: string };
type Sample = { id: string; author: Bi; initials: Bi; when: Bi; body: string; note: Bi; member?: string };
/** One post as the screen draws it, whoever wrote it. A member's post carries the member key so the name and the
    initials above it open that member's page; what the reader posts locally has no member behind it. */
type StoryRow = { id: string; author: string; initials: string; body: string; note: string; at: string; when: string; member?: string };
type SampleNote = { id: string; author: Bi; initials: Bi; text: Bi; at: string; member?: string };
/** One answer as the screen draws it, whether a member wrote it or the reader did. */
type FeedRow = { id: string; author: string; initials: string; text: string; at: string; member?: string };

const SAMPLES: Sample[] = [
  {
    id: 'story-1',
    member: 'yousef',
    author: { ar: 'يوسف كامل', en: 'Yousef Kamel' },
    initials: { ar: 'ي', en: 'YK' },
    when: { ar: 'قبل ساعتين', en: '2 hours ago' },
    body: 'I have went to the market yesterday and buyed three apples.',
    note: { ar: 'ذهبتُ إلى السوق أمس واشتريتُ ثلاث تفاحات.', en: 'I went to the market yesterday and bought three apples.' },
  },
  {
    id: 'story-2',
    member: 'nourhan',
    author: { ar: 'نورهان سعيد', en: 'Nourhan Saeed' },
    initials: { ar: 'ن', en: 'NS' },
    when: { ar: 'قبل ٥ ساعات', en: '5 hours ago' },
    body: 'She don’t like coffee, but she drink tea every morning.',
    note: { ar: 'هي لا تحب القهوة، لكنها تشرب الشاي كل صباح.', en: 'She does not like coffee, but she drinks tea every morning.' },
  },
];

const SAMPLE_FEEDBACK: Record<string, { good: SampleNote[]; fix: SampleNote[] }> = {
  'story-1': {
    good: [
      { id: 'f1', member: 'salma', author: { ar: 'سلوى عبد الرحمن', en: 'Salwa Abdel Rahman' }, initials: { ar: 'س', en: 'SA' }, text: { ar: 'الترتيب واضح والفكرة وصلت من القراءة الأولى.', en: 'The order is clear and the idea lands on the first read.' }, at: '' },
      { id: 'f2', member: 'karim', author: { ar: 'كريم فؤاد', en: 'Karim Fouad' }, initials: { ar: 'ك', en: 'KF' }, text: { ar: 'جيد أنك كتبت التفاصيل: السوق وعدد التفاح.', en: 'Nice that you added details: the market and the number of apples.' }, at: '' },
    ],
    fix: [
      { id: 'f3', member: 'mariam', author: { ar: 'مريم الجندي', en: 'Mariam El Gendy' }, initials: { ar: 'م', en: 'MG' }, text: { ar: 'بعد have نستخدم التصريف الثالث: gone لا went.', en: 'After "have" we use the third form: gone, not went.' }, at: '' },
      { id: 'f4', member: 'mariam', author: { ar: 'مريم الجندي', en: 'Mariam El Gendy' }, initials: { ar: 'م', en: 'MG' }, text: { ar: 'buyed ليست كلمة؛ ماضي buy هو bought.', en: '"buyed" is not a word: the past of buy is bought.' }, at: '' },
    ],
  },
  'story-2': {
    good: [{ id: 'f5', member: 'yousef', author: { ar: 'يوسف كامل', en: 'Yousef Kamel' }, initials: { ar: 'ي', en: 'YK' }, text: { ar: 'الربط بـ but طبيعي جدًا هنا.', en: 'The link with "but" is very natural here.' }, at: '' }],
    fix: [{ id: 'f6', member: 'salma', author: { ar: 'سلوى عبد الرحمن', en: 'Salwa Abdel Rahman' }, initials: { ar: 'س', en: 'SA' }, text: { ar: 'مع she نستخدم doesn’t، والفعل بعدها drinks.', en: 'With "she" we say doesn’t, and the verb after it is drinks.' }, at: '' }],
  },
};

type ModMark = 'remove' | 'lock' | 'highlight';

export function StoryFeed({ locked = false, modMode = false }: { locked?: boolean; modMode?: boolean }) {
  const { t, lang } = useI18n();
  const d = t.communityHub.feed;
  const { s, postStory, addFeedback, toggleClap, logModeration, toggleStoryFlag } = useStore();
  /** A flagged post keeps its place but its line waits behind a button until the reader asks for it. */
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const actionLabel = (a: string) =>
    a === 'remove'
      ? t.moderation.remove
      : a === 'lock'
        ? t.moderation.lock
        : a === 'highlight'
          ? t.moderation.highlight
          : a === 'spoiler'
            ? t.moderation.spoiler
            : t.moderation.sensitive;
  /* the moderator's own marks, kept on this screen while the mode is on */
  const [marks, setMarks] = useState<Record<string, ModMark | undefined>>({});
  /* an action waits for its reason: nothing is carried out from this bar without one */
  const [pending, setPending] = useState<{ story: string; action: ModMark | 'spoiler' | 'sensitive' } | null>(null);
  /* the decision log is folded by default: it is a review surface, not part of the feed */
  const [logOpen, setLogOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  /* the kids plan reads the feed and writes nothing: no line of its own, no answer, no clap */
  const kids = kidsMode(s);
  const me = s.profile.name || d.you;
  const myInitial = initialsOf(me);
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [posted, setPosted] = useState(false);

  const count = (n: number) => d.counter.replace('{n}', new Intl.NumberFormat(lang).format(n));
  /* The sample people and their notes are written in both languages in this file, so the English screen shows
     English names and English notes instead of Arabic text sitting inside it. */
  const L = (v: Bi) => (lang === 'ar' ? v.ar : v.en);

  const stories: StoryRow[] = [
    ...s.stories.map((x) => ({
      ...x,
      when: new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' }).format(new Date(x.at)),
    })),
    ...SAMPLES.map((x) => ({
      ...x,
      at: '',
      author: L(x.author),
      initials: L(x.initials),
      note: L(x.note),
      when: L(x.when),
    })),
  ];

  const thread = (id: string, kind: 'good' | 'fix'): FeedRow[] => [
    ...(s.feedback[id]?.[kind] ?? []),
    ...(SAMPLE_FEEDBACK[id]?.[kind] ?? []).map((f) => ({
      id: f.id,
      author: L(f.author),
      initials: L(f.initials),
      text: L(f.text),
      at: f.at,
      member: f.member,
    })),
  ];

  const submit = () => {
    if (!draft.trim()) return;
    postStory(draft.trim(), me, myInitial);
    setDraft('');
    setPosted(true);
    window.setTimeout(() => setPosted(false), 2600);
  };

  return (
    <section className="card flex flex-col gap-3 p-3.5">
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="rounded-full border border-gold/45 px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">
            {d.badge}
          </span>
          <h2 className="m-0 text-end text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{d.title}</h2>
        </div>
        <span className="text-end text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.sub}</span>
      </div>

      {kids ? (
        <p className="m-0 text-end text-[calc(10px*var(--ui-scale,1))] leading-[1.85] text-ink2">{t.kidsSafe.allowed}</p>
      ) : locked ? (
        <p className="m-0 text-end text-[calc(10px*var(--ui-scale,1))] leading-[1.85] text-ink3" data-feed-locked="1">{t.rulesGate.lockedNote}</p>
      ) : (
      <div className="flex flex-col gap-2 rounded-[10px] border border-line bg-surface2 p-2.5">
        <MentionField
          multiline
          rows={2}
          value={draft}
          onChange={setDraft}
          placeholder={d.placeholder}
          fieldClassName="w-full rounded-[8px] border border-line bg-surface3 px-3 py-2 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink outline-none placeholder:text-ink3/70 focus:border-gold/60"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{posted ? d.posted : count(draft.trim().length)}</span>
          <button
            type="button"
            data-post
            onClick={submit}
            disabled={!draft.trim()}
            className="min-h-9 flex-none rounded-[8px] bg-goldgrad px-4 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldInk disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3"
          >
            {d.post}
          </button>
        </div>
      </div>
      )}

      {stories.length === 0 ? (
        <p className="m-0 rounded-[10px] border border-dashed border-line px-3 py-4 text-center text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.empty}</p>
      ) : null}

      {stories.map((story) => {
        const good = thread(story.id, 'good');
        const fix = thread(story.id, 'fix');
        const clapped = s.claps[story.id] === true;
        const flags = s.storyFlags?.[story.id] ?? [];
        const covered = flags.length > 0 && !revealed[story.id];
        return (
          <article key={story.id} className="flex flex-col gap-2.5 rounded-[10px] border border-line bg-surface2 p-3">
            <div className="flex items-center gap-2">
              {story.member ? (
                <Link
                  to={'/u/' + handleOf(story.member)}
                  aria-label={story.author}
                  className="grid h-8 w-8 flex-none place-items-center rounded-full border border-gold/45 bg-surface3 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldBright"
                >
                  {story.initials}
                </Link>
              ) : (
                <span className="grid h-8 w-8 flex-none place-items-center rounded-full border border-gold/45 bg-surface3 text-[calc(10.5px*var(--ui-scale,1))] font-bold text-goldBright">
                  {story.initials}
                </span>
              )}
              <span className="min-w-0 flex-1 text-end">
                {story.member ? (
                  <Link
                    to={'/u/' + handleOf(story.member)}
                    className="block truncate text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink hover:underline"
                  >
                    {story.author}
                  </Link>
                ) : (
                  <b className="block truncate text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{story.author}</b>
                )}
                <span className="block text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{story.when}</span>
              </span>
            </div>

            {covered ? (
              <div className="flex flex-col items-end gap-1.5 rounded-[8px] border border-dashed border-line bg-surface3 px-3 py-2">
                <span className="rounded-full border border-gold/45 bg-gold/10 px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-bold text-goldBright" data-story-flag={flags.join(',')}>
                  {flags.map((f) => (f === 'spoiler' ? t.moderation.spoiler : t.moderation.sensitive)).join(' · ')}
                </span>
                <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{t.moderation.covered}</span>
                <button
                  type="button"
                  data-story-reveal="1"
                  onClick={() => setRevealed((r) => ({ ...r, [story.id]: true }))}
                  className="min-h-8 rounded-full border border-line px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright"
                >
                  {t.moderation.reveal}
                </button>
              </div>
            ) : (
              <div className="rounded-[8px] border-s-2 border-gold/60 bg-surface3 px-3 py-2">
                <p className="m-0 text-[calc(12px*var(--ui-scale,1))] leading-[1.9] text-ink" dir="ltr">
                  <LatinText text={story.body} />
                </p>
                {story.note ? <p className="m-0 mt-1 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{story.note}</p> : null}
              </div>
            )}

            {modMode ? (
              <div className="flex flex-wrap items-center justify-end gap-1.5" data-mod-bar={story.id}>
                <span className="me-auto text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{t.moderation.note}</span>
                {pending && pending.story === story.id ? (
                  <>
                    <span className="me-auto text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{t.moderation.reasonNote}</span>
                    {t.moderation.reasons.map((r) => (
                      <button
                        key={r}
                        type="button"
                        data-mod-reason={r}
                        onClick={() => setReason(r)}
                        className={
                          'min-h-8 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                          (reason === r ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line text-ink2')
                        }
                      >
                        {r}
                      </button>
                    ))}
                    <button
                      type="button"
                      data-mod-cancel="1"
                      onClick={() => {
                        setPending(null);
                        setReason(null);
                      }}
                      className="min-h-8 rounded-full border border-line px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3"
                    >
                      {t.moderation.cancel}
                    </button>
                    <button
                      type="button"
                      data-mod-confirm="1"
                      disabled={!reason}
                      onClick={() => {
                        if (!reason) return;
                        const act = pending.action;
                        if (act === 'spoiler' || act === 'sensitive') toggleStoryFlag(story.id, act);
                        else setMarks((m) => ({ ...m, [story.id]: act }));
                        logModeration({
                          story: story.id,
                          action: pending.action,
                          reason,
                          author: story.author,
                          excerpt: story.body.length > 54 ? story.body.slice(0, 54) + '…' : story.body,
                        });
                        setPending(null);
                        setReason(null);
                      }}
                      className="min-h-8 rounded-full bg-goldgrad px-3 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldInk disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3"
                    >
                      {t.moderation.confirm}
                    </button>
                  </>
                ) : (
                  (['remove', 'lock', 'highlight'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      data-mod-action={a}
                      onClick={() => {
                        setPending({ story: story.id, action: a });
                        setReason(null);
                      }}
                      className={
                        'min-h-8 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                        (marks[story.id] === a
                        ? a === 'remove'
                          ? 'border-line bg-surface3 text-ink'
                          : 'border-gold/50 bg-gold/10 text-goldBright'
                        : 'border-line text-ink2')
                      }
                    >
                      {a === 'remove' ? t.moderation.remove : a === 'lock' ? t.moderation.lock : t.moderation.highlight}
                    </button>
                  ))
                )}
                {(['spoiler', 'sensitive'] as const).map((f) => {
                  const on = flags.includes(f);
                  return (
                    <button
                      key={f}
                      type="button"
                      data-mod-flag={f}
                      aria-pressed={on}
                      onClick={() => (on ? toggleStoryFlag(story.id, f) : (setPending({ story: story.id, action: f }), setReason(null)))}
                      className={
                        'min-h-8 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                        (on ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-dashed border-line text-ink3')
                      }
                    >
                      {f === 'spoiler' ? t.moderation.spoiler : t.moderation.sensitive}
                    </button>
                  );
                })}
                {marks[story.id] ? (
                  <>
                    <span className="rounded-full border border-gold/45 bg-gold/10 px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-bold text-goldBright" data-mod-mark={marks[story.id]}>
                      {marks[story.id] === 'remove' ? t.moderation.removed : marks[story.id] === 'lock' ? t.moderation.locked : t.moderation.highlighted}
                    </span>
                    <button
                      type="button"
                      data-mod-undo="1"
                      onClick={() => setMarks((m) => ({ ...m, [story.id]: undefined }))}
                      className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-goldBright"
                    >
                      {t.moderation.undo}
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}

            <div className={'flex items-center justify-between gap-2' + (modMode ? ' hidden' : '')}>
              <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                {good.length} {d.goodShort} · {fix.length} {d.fixShort}
              </span>
              <button
                type="button"
                data-clap={story.id}
                aria-pressed={clapped}
                disabled={kids}
                onClick={kids ? undefined : () => toggleClap(story.id)}
                className={
                  'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                  (clapped ? 'border-gold/50 bg-gold/10 text-goldBright' : 'border-line text-ink2')
                }
              >
                <Icon name="heart" size={12} />
                <span className="font-en">{good.length + (clapped ? 1 : 0)}</span>
                <span>{d.claps}</span>
              </button>
            </div>

            {/* The answers under a covered post would give away what the cover hides, so they wait with it. */}
            <div className={'grid gap-2.5 md:grid-cols-2' + (modMode || covered ? ' hidden' : '')}>
              {(['good', 'fix'] as const).map((kind) => {
                const list = kind === 'good' ? good : fix;
                const key = story.id + ':' + kind;
                return (
                  <div
                    key={kind}
                    className={
                      'flex flex-col gap-1.5 rounded-[9px] border p-2.5 ' +
                      (kind === 'good' ? 'border-line bg-surface' : 'border-gold/25 bg-surface')
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3">{list.length}</span>
                      <b className={'text-[calc(10.5px*var(--ui-scale,1))] font-bold ' + (kind === 'good' ? 'text-ink' : 'text-goldBright')}>
                        {kind === 'good' ? d.good : d.fix}
                      </b>
                    </div>

                    {list.length === 0 ? (
                      <span className="text-end text-[calc(9.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{kind === 'good' ? d.emptyGood : d.emptyFix}</span>
                    ) : (
                      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                        {list.map((f) => (
                          <li key={f.id} className="flex items-start gap-1.5">
                            <span className="mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full border border-line bg-surface2 text-[calc(9px*var(--ui-scale,1))] font-bold text-ink2">
                              {f.initials}
                            </span>
                            <span className="min-w-0 flex-1 text-end">
                              {f.member ? (
                                <Link
                                  to={'/u/' + handleOf(f.member)}
                                  className="block text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2 hover:underline"
                                >
                                  {f.author}
                                </Link>
                              ) : (
                                <b className="block text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink2">{f.author}</b>
                              )}
                              <MentionText text={f.text} className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink" />
                              {f.member ? (
                                <button
                                  type="button"
                                  aria-label={t.mentions.replyOnAnswer.replace('{name}', f.author).replace('{author}', story.author).replace('{text}', f.text.length > 30 ? f.text.slice(0, 30) + '…' : f.text)}
                                  onClick={() => {
                                    setText((v) => startWithMention(v, handleOf(f.member!)));
                                    setOpen(key);
                                  }}
                                  className="mt-1 rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright"
                                >
                                  {t.mentions.reply}
                                </button>
                              ) : null}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {open === key && !kids ? (
                      /* The answer gets the full width and wraps, so a reply naming someone still reads in full
                         instead of scrolling inside a narrow single-line box. */
                      <div className="flex flex-col gap-1.5">
                        <MentionField
                          autoFocus
                          multiline
                          rows={2}
                          value={text}
                          onChange={setText}
                          extra={{ 'data-fb-input': kind }}
                          placeholder={kind === 'good' ? d.goodPh : d.fixPh}
                          fieldClassName="w-full rounded-[7px] border border-line bg-surface2 px-2 py-1.5 text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink outline-none placeholder:text-ink3/70 focus:border-gold/60"
                        />
                        <button
                          type="button"
                          data-fb-send={kind}
                          disabled={!text.trim()}
                          onClick={() => {
                            addFeedback(story.id, kind, text.trim(), me, myInitial);
                            setText('');
                            setOpen(null);
                          }}
                          className="h-8 self-end rounded-[7px] bg-goldgrad px-3 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldInk disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface3 disabled:text-ink3"
                        >
                          {d.send}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-add={kind}
                        aria-label={(kind === 'good' ? d.goodPh : d.fixPh) + ' · ' + story.author + ': ' + (story.body.length > 30 ? story.body.slice(0, 30) + '…' : story.body)}
                        onClick={() => {
                          setText('');
                          setOpen(key);
                        }}
                        className="min-h-8 rounded-[7px] border border-line text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink2"
                      >
                        {kind === 'good' ? d.goodPh : d.fixPh}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </article>
        );
      })}

      {modMode ? (
        /* The decision log is a review surface, not content: it sits under the posts and stays folded until the
           moderator asks for it. Every row names the post, its author, a piece of it, the action, the reason and
           the time, so a decision can be read back without hunting for the post. */
        <section className="flex flex-col rounded-[10px] border border-line bg-surface2" data-mod-log="1">
          <button
            type="button"
            data-mod-log-toggle="1"
            aria-expanded={logOpen}
            onClick={() => setLogOpen((v) => !v)}
            className="flex min-h-10 items-center justify-between gap-2 px-3 text-[calc(11px*var(--ui-scale,1))] font-bold text-ink"
          >
            <span className="flex items-center gap-1.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold text-ink3">
              <bdi className="font-en">{(s.modLog ?? []).length}</bdi>
              <span className={logOpen ? 'rotate-180 transition-transform' : 'transition-transform'}>
                <Icon name="chevron" size={13} />
              </span>
            </span>
            <span>{t.moderation.logTitle}</span>
          </button>
          {logOpen ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0 px-3 pb-3">
              {(s.modLog ?? []).length ? (
                (s.modLog ?? []).slice(0, 8).map((e, i) => (
                  <li key={i} data-mod-log-row="1" className="flex flex-col gap-0.5 border-t border-line pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <bdi className="font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                        {new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </bdi>
                      <span className="text-end text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink">
                        {actionLabel(e.action)}
                        {' · '}
                        {e.reason}
                      </span>
                    </div>
                    <span className="text-end text-[calc(10px*var(--ui-scale,1))] text-ink2">{e.author ?? ''}</span>
                    {e.excerpt ? (
                      <span dir="ltr" className="block text-start text-[calc(9.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">
                        {e.excerpt}
                      </span>
                    ) : null}
                  </li>
                ))
              ) : (
                <li className="text-end text-[calc(10px*var(--ui-scale,1))] text-ink3">{t.moderation.logEmpty}</li>
              )}
            </ul>
          ) : null}
        </section>
      ) : null}
    </section>
  );
}
