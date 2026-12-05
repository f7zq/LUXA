// One ad place. Off means off: the component returns nothing at all, so no box, no gap and no request is left behind.
// When the owner turns ads on for staff preview, a dashed placeholder shows where the ad will sit and what it is called;
// a visitor never sees that placeholder. Personalized ads need the visitor's answer, so the default is non-personalized.
import { useEffect, useRef, useState } from 'react';
import { useSettings } from '../settings';
import { useAds } from './AdsProvider';
import type { AdPlace } from './api';

const CONSENT_KEY = 'luxa.ads.consent';
type Consent = 'yes' | 'no' | null;

export const adConsent = (): Consent => {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'yes' || v === 'no' ? v : null;
  } catch { return null; }
};

const saveConsent = (v: 'yes' | 'no') => {
  try { localStorage.setItem(CONSENT_KEY, v); } catch { /* storage blocked: the answer lasts for this page only */ }
};

declare global {
  interface Window { adsbygoogle?: unknown[] }
}

export function AdSlot({ slot, className }: { slot: AdPlace; className?: string }) {
  const { state, slot: info } = useAds();
  const { t } = useSettings();
  const box = useRef<HTMLModElement | null>(null);
  const pushed = useRef(false);
  const mine = info(slot);
  const kid = !!state.kid;
  const npa = kid || adConsent() !== 'yes';

  useEffect(() => {
    if (!mine || !mine.unit || state.test || !box.current || pushed.current) return;
    pushed.current = true;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch { /* the AdSense script is not on the page: nothing to fill, and nothing breaks */ }
  }, [mine, state.test]);

  if (!mine) return null;
  // The dashed preview shows where an ad will sit. It is for staff looking at the switch, and for the all-zeros test
  // publisher that only exists while the owner is wiring the account up; a real publisher never shows it to a visitor.
  if (state.test || state.publisher === 'ca-pub-0000000000000000') {
    return (
      <div className={'adph' + (className ? ' ' + className : '')} role="note" aria-label={t('adLabel')}>
        <span>{t('adLabel')}</span>
        <span className="tiny">{t('adPlace.' + slot)}</span>
      </div>
    );
  }
  if (!mine.unit) return null;
  return (
    <ins
      ref={box}
      className={'adsbygoogle' + (className ? ' ' + className : '')}
      data-ad-client={state.publisher}
      data-ad-slot={mine.unit}
      data-ad-format="auto"
      data-full-width-responsive="true"
      data-npa={npa ? '1' : '0'}
    />
  );
}

/** Asks once, only when ads are on, and never for a kid. Until the visitor answers, ads stay non-personalized. */
export function AdConsentBar() {
  const { state } = useAds();
  const { t } = useSettings();
  const [answer, setAnswer] = useState<Consent>(() => adConsent());
  const open = state.on && !state.kid && answer === null;
  useEffect(() => {
    if (!open) return undefined;
    document.body.dataset.adc = '1';
    return () => { delete document.body.dataset.adc; };
  }, [open]);
  if (!open) return null;
  const pick = (v: 'yes' | 'no') => { saveConsent(v); setAnswer(v); };
  return (
    <div className="adconsent" role="region" aria-label={t('adConsentTitle')}>
      <span className="tiny">{t('adConsentBody')}</span>
      <div className="row">
        <button type="button" className="btn tiny" onClick={() => pick('yes')}>{t('adConsentYes')}</button>
        <button type="button" className="btn tiny ghost" onClick={() => pick('no')}>{t('adConsentNo')}</button>
      </div>
    </div>
  );
}

/** In a list: draws the slot every `repeat` items, counting from the first. Off or between repeats means nothing at all. */
export function AdEvery({ slot, index }: { slot: AdPlace; index: number }) {
  const { slot: info } = useAds();
  const mine = info(slot);
  if (!mine || mine.repeat < 1 || (index + 1) % mine.repeat !== 0) return null;
  return <AdSlot slot={slot} />;
}
