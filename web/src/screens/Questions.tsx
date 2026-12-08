import { useState } from 'react';
import { useStored } from '../lib/useStored';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { MentionField, MentionText } from '../ui/Mention';
import { startWithMention } from '../lib/mentions';
import { handleOf } from '../content/members';
import { count } from '../lib/numbers';
import { LatinText } from '../ui/Latin';
import { NextSteps } from '../ui/ScreenLinks';
import { Eyebrow } from '../ui/Eyebrow';

/* 64 · 65 — /questions. أسئلة المتعلمين: زر «اطرح سؤالًا» بيفتح كتابة سؤال، وكل سؤال بيفتح إجاباته في نفس المكان.
   الأسئلة والإجابات بيانات في القاموس لأنها نص مقروء، والأعداد والبادئات بتيجي من المصفوفة نفسها. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export function Questions({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, lang } = useI18n();
  const q = t.questions;
  const [open, setOpen] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState('');
  /* The reader's own questions live in the store, so a published question survives a reload. */
  const { s: store, askQuestion } = useStore();
  /* Answers are sample content, so a reply is kept here in the browser: the answer it belongs to, and the text
     with the author's handle at its head. */
  const [replies, setReplies] = useState<Record<string, string[]>>({});
  const [replying, setReplying] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };

  const mine = store.questions.map((x) => ({ id: x.id, text: x.text, solved: x.solved, helpful: 0, answers: [] as never[], tags: [] as string[] }));
  const list = [...mine, ...q.list];
  /* التصفية محفوظة على الجهاز: ترجع لنفس المجموعة اللي سبتها، مش تعيد كتابتها كل مرة. */
  const [filter, setFilter] = useStored<{ text: string; status: 'all' | 'solved' | 'open'; tag: string }>('luxa-q-filter', {
    text: '',
    status: 'all',
    tag: '',
  });
  /* عدّاد المشاهدات من فعل القارئ نفسه: يزيد لما يفتح السؤال، ومايتخمّنش. */
  const [views, setViews] = useStored<Record<string, number>>('luxa-q-views', {});
  const tags = Array.from(new Set(list.flatMap((item) => item.tags ?? [])));
  const needle = filter.text.trim().toLowerCase();
  const shown = list.filter((item) => {
    if (filter.status === 'solved' && item.solved !== true) return false;
    if (filter.status === 'open' && item.solved === true) return false;
    if (filter.tag && (item.tags ?? []).some((tg) => tg.includes(filter.tag)) !== true) return false;
    if (!needle) return true;
    /* البحث الجزئي بيلاقي الوسم حتى لو مش عارف اسمه الكامل. */
    return (
      item.text.toLowerCase().includes(needle) ||
      (item.tags ?? []).some((tg) => tg.toLowerCase().includes(needle))
    );
  });
  const seenOf = (id: string) => views[id] ?? 0;
  const meta = (n: number, helpful: number) =>
    n > 0 ? fill(q.meta, { a: n, h: helpful }) : q.noAnswers + ' · ' + fill(q.helpful, { h: helpful });

  const submit = () => {
    const text = draft.trim();
    if (!text) {
      say(q.compose.needText);
      return;
    }
    askQuestion(text);
    setDraft('');
    setComposing(false);
    say(q.compose.sent);
  };

  const inner = (
    <>
      <div className="flex flex-col gap-3">
        <Eyebrow ar="" en={q.kicker} />

        {composing ? (
          <section className="rounded-[12px] border border-line bg-surface p-3.5">
            <b className="text-[calc(12px*var(--ui-scale,1))] font-bold text-ink">{q.compose.title}</b>
            <label className="mt-2 flex flex-col gap-1.5">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{q.compose.label}</span>
              <MentionField
                multiline
                rows={3}
                value={draft}
                onChange={setDraft}
                placeholder={q.compose.placeholder}
                fieldClassName="w-full rounded-[10px] border border-line bg-surface2 p-2.5 text-[calc(12px*var(--ui-scale,1))] text-ink placeholder:text-ink3 focus:border-gold/60 focus:outline-none"
              />
            </label>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={submit}
                className="h-10 flex-1 rounded-[10px] bg-goldgrad text-[calc(11.5px*var(--ui-scale,1))] font-bold text-goldInk"
              >
                {q.compose.submit}
              </button>
              <button
                type="button"
                onClick={() => {
                  setComposing(false);
                  setDraft('');
                }}
                className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-[calc(11.5px*var(--ui-scale,1))] font-semibold text-ink2"
              >
                {q.compose.cancel}
              </button>
            </div>
          </section>
        ) : (
          <button
            type="button"
            onClick={() => setComposing(true)}
            className="h-11 w-full rounded-[10px] bg-goldgrad text-[calc(12.5px*var(--ui-scale,1))] font-bold text-goldInk lg:w-auto lg:self-start lg:px-6"
          >
            {q.cta}
          </button>
        )}

        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <input
              value={filter.text}
              onChange={(e) => setFilter({ ...filter, text: e.target.value })}
              type="search"
              data-q-filter
              placeholder={q.filterPlaceholder}
              aria-label={q.filterPlaceholder}
              className="h-9 min-w-0 flex-1 rounded-[10px] border border-line bg-surface px-3 text-[calc(11px*var(--ui-scale,1))] text-ink placeholder:text-ink3"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={q.filterLabel}>
            {([
              { key: 'all' as const, label: q.fAll },
              { key: 'solved' as const, label: q.fSolved },
              { key: 'open' as const, label: q.fOpen },
            ]).map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={filter.status === c.key}
                onClick={() => setFilter({ ...filter, status: c.key })}
                className={
                  'rounded-full px-3 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                  (filter.status === c.key ? 'bg-goldgrad text-goldInk' : 'border border-line bg-surface text-ink2')
                }
              >
                {c.label}
              </button>
            ))}
            {tags.map((tg) => (
              <button
                key={tg}
                type="button"
                data-q-tag={tg}
                aria-pressed={filter.tag === tg}
                onClick={() => setFilter({ ...filter, tag: filter.tag === tg ? '' : tg })}
                className={
                  'rounded-full px-3 py-1 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                  (filter.tag === tg ? 'border border-gold bg-gold/15 text-goldBright' : 'border border-dashed border-line text-ink3')
                }
              >
                {tg}
              </button>
            ))}
          </div>
          <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">
            {shown.length === 0
              ? q.filterEmpty
              : q.filterCount
                  .replace('{n}', count(shown.length, lang, q.qForms))
                  .replace('{m}', count(shown.length, lang, q.matchForms))}
          </span>
        </section>

        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {shown.map((item) => (
            <li key={item.id}>
              <article className="overflow-hidden rounded-[12px] border border-line bg-surface">
                <button
                  type="button"
                  onClick={() => {
                    const next = open === item.id ? null : item.id;
                    setOpen(next);
                    if (next !== null) setViews({ ...views, [next]: (views[next] ?? 0) + 1 });
                  }}
                  aria-expanded={open === item.id}
                  className="w-full px-3.5 py-3 text-start"
                >
                  <span className="flex items-start justify-between gap-2.5">
                    <span className="flex flex-col gap-1.5">
                      <MentionText text={item.text} className="text-[calc(12.5px*var(--ui-scale,1))] font-bold leading-[1.7] text-ink" />
                      <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{meta(item.answers.length, item.helpful)}</span>
                      <span className="text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                        {seenOf(item.id) === 0 ? q.seenNone : q.seenFmt.replace('{n}', count(seenOf(item.id), lang, q.viewForms))}
                        {item.solved ? ' · ' + q.acceptedFmt : ''}
                        {(item.tags ?? []).length > 0 ? ' · ' + (item.tags ?? []).join(' · ') : ''}
                      </span>
                    </span>
                    {item.solved ? (
                      <span className="flex-none rounded-full border border-gold/45 px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright">
                        {q.solved}
                      </span>
                    ) : (
                      <span className={'mt-1 flex-none text-ink3 ' + (open === item.id ? 'rotate-90' : '')}>
                        <Icon name="chevron" size={14} />
                      </span>
                    )}
                  </span>
                </button>

                {open === item.id ? (
                  <div className="border-t border-line px-3.5 py-3">
                    <span className="text-[calc(9px*var(--ui-scale,1))] font-semibold uppercase tracking-[0.16em] text-ink3">{q.answersTitle}</span>
                    {item.answers.length ? (
                      <ul className="m-0 mt-2 flex list-none flex-col gap-2.5 p-0">
                        {item.answers.map((a) => {
                          const member = (a as { member?: string }).member;
                          const thread = replies[a.id] ?? [];
                          return (
                            <li key={a.id} className="grid grid-cols-[24px_1fr] items-start gap-2">
                              <span className="grid h-6 w-6 place-items-center rounded-full border border-line bg-surface2 text-[calc(9px*var(--ui-scale,1))] font-bold text-ink2">
                                {a.initials}
                              </span>
                              <span className="flex flex-col gap-0.5">
                                <b className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink">{a.name}</b>
                                <span className="text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink2">
                                  <LatinText text={a.text} />
                                </span>
                                {member ? (
                                  <button
                                    type="button"
                                    aria-label={t.mentions.replyTo.replace('{name}', a.name)}
                                    onClick={() => {
                                      setReplying(a.id);
                                      setReplyDraft((d) => startWithMention(d, handleOf(member)));
                                    }}
                                    className="mt-1 self-start rounded-full border border-line px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold text-goldBright"
                                  >
                                    {t.mentions.reply}
                                  </button>
                                ) : null}
                                {thread.length > 0 ? (
                                  <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
                                    {thread.map((body, i) => (
                                      <li key={i} className="rounded-[8px] border border-line bg-surface2 px-2 py-1">
                                        <MentionText text={body} className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink2" />
                                      </li>
                                    ))}
                                  </ul>
                                ) : null}
                                {replying === a.id ? (
                                  <div className="mt-1 flex flex-col gap-1.5">
                                    <MentionField
                                      autoFocus
                                      multiline
                                      rows={2}
                                      value={replyDraft}
                                      onChange={setReplyDraft}
                                      placeholder={q.replyPlaceholder}
                                      fieldClassName="w-full rounded-[8px] border border-line bg-surface2 px-2 py-1.5 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink outline-none placeholder:text-ink3/70 focus:border-gold/60"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const body = replyDraft.trim();
                                        if (!body) return;
                                        setReplies((r) => ({ ...r, [a.id]: [...(r[a.id] ?? []), body] }));
                                        setReplyDraft('');
                                        setReplying(null);
                                        say(q.replySent);
                                      }}
                                      className="h-8 self-end rounded-[7px] bg-goldgrad px-3 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldInk disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface3 disabled:text-ink3"
                                      disabled={!replyDraft.trim()}
                                    >
                                      {q.replySend}
                                    </button>
                                  </div>
                                ) : null}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="m-0 mt-2 text-[calc(11px*var(--ui-scale,1))] leading-[1.8] text-ink3">{q.emptyAnswer}</p>
                    )}
                  </div>
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      </div>
      {toast ? <Toast text={toast} /> : null}
      <NextSteps
        rows={[
            { to: '/practice', icon: 'pencil', label: t.practice.title },
            { to: '/mistakes', icon: 'flag', label: t.mistakes.title },
            { to: '/community/hub', icon: 'users', label: t.communityHub.title },
        ]}
      />
    </>
  );
  /* داخل «التدريب» يظهر المحتوى وحده بلا ترويسة ثانية: الوثيقة تجعله وضعًا في L8 لا سطحًا. */
  if (embedded) return inner;
  return (
    <Shell path="/questions" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{q.title}</h1>}>
      {inner}
    </Shell>
  );
}
