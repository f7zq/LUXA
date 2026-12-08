import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminShell } from './AdminShell';
import { useAdminCopy } from './copy';
import { adminApi, adminData, type Lesson, type MediaFile, type Question, type Tag } from './api';
import { useStored } from '../lib/useStored';

/* الشاشة 3 — المحتوى التعليمي. خمسة تبويبات: المسارات، الدروس، بنك الأسئلة، المكتبة، التصنيفات.
   الترتيب والحفظ يغيّران الشاشة فقط، والشاشة تقول ذلك في سطر واحد. */

type Tab = 'paths' | 'lessons' | 'questions' | 'media' | 'tags';
type LessonState = Lesson['state'];

const TABS: Tab[] = ['paths', 'lessons', 'questions', 'media', 'tags'];
const STATES: LessonState[] = ['draft', 'scheduled', 'published', 'archived'];

/* النوع بيتحدد من امتداد الملف نفسه، مش من آخر اختيار في القائمة. */
const MEDIA_EXT: Record<string, MediaFile['kind']> = {
  jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', gif: 'image', svg: 'image',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio',
  mp4: 'video', webm: 'video', mov: 'video',
};
function kindOf(name: string): MediaFile['kind'] | null {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return MEDIA_EXT[ext] ?? null;
}

export function AdminContent() {
  const c = useAdminCopy();
  const d = c.content;
  /* نصوص البيانات التجريبية تُترجم مع الواجهة، عشان ما يفضلش عربي في واجهة إنجليزية */
  const tr = (v: string) => (d.sample as Record<string, string>)[v] ?? v;
  const [tab, setTab] = useState<Tab>('lessons');
  const [rows, setRows] = useState<Lesson[] | null>(() => adminData.lessons());
  const [questions, setQuestions] = useState<Question[]>(() => adminData.questions());
  /* المكتبة بقت على الستور المحلي: تُضاف عناصر وتُحذف وتفضل بعد الريلود. */
  const [media, setMedia] = useStored<MediaFile[]>('luxa-admin-media', []);
  const [draftMedia, setDraftMedia] = useState<{ name: string; kind: MediaFile['kind'] }>({ name: '', kind: 'image' });
  const [mediaError, setMediaError] = useState('');
  const [tags, setTags] = useState<Tag[]>(() => adminData.tags());
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [state, setState] = useState<LessonState | 'all'>('all');
  const [draft, setDraft] = useState<Lesson | null>(null);
  const [drag, setDrag] = useState<{ unit: string; index: number } | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([adminApi.lessons(), adminApi.questions(), adminApi.tags()])
      .then(([ls, qs, tg]) => {
        setRows(ls);
        setQuestions(qs);
        setTags(tg);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);

  const list = useMemo(() => {
    if (!rows) return [];
    const term = q.trim().toLowerCase();
    return rows.filter(
      (r) => (term === '' || r.title.toLowerCase().includes(term)) && (state === 'all' || r.state === state),
    );
  }, [rows, q, state]);

  const units = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    (rows ?? []).forEach((l) => {
      const bucket = map.get(l.unit) ?? [];
      bucket.push(l);
      map.set(l.unit, bucket);
    });
    return [...map.entries()];
  }, [rows]);

  const move = (unit: string, index: number, dir: -1 | 1) =>
    setRows((rs) => {
      if (!rs) return rs;
      const inUnit = rs.filter((l) => l.unit === unit);
      const target = inUnit[index + dir];
      const current = inUnit[index];
      if (!target || !current) return rs;
      const a = rs.indexOf(current);
      const b = rs.indexOf(target);
      const next = [...rs];
      next[a] = target;
      next[b] = current;
      return next;
    });

  /* Dropping a lesson on another row of the same unit puts it where it was dropped; the buttons stay for anyone
     who cannot drag. */
  const drop = (unit: string, to: number) => {
    if (!drag || drag.unit !== unit || drag.index === to) {
      setDrag(null);
      return;
    }
    setRows((rs) => {
      if (!rs) return rs;
      const inUnit = rs.filter((l) => l.unit === unit);
      const moving = inUnit[drag.index];
      const target = inUnit[to];
      if (!moving || !target) return rs;
      const a = rs.indexOf(moving);
      const b = rs.indexOf(target);
      const next = [...rs];
      next.splice(a, 1);
      next.splice(b, 0, moving);
      return next;
    });
    setDrag(null);
  };

  const save = () => {
    if (!draft) return;
    setRows((rs) => {
      if (!rs) return rs;
      return rs.some((l) => l.id === draft.id) ? rs.map((l) => (l.id === draft.id ? draft : l)) : [draft, ...rs];
    });
    setDraft(null);
  };

  const statePill = (s: LessonState) => {
    const tone =
      s === 'published'
        ? 'border-gold/45 text-goldBright'
        : s === 'archived'
          ? 'border-line text-ink3/70'
          : s === 'scheduled'
            ? 'border-gold/25 text-goldBright/70'
            : 'border-line text-ink2';
    return <span className={'whitespace-nowrap rounded-full border px-2 py-0.5 text-[calc(9.5px*var(--ui-scale,1))] font-semibold ' + tone}>{d.states[s]}</span>;
  };

  return (
    <AdminShell section="content" title={d.title}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[calc(11.5px*var(--ui-scale,1))] leading-[1.9] text-ink2">{d.lead}</p>

        <div className="flex gap-1 overflow-x-auto rounded-[9px] border border-line bg-surface2 p-1">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={
                'min-h-8 flex-none whitespace-nowrap rounded-[7px] px-2.5 text-[calc(10.5px*var(--ui-scale,1))] font-semibold ' +
                (tab === t ? 'bg-surface text-goldBright' : 'text-ink3')
              }
            >
              {d.tabs[t]}
            </button>
          ))}
        </div>

        {failed ? (
          <div className="card flex flex-col items-center gap-2 p-6">
            <span className="text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{d.error}</span>
            <button
              type="button"
              onClick={load}
              className="h-9 rounded-[8px] border border-gold/45 bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
            >
              {d.retry}
            </button>
          </div>
        ) : rows === null ? (
          <div className="card flex flex-col gap-2 p-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-[7px] bg-surface2" aria-hidden="true" />
            ))}
          </div>
        ) : (
          <>
            {(tab === 'lessons' || tab === 'paths') && (
              <div className="card flex flex-wrap items-center gap-2 p-3">
                {tab === 'lessons' ? (
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={d.search}
                    aria-label={d.search}
                    className="h-9 min-w-[180px] max-w-[320px] flex-1 rounded-[8px] border border-line bg-surface2 px-2.5 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
                  />
                ) : (
                  <span className="text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.pathsNote}</span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      id: 'l-new-' + String(Date.now()).slice(-4),
                      title: '',
                      unit: units[0]?.[0] ?? 'الوحدة الأولى',
                      level: 'A1',
                      state: 'draft',
                      minutes: 12,
                      updatedAt: new Date().toISOString().slice(0, 10),
                    })
                  }
                  className="ms-auto h-9 rounded-[8px] border border-gold/45 bg-surface2 px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
                >
                  {d.newLesson}
                </button>
              </div>
            )}

            {tab === 'lessons' && (
              <>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="me-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.stateLabel}</span>
                  {(['all', ...STATES] as (LessonState | 'all')[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setState(s)}
                      aria-pressed={state === s}
                      className={
                        'min-h-7 hit44 rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                        (state === s ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
                      }
                    >
                      {s === 'all' ? d.all : d.states[s]}
                    </button>
                  ))}
                </div>

                {list.length === 0 ? (
                  <p className="card m-0 py-10 text-center text-[calc(11.5px*var(--ui-scale,1))] text-ink3">{d.empty}</p>
                ) : (
                  <div className="card overflow-hidden p-0">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                          <th className="p-2 text-start font-semibold">{d.cols.title}</th>
                          <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.cols.unit}</th>
                          <th className="w-[42px] whitespace-nowrap p-1.5 text-start font-semibold sm:p-2">{d.cols.level}</th>
                          <th className="whitespace-nowrap p-1.5 text-start font-semibold sm:p-2">{d.cols.state}</th>
                          <th className="hidden p-2 text-start font-semibold sm:table-cell">{d.cols.minutes}</th>
                          <th className="w-14 p-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((l) => (
                          <tr key={l.id} className="border-b border-line last:border-0">
                            <td className="max-w-[150px] min-w-0 p-1.5 sm:max-w-[240px] sm:p-2">
                              <b className="block truncate text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{tr(l.title) || '—'}</b>
                              <span className="block truncate text-[calc(9.5px*var(--ui-scale,1))] text-ink3 sm:hidden">{tr(l.unit)}</span>
                            </td>
                            <td className="hidden p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink2 sm:table-cell">{tr(l.unit)}</td>
                            <td className="whitespace-nowrap p-1.5 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink2 sm:p-2">{l.level}</td>
                            <td className="whitespace-nowrap p-1.5 sm:p-2">{statePill(l.state)}</td>
                            <td className="hidden p-2 font-en text-[calc(10px*var(--ui-scale,1))] text-ink3 sm:table-cell">{l.minutes}</td>
                            <td className="w-12 whitespace-nowrap p-1.5 text-end sm:w-14 sm:p-2">
                              <button
                                type="button"
                                onClick={() => setDraft(l)}
                                aria-label={d.editLesson + ': ' + (tr(l.title) || '—')}
                                className="whitespace-nowrap text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
                              >
                                {d.editLesson}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {tab === 'paths' && (
              <div className="flex flex-col gap-2">
                {units.map(([unit, items]) => (
                  <section key={unit} className="card flex flex-col gap-1 p-3">
                    <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{tr(unit)}</b>
                    <ul className="m-0 flex list-none flex-col p-0">
                      {items.map((l, i) => (
                        <li
                          key={l.id}
                          draggable
                          onDragStart={() => setDrag({ unit, index: i })}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => drop(unit, i)}
                          className={
                            'flex items-center gap-2 border-b border-line py-2 last:border-0 ' +
                            (drag && drag.unit === unit && drag.index === i ? 'opacity-50' : '')
                          }
                        >
                          <span className="cursor-grab select-none text-ink3" aria-hidden="true">
                            ⠿
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{tr(l.title)}</span>
                          {statePill(l.state)}
                          <button
                            type="button"
                            onClick={() => move(unit, i, -1)}
                            disabled={i === 0}
                            aria-label={d.reorder.up}
                            className="grid h-7 w-7 place-items-center rounded-[7px] border border-line text-[calc(10px*var(--ui-scale,1))] text-ink2 disabled:opacity-30"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => move(unit, i, 1)}
                            disabled={i === items.length - 1}
                            aria-label={d.reorder.down}
                            className="grid h-7 w-7 place-items-center rounded-[7px] border border-line text-[calc(10px*var(--ui-scale,1))] text-ink2 disabled:opacity-30"
                          >
                            ↓
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}

            {tab === 'questions' && (
              <div className="card overflow-hidden p-0">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                      <th className="p-2 text-start font-semibold">{d.qCols.text}</th>
                      <th className="p-2 text-start font-semibold">{d.qCols.level}</th>
                      <th className="p-2 text-start font-semibold">{d.qCols.options}</th>
                      <th className="p-2 text-start font-semibold">{d.qCols.used}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {questions.map((row) => (
                      <tr key={row.id} className="border-b border-line last:border-0">
                        <td className="p-2 text-[calc(11.5px*var(--ui-scale,1))] text-ink2">{row.text}</td>
                        <td className="p-2 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.level}</td>
                        <td className="p-2 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.options}</td>
                        <td className="p-2 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{row.used}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'media' && (
              <div className="card flex flex-col gap-2 p-3.5">
                <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.mediaNew}</b>
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    value={draftMedia.name}
                    onChange={(e) => setDraftMedia({ ...draftMedia, name: e.target.value })}
                    placeholder={d.mediaPh.name}
                    className="col-span-2 h-9 w-full rounded-[8px] border border-line bg-surface2 px-2 text-[calc(11px*var(--ui-scale,1))] text-ink outline-none placeholder:text-ink3 focus:border-gold/60"
                  />
                  <select
                    value={draftMedia.kind}
                    onChange={(e) => setDraftMedia({ ...draftMedia, kind: e.target.value as MediaFile['kind'] })}
                    className="h-9 w-full rounded-[8px] border border-line bg-surface2 px-2 text-[calc(11px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
                  >
                    {(['image', 'audio', 'video'] as const).map((k) => (
                      <option key={k} value={k}>
                        {d.kinds[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const name = draftMedia.name.trim();
                      if (!name) {
                        setMediaError(d.mediaNameEmpty);
                        setDraftMedia({ name: '', kind: 'image' });
                        return;
                      }
                      const kind = kindOf(name);
                      if (!kind) {
                        setMediaError(d.mediaBadExt);
                        setDraftMedia({ name: '', kind: 'image' });
                        return;
                      }
                      setMediaError('');
                      setMedia([...media, { id: 'm-' + Date.now(), name, kind, size: '—' }]);
                      setDraftMedia({ name: '', kind: 'image' });
                    }}
                    className="h-9 rounded-[9px] border border-gold/60 bg-gold/[0.1] px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
                  >
                    {d.mediaAdd}
                  </button>
                  <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.mediaSaved}</span>
                </div>
                {mediaError ? (
                  <span role="alert" className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-danger">{mediaError}</span>
                ) : null}
                {media.length === 0 && (
                  <span className="text-[calc(10.5px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.mediaEmpty}</span>
                )}
              </div>
            )}

            {tab === 'media' && media.length > 0 && (
              <div className="card overflow-hidden p-0">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line text-[calc(10px*var(--ui-scale,1))] text-ink3">
                      <th className="p-2 text-start font-semibold">{d.mCols.name}</th>
                      <th className="p-2 text-start font-semibold">{d.mCols.kind}</th>
                      <th className="p-2 text-start font-semibold">{d.mCols.size}</th>
                      <th className="p-2" aria-hidden="true" />
                    </tr>
                  </thead>
                  <tbody>
                    {media.map((row) => (
                      <tr key={row.id} className="border-b border-line last:border-0">
                        <td dir="ltr" className="p-2 font-en text-[calc(11px*var(--ui-scale,1))] text-ink2">
                          {row.name}
                        </td>
                        <td className="p-2 text-[calc(10.5px*var(--ui-scale,1))] text-ink3">{d.kinds[row.kind]}</td>
                        <td dir="ltr" className="p-2 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink3">
                          {row.size}
                        </td>
                        <td className="p-2">
                          <button
                            type="button"
                            onClick={() => setMedia(media.filter((x) => x.id !== row.id))}
                            className="h-7 rounded-full border border-line px-2.5 text-[calc(10px*var(--ui-scale,1))] text-ink3"
                          >
                            {d.mediaRemove}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'tags' && (
              <div className="card flex flex-col gap-2 p-3.5">
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <span
                      key={t.id}
                      className="rounded-full border border-line bg-surface2 px-2.5 py-1 text-[calc(10.5px*var(--ui-scale,1))] text-ink2"
                    >
                      {t.label} · {t.lessons}
                    </span>
                  ))}
                </div>
                <span className="text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.tagsNote}</span>
              </div>
            )}
          </>
        )}

        {draft ? (
          <section className="card flex flex-col gap-2.5 p-3.5">
            <b className="text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{d.editLesson}</b>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.form.title}</span>
                <input
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="h-9 rounded-[8px] border border-line bg-surface2 px-2.5 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.form.unit}</span>
                <input
                  value={draft.unit}
                  onChange={(e) => setDraft({ ...draft, unit: e.target.value })}
                  className="h-9 rounded-[8px] border border-line bg-surface2 px-2.5 text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.form.level}</span>
                <input
                  value={draft.level}
                  onChange={(e) => setDraft({ ...draft, level: e.target.value })}
                  dir="ltr"
                  className="h-9 rounded-[8px] border border-line bg-surface2 px-2.5 font-en text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.form.minutes}</span>
                <input
                  value={String(draft.minutes)}
                  onChange={(e) => setDraft({ ...draft, minutes: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })}
                  inputMode="numeric"
                  dir="ltr"
                  className="h-9 rounded-[8px] border border-line bg-surface2 px-2.5 font-en text-[calc(11.5px*var(--ui-scale,1))] text-ink outline-none focus:border-gold/60"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="me-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">{d.form.state}</span>
              {STATES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDraft({ ...draft, state: s })}
                  aria-pressed={draft.state === s}
                  className={
                    'min-h-7 hit44 rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                    (draft.state === s ? 'border-gold/60 bg-gold/[0.1] text-goldBright' : 'border-line text-ink3')
                  }
                >
                  {d.states[s]}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={save}
                className="h-9 rounded-[8px] bg-goldgrad px-4 text-[calc(11px*var(--ui-scale,1))] font-bold text-goldInk"
              >
                {d.save}
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="h-9 rounded-[8px] border border-line px-3 text-[calc(11px*var(--ui-scale,1))] font-semibold text-ink2"
              >
                {d.cancel}
              </button>
            </div>
          </section>
        ) : null}

        <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{d.localNote}</p>
      </div>
    </AdminShell>
  );
}
