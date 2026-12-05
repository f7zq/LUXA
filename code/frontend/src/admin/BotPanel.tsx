// Owner panel for the robot (owner + second factor, enforced by the server functions, not here).
// Sections: the switch and the limits, the model, the approved answer memory, the gap queue, and AI usage.
import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import {
  approveAnswer, botAnswers, botGaps, botSettings, botUsage, deleteAnswer, gapApprove, gapDelete, gapDraft,
  setProvider, setSettingText, type Answer, type BotSettings, type Gap, type Usage,
} from './api';

function bandLabel(t: (k: string) => string, band: string): string {
  if (band === 'u15') return t('botBandU15');
  if (band === 'u18') return t('botBandU18');
  return band;
}

export function BotPanel() {
  const { t } = useSettings();
  useTitle(t('adminBotTitle'));
  const { status, me } = useAuth();
  const isOwner = !!me?.roles?.includes('owner');
  const [s, setS] = useState<BotSettings | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [gaps, setGaps] = useState<Gap[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [denied, setDenied] = useState(false);
  const [aal, setAal] = useState(false);
  const [note, setNote] = useState('');
  const [q, setQ] = useState('');
  const [a, setA] = useState('');
  const [model, setModel] = useState('');
  const [nums, setNums] = useState({ adult: '', minor: '', kids: '', tokens: '', keep: '' });
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    Promise.all([botSettings(), botAnswers(), botGaps(), botUsage(14)])
      .then(([st, an, gp, us]) => {
        setS(st);
        setAnswers(an);
        setGaps(gp);
        setUsage(us);
        setNums({ adult: st.daily_adult, minor: st.daily_minor, kids: st.daily_kids, tokens: st.max_tokens, keep: st.gap_keep_days });
        setModel(st.providers[0]?.model ?? '');
        setDrafts(Object.fromEntries(gp.map((g) => [g.id, g.draft ?? ''])));
      })
      .catch((e: unknown) => {
        const m = e instanceof Error ? e.message : '';
        if (m.includes('second factor')) setAal(true);
        else setDenied(true);
      });
  }, []);

  useEffect(() => { if (isOwner) load(); }, [isOwner, load]);

  const run = (p: Promise<unknown>, okNote = t('saved')) => {
    p.then(() => { setNote(okNote); load(); }).catch((e: unknown) => {
      const m = e instanceof Error ? e.message : '';
      setNote(m.includes('second factor') ? t('adminNeedsAal2') : t('errGeneric'));
    });
  };

  if (status === 'loading') return <p className="muted center" role="status">{t('loading')}</p>;
  if (!isOwner || denied) return <div className="empty"><p>{t('adminOnly')}</p></div>;
  if (aal) return <div className="notice error"><b>{t('adminNeedsAal2')}</b></div>;
  if (!s) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  const p = s.providers[0];
  return (
    <div className="stack">
      <div className="row between">
        <h1>{t('adminBotH1')}</h1>
        <span className="chip">{t('ownerBadge')}</span>
      </div>
      {note ? <div className="notice"><span>{note}</span></div> : null}

      <div className="card stack">
        <div className="row between">
          <b>{t('botSwitch')}</b>
          <span className="chip">{s.enabled === '1' ? t('botOn') : t('botOff')}</span>
        </div>
        <button type="button" className={s.enabled === '1' ? 'btn danger' : 'btn primary'} onClick={() => run(setSettingText('bot_enabled', s.enabled === '1' ? '0' : '1'))}>
          {s.enabled === '1' ? t('botTurnOff') : t('botTurnOn')}
        </button>
        <div className="row wrap">
          <label className="field grow"><span>{t('botAdults')}</span>
            <input className="input" inputMode="numeric" value={nums.adult} onChange={(e) => setNums({ ...nums, adult: e.target.value })} /></label>
          <label className="field grow"><span>{t('botMinors')}</span>
            <input className="input" inputMode="numeric" value={nums.minor} onChange={(e) => setNums({ ...nums, minor: e.target.value })} /></label>
          <label className="field grow"><span>{t('botKids')}</span>
            <input className="input" inputMode="numeric" value={nums.kids} onChange={(e) => setNums({ ...nums, kids: e.target.value })} /></label>
        </div>
        <div className="row wrap">
          <label className="field grow"><span>{t('botMaxTokens')}</span>
            <input className="input" inputMode="numeric" value={nums.tokens} onChange={(e) => setNums({ ...nums, tokens: e.target.value })} /></label>
          <label className="field grow"><span>{t('botKeepDays')}</span>
            <input className="input" inputMode="numeric" value={nums.keep} onChange={(e) => setNums({ ...nums, keep: e.target.value })} /></label>
        </div>
        <button type="button" className="btn" onClick={() => {
          run(Promise.all([
            setSettingText('bot_daily_adult', nums.adult), setSettingText('bot_daily_minor', nums.minor),
            setSettingText('bot_daily_kids', nums.kids), setSettingText('bot_max_tokens', nums.tokens),
            setSettingText('bot_gap_keep_days', nums.keep),
          ]));
        }}>{t('save')}</button>
      </div>

      <div className="card stack">
        <b>{t('botModel')}</b>
        {s.needs_model ? <div className="notice error"><span>{t('botNeedsModel')}</span></div> : null}
        <input className="input" dir="ltr" value={model} onChange={(e) => setModel(e.target.value)} aria-label={t('botModel')} />
        <button type="button" className="btn" onClick={() => { if (p) run(setProvider(p.name, model, p.ord, p.enabled)); }}>{t('save')}</button>
        <p className="muted tiny">{t('botModelHint')}</p>
      </div>

      <div className="card stack">
        <b>{t('botAnswers')}</b>
        <div className="row wrap">
          <input className="input grow" placeholder={t('botAnswerQ')} value={q} onChange={(e) => setQ(e.target.value)} />
          <input className="input grow" placeholder={t('botAnswerA')} value={a} onChange={(e) => setA(e.target.value)} />
          <button type="button" className="btn primary" onClick={() => { if (q && a) { run(approveAnswer(q, a)); setQ(''); setA(''); } }}>{t('botAdd')}</button>
        </div>
        {answers.length === 0 ? <p className="muted">{t('botAnswersEmpty')}</p> : answers.map((x) => (
          <div key={x.key} className="card stack">
            <b dir="auto">{x.question}</b>
            <span dir="auto">{x.answer_ar}</span>
            <div className="row between">
              <span className="muted tiny">{`${t('botUses')}:\u00a0`}<span dir="ltr">{x.uses}</span></span>
              <button type="button" className="chip" onClick={() => run(deleteAnswer(x.key))}>{t('botDelete')}</button>
            </div>
          </div>
        ))}
      </div>

      <div className="card stack">
        <b>{t('botGaps')}</b>
        {gaps.length === 0 ? <p className="muted">{t('botGapsEmpty')}</p> : gaps.map((g) => (
          <div key={g.id} className="card stack">
            <b dir="auto">{g.question}</b>
            <div className="row wrap">
              <span className="chip">{`${t('botGapAge')}:\u00a0`}<b dir="ltr">{bandLabel(t, g.age_band)}</b></span>
              <span className="chip">{`${t('botGapTimes')}:\u00a0`}<b dir="ltr">{g.times}</b></span>
              <span className={g.days_left <= 7 ? 'chip warn' : 'chip'}>{`${t('botGapDays')}:\u00a0`}<b dir="ltr">{g.days_left}</b></span>
            </div>
            <textarea className="input" rows={2} placeholder={t('botGapDraft')} value={drafts[g.id] ?? ''}
              onChange={(e) => setDrafts({ ...drafts, [g.id]: e.target.value })} />
            <div className="row wrap">
              <button type="button" className="btn primary" onClick={() => run(gapApprove(g.id, drafts[g.id] ?? ''))}>{t('botGapApprove')}</button>
              <button type="button" className="btn ghost" onClick={() => run(gapDraft(g.id, drafts[g.id] ?? ''))}>{t('save')}</button>
              <button type="button" className="btn danger" onClick={() => run(gapDelete(g.id))}>{t('botDelete')}</button>
            </div>
          </div>
        ))}
      </div>

      <div className="card stack">
        <b>{t('botUsage')}</b>
        {usage ? (
          <>
            <div className="row wrap">
              <span className="chip">{`${t('botUsageToday')}:\u00a0`}<b dir="ltr">{usage.today_calls}</b></span>
              <span className="chip">{`${t('botGapsNew')}:\u00a0`}<b dir="ltr">{usage.gaps_new}</b></span>
              <span className="chip">{`${t('botApprovedCount')}:\u00a0`}<b dir="ltr">{usage.answers_approved}</b></span>
            </div>
            {usage.modes.length > 0 ? (
              <div className="row wrap" aria-label={t('botUseModes')}>
                {usage.modes.map((m) => <span key={m.mode} className="chip">{`${m.mode}:\u00a0`}<b dir="ltr">{m.calls}</b></span>)}
              </div>
            ) : null}
            {usage.days.length === 0 ? <p className="muted">{t('botNoUsage')}</p> : usage.days.map((d) => (
              <div key={d.day} className="row between">
                <span dir="ltr">{d.day}</span>
                <span className="muted tiny">{`${t('botUseCalls')} `}<span dir="ltr">{d.model_calls}</span>{` · ${t('botUseMem')} `}<span dir="ltr">{d.cache_hits}</span>{` · ${t('botUseFail')} `}<span dir="ltr">{d.failed}</span></span>
              </div>
            ))}
          </>
        ) : null}
        <button type="button" className="btn ghost" onClick={load}>{t('botRefresh')}</button>
      </div>
      <div className="panelend" />
    </div>
  );
}
