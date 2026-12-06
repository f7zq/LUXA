import { useSearchParams } from 'react-router-dom';
import { LegalLayout } from '../ui/LegalLayout';
import { ConsentGate } from '../ui/ConsentGate';
import { useI18n } from '../i18n';

/* The two policy pages. Both are drawn by one screen from the dictionary, so a new section is a copy change
   in src/content and never a layout change here. The terms page carries the agreement step; the privacy page
   does not, because nothing is agreed there. */
type Doc = {
  title: string;
  updated: string;
  intro: string;
  sections: readonly { title: string; body: readonly string[] }[];
};

function LegalScreen({ doc, bar = false }: { doc: Doc; bar?: boolean }) {
  return (
    <LegalLayout bar={bar}>
      <h1 className="m-0 text-hero font-bold">{doc.title}</h1>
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
function useOrigin(): '/register' | '/login' | null {
  const [params] = useSearchParams();
  const from = params.get('from');
  return from === '/register' || from === '/login' ? from : null;
}

export function Terms() {
  const { t } = useI18n();
  const from = useOrigin();

  if (from !== '/register') return <LegalScreen doc={t.legal.terms} />;

  return (
    <>
      <LegalScreen doc={t.legal.terms} bar />
      <ConsentGate from="/register" />
    </>
  );
}

export function Privacy() {
  const { t } = useI18n();
  return <LegalScreen doc={t.legal.privacy} />;
}
