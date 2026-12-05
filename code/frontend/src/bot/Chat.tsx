// The robot chat (design v4): short answers, a listen button, suggestions, and the lesson variant when ?activity= is set.
// The server decides everything that matters: the daily limit, the age band, the approved answer memory, and the answer itself.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { speak } from '../learn/Quiz';
import { botAsk, botConfig, botHistory, type BotConfig, type BotMode, type BotMsg } from './api';
import Robot3D from '../components/Robot3D';

type Line = { role: 'user' | 'bot'; body: string; provider?: string | null };

const isArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

const CAPS: BotMode[] = ['roleplay', 'plan', 'exam', 'cv', 'phrases', 'mistakes', 'formal', 'assess', 'pronounce', 'speaking', 'interests', 'stories', 'work', 'parent'];

export function Bot({ embedded = false }: { embedded?: boolean } = {}) {
  const { t } = useSettings();
  useTitle(embedded ? null : t('botTitle'));
  const [params] = useSearchParams();
  const activity = params.get('activity');
  const [cap, setCap] = useState<BotMode>('free');
  const mode: BotMode = activity ? 'lesson' : cap;
  const [cfg, setCfg] = useState<BotConfig | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [err, setErr] = useState(false);
  const end = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let on = true;
    Promise.all([botConfig(), botHistory(30)])
      .then(([c, h]) => {
        if (!on) return;
        setCfg(c);
        setLines(h.map((m: BotMsg) => ({ role: m.role, body: m.body, provider: m.provider })));
      })
      .catch(() => on && setErr(true));
    return () => { on = false; };
  }, []);

  useEffect(() => { const box = end.current?.parentElement; if (box) box.scrollTop = box.scrollHeight; }, [lines, busy]);

  // the mode is passed in: a capability chip must send with its own mode on the first click, not the one still in state
  const send = (q: string, m: BotMode = mode) => {
    const body = q.trim();
    if (!body || busy) return;
    setText('');
    setNote('');
    setLines((l) => [...l, { role: 'user', body }]);
    setBusy(true);
    botAsk(body, m, activity)
      .then((r) => {
        if (r.ok && r.answer) {
          setLines((l) => [...l, { role: 'bot', body: r.answer as string, provider: r.source ?? null }]);
          if (typeof r.left === 'number' && cfg) setCfg({ ...cfg, left: r.left, used: cfg.limit - r.left });
        } else if (r.reason === 'limit') setNote(t('botLimit'));
        else if (r.reason === 'disabled') setNote(t('botDisabled'));
        else if (r.hint) setNote(r.hint);
        else setNote(t('botErr'));
      })
      .catch(() => setNote(t('botErr')))
      .finally(() => setBusy(false));
  };

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={() => location.reload()}>{t('retry')}</button></div>;
  if (!cfg) return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  const off = !cfg.enabled;
  return (
    <div className="stack">
      {!embedded ? <Robot3D size="compact" mood={busy ? 'think' : 'greet'} alt={t('botName')} /> : null}
      <div className="card bothead row between">
        <div className="row">
          <span className={off ? 'botdot off' : 'botdot'} aria-hidden="true" />
          <div>
            <b>{t('botName')}</b>
            <div className="muted tiny">{off ? t('botOff') : t('botOnline')}</div>
          </div>
        </div>
        <span className="chip" dir="ltr">{cfg.kids ? 'kids' : cfg.band} · {cfg.left} {t('botLeft')}</span>
      </div>

      {off ? <div className="notice"><b>{t('botDisabled')}</b></div> : null}

      <div className="botmsgs">
        {lines.length === 0 ? <div className="card center muted">{t('botIntro')}</div> : null}
        {lines.map((l, i) => (
          <div key={i} className={l.role === 'user' ? 'msg me' : 'msg bot'}>
            <div className="body">{l.body}</div>
            {l.role === 'bot' ? (
              <div className="meta">
                <button type="button" className="chip" onClick={() => speak(l.body, isArabic(l.body) ? 'ar-EG' : 'en-US')}>{t('botSpeak')}</button>
              </div>
            ) : null}
          </div>
        ))}
        {busy ? <div className="msg bot"><div className="body muted">{t('botThinking')}</div></div> : null}
        <div ref={end} />
      </div>

      {note ? <div className="notice"><span>{note}</span></div> : null}

      {lines.length === 0 && !off ? (
        <div className="sugg">
          {[t('botSuggest1'), t('botSuggest2'), t('botSuggest3')].map((s) => (
            <button key={s} type="button" className="chip" onClick={() => send(s)}>{s}</button>
          ))}
        </div>
      ) : null}

      {!off && !activity ? (
        <div className="sugg" role="group" aria-label={t('botCap')}>
          {CAPS.map((m) => (
            <button key={m} type="button" className="chip" aria-pressed={cap === m}
              onClick={() => { setCap(m); send(t('botGo_' + m), m); }}>{t('botCap_' + m)}</button>
          ))}
        </div>
      ) : null}

      <form className="botinput" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input className="input" value={text} placeholder={t('botPh')} onChange={(e) => setText(e.target.value)} maxLength={600} aria-label={t('botPh')} />
        <button type="submit" className="btn primary" disabled={busy || off || !text.trim()}>{t('botSend')}</button>
      </form>
      <p className="muted tiny center">{t('botHint')}</p>
      {activity ? <Link className="btn ghost" to="/bot">{t('botNewChat')}</Link> : null}
    </div>
  );
}
