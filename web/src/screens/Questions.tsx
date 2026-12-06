import { useState } from 'react';
import { Shell } from '../ui/Shell';
import { Toast } from '../ui/Toast';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { MentionField, MentionText } from '../ui/Mention';

/* 64 · 65 — /questions. أسئلة المتعلمين: زر «اطرح سؤالًا» بيفتح كتابة سؤال، وكل سؤال بيفتح إجاباته في نفس المكان.
   الأسئلة والإجابات بيانات في القاموس لأنها نص مقروء، والأعداد والبادئات بتيجي من المصفوفة نفسها. */

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export function Questions() {
  const { t } = useI18n();
  const q = t.questions;
  const [open, setOpen] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState('');
  const [mine, setMine] = useState<{ id: string; text: string; solved: boolean; helpful: number; answers: never[] }[]>([]);
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  };

  const list = [...mine, ...q.list];
  const meta = (n: number, helpful: number) =>
    n > 0 ? fill(q.meta, { a: n, h: helpful }) : q.noAnswers + ' · ' + fill(q.helpful, { h: helpful });

  const submit = () => {
    const text = draft.trim();
    if (!text) {
      say(q.compose.needText);
      return;
    }
    setMine((rows) => [{ id: 'mine-' + rows.length, text, solved: false, helpful: 0, answers: [] }, ...rows]);
    setDraft('');
    setComposing(false);
    say(q.compose.sent);
  };

  return (
    <Shell path="/questions">
      <div className="flex flex-col gap-3">
        <header className="flex flex-col gap-1 pt-1">
          <h1 className="m-0 text-title font-bold text-ink">{q.title}</h1>
          <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-goldBright">{q.kicker}</span>
        </header>

        {composing ? (
          <section className="rounded-[12px] border border-line bg-surface p-3.5">
            <b className="text-[12px] font-bold text-ink">{q.compose.title}</b>
            <label className="mt-2 flex flex-col gap-1.5">
              <span className="text-[10.5px] font-semibold text-ink2">{q.compose.label}</span>
              <MentionField
                multiline
                rows={3}
                value={draft}
                onChange={setDraft}
                placeholder={q.compose.placeholder}
                fieldClassName="w-full rounded-[10px] border border-line bg-surface2 p-2.5 text-[12px] text-ink placeholder:text-ink3 focus:border-gold/60 focus:outline-none"
              />
            </label>
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={submit}
                className="h-10 flex-1 rounded-[10px] bg-goldgrad text-[11.5px] font-bold text-goldInk"
              >
                {q.compose.submit}
              </button>
              <button
                type="button"
                onClick={() => {
                  setComposing(false);
                  setDraft('');
                }}
                className="h-10 flex-1 rounded-[10px] border border-line bg-surface2 text-[11.5px] font-semibold text-ink2"
              >
                {q.compose.cancel}
              </button>
            </div>
          </section>
        ) : (
          <button
            type="button"
            onClick={() => setComposing(true)}
            className="h-11 w-full rounded-[10px] bg-goldgrad text-[12.5px] font-bold text-goldInk lg:w-auto lg:self-start lg:px-6"
          >
            {q.cta}
          </button>
        )}

        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {list.map((item) => (
            <li key={item.id}>
              <article className="overflow-hidden rounded-[12px] border border-line bg-surface">
                <button
                  type="button"
                  onClick={() => setOpen((cur) => (cur === item.id ? null : item.id))}
                  aria-expanded={open === item.id}
                  className="w-full px-3.5 py-3 text-start"
                >
                  <span className="flex items-start justify-between gap-2.5">
                    <span className="flex flex-col gap-1.5">
                      <MentionText text={item.text} className="text-[12.5px] font-bold leading-[1.7] text-ink" />
                      <span className="text-[10px] text-ink3">{meta(item.answers.length, item.helpful)}</span>
                    </span>
                    {item.solved ? (
                      <span className="flex-none rounded-full border border-gold/45 px-2 py-0.5 text-[9px] font-semibold text-goldBright">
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
                    <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-ink3">{q.answersTitle}</span>
                    {item.answers.length ? (
                      <ul className="m-0 mt-2 flex list-none flex-col gap-2.5 p-0">
                        {item.answers.map((a) => (
                          <li key={a.id} className="grid grid-cols-[24px_1fr] items-start gap-2">
                            <span className="grid h-6 w-6 place-items-center rounded-full border border-line bg-surface2 text-[9px] font-bold text-ink2">
                              {a.initials}
                            </span>
                            <span className="flex flex-col gap-0.5">
                              <b className="text-[10.5px] font-semibold text-ink">{a.name}</b>
                              <span className="text-[11px] leading-[1.8] text-ink2">{a.text}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="m-0 mt-2 text-[11px] leading-[1.8] text-ink3">{q.emptyAnswer}</p>
                    )}
                  </div>
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
