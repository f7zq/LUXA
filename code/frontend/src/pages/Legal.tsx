import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { privacy, terms } from './legal';
import { publicPage, publicContact } from './api';
import { useTitle } from '../useTitle';
import { adConsent } from '../ads/AdSlot';

export function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  const { lang, t } = useSettings();
  const secs = (kind === 'privacy' ? privacy : terms)[lang];
  const title = t(kind === 'privacy' ? 'privacyTitle' : 'termsTitle');
  useTitle(title);
  // The owner's own text replaces the sections while it is set; empty means the built-in page stays as it is.
  const [own, setOwn] = useState('');
  const [email, setEmail] = useState('');
  useEffect(() => {
    let alive = true;
    publicPage(kind).then((r) => { if (alive) setOwn(r.body ?? ''); }).catch(() => { /* the built-in text is enough */ });
    publicContact().then((c) => { if (alive) setEmail(c.email ?? ''); }).catch(() => { /* no contact row is shown */ });
    return () => { alive = false; };
  }, [kind]);
  // The answer to the ad question is kept on the device, so the way to change it lives here rather than in a menu.
  const [answered, setAnswered] = useState(() => kind === 'privacy' && adConsent() !== null);
  const resetConsent = () => {
    try { localStorage.removeItem('luxa.ads.consent'); } catch { /* storage blocked: nothing to reset */ }
    setAnswered(false);
  };
  const paras = own.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
  if (paras.length > 0) {
    return (
      <article className="prose">
        <h1>{title}</h1>
        {paras.map((x, i) => <p key={i}>{x}</p>)}
      </article>
    );
  }
  return (
    <article className="prose">
      <h1>{title}</h1>
      {secs.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.ul && <ul>{s.ul.map((x) => <li key={x}>{x}</li>)}</ul>}
          {(s.h === 'الكوكيز والإعلانات المخصصة' || s.h === 'Cookies and personalized ads') && answered
            ? <button type="button" className="btn ghost sm" onClick={resetConsent}>{t('adConsentChange')}</button>
            : null}
          {s.h === 'التواصل' || s.h === 'Contact'
            ? <p>{s.p}{email ? <> <a href={'mailto:' + email} dir="ltr">{email}</a></> : null}</p>
            : s.p && <p>{s.p}</p>}
        </section>
      ))}
    </article>
  );
}
