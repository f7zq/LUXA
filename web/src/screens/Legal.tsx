import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LegalLayout } from '../ui/LegalLayout';
import { ConsentGate } from '../ui/ConsentGate';
import { useI18n } from '../i18n';
import { BackLink } from '../ui/ScreenLinks';
import { markTermsSeen } from '../consent';

/* The terms page, drawn from the dictionary, so a new section is a copy change in src/content and never a layout
   change here. The agreement step is part of the sign-up path only. */
type Doc = {
  title: string;
  updated: string;
  intro: string;
  sections: readonly { title: string; body: readonly string[] }[];
};

function LegalScreen({ doc, bar = false }: { doc: Doc; bar?: boolean }) {
  return (
    <LegalLayout bar={bar}>
      {bar ? null : <BackLink to="/" />}
      <h1 className="m-0 mt-3 text-hero font-bold">{doc.title}</h1>
      <p className="mb-0 mt-2 text-meta text-ink3">{doc.updated}</p>
      <p className="mb-0 mt-5 text-base2 leading-[1.95] text-ink2">{doc.intro}</p>

      {doc.sections.map((section) => (
        <section key={section.title} className="mt-8">
          <h2 className="m-0 text-base2 font-bold text-ink">{section.title}</h2>
          {section.body.map((paragraph) => (
            <p key={paragraph} className="mb-0 mt-2 text-base2 leading-[1.95] text-ink2">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </LegalLayout>
  );
}

/* The agreement step belongs to the sign-up path only. Read from the sign-in form, or opened directly, the
   terms are a plain information page with the ordinary way back. */
function useOrigin(): boolean {
  const [params] = useSearchParams();
  return params.get('from') === '/register';
}

/* The two information pages share the terms layout: a title, the update line, and sections read from the
   dictionary, so their copy stays a content change rather than a layout change. */
export function Privacy() {
  const { t } = useI18n();
  return <LegalScreen doc={t.legal.privacy} />;
}

export function Support() {
  const { t } = useI18n();
  return <LegalScreen doc={t.legal.support} />;
}

export function Terms() {
  const { t } = useI18n();
  const from = useOrigin();

  /* Opening the page is what unlocks the box on the sign-up form, whether it was opened from the form or in a
     tab of its own, so the record is written on arrival rather than on agreeing. */
  useEffect(() => {
    markTermsSeen();
  }, []);

  if (!from) return <LegalScreen doc={t.legal.terms} />;

  return (
    <>
      <LegalScreen doc={t.legal.terms} bar />
      <ConsentGate from="/register" />
    </>
  );
}

