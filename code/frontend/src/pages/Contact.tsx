// Contact page (public): the address, the phone and the site's own email, all read from the server's settings so the
// owner changes them from his panel. A row with no value is not shown: the page never invents a way to reach anyone.
import { useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { publicContact, type PublicContact } from './api';

export function Contact() {
  const { t } = useSettings();
  useTitle(t('contactTitle'));
  const [c, setC] = useState<PublicContact | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    publicContact().then((r) => { if (alive) setC(r); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const rows = c ? [
    { k: 'contactAddress', v: c.address, href: null as string | null },
    { k: 'contactPhone', v: c.phone, href: c.phone ? 'tel:' + c.phone.replace(/[^\d+]/g, '') : null },
    { k: 'contactEmail', v: c.email, href: c.email ? 'mailto:' + c.email : null },
  ].filter((r) => r.v.trim() !== '') : [];

  return (
    <div className="stack">
      <h1>{t('contactTitle')}</h1>
      <p className="muted">{t('contactIntro')}</p>
      {failed ? <div className="notice error" role="alert"><span>{t('errGeneric')}</span></div> : null}
      {rows.length ? (
        <div className="card stack">
          {rows.map((r) => (
            <div className="row between" key={r.k}>
              <span className="muted tiny">{t(r.k)}</span>
              {r.href
                ? <a dir={r.k === 'contactPhone' ? 'ltr' : undefined} href={r.href}>{r.v}</a>
                : <span>{r.v}</span>}
            </div>
          ))}
        </div>
      ) : null}
      <p className="muted tiny">{t('contactNote')}</p>
    </div>
  );
}
