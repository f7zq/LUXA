import { LegalLayout } from '../ui/LegalLayout';
import { useI18n } from '../i18n';

/* The two policy pages. Both are drawn by one screen from the dictionary, so a new section is a copy change
   in src/content and never a layout change here. */
type Doc = {
  title: string;
  updated: string;
  intro: string;
  sections: readonly { title: string; body: readonly string[] }[];
};

function LegalScreen({ doc }: { doc: Doc }) {
  return (
    <LegalLayout>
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

export function Terms() {
  const { t } = useI18n();
  return <LegalScreen doc={t.legal.terms} />;
}

export function Privacy() {
  const { t } = useI18n();
  return <LegalScreen doc={t.legal.privacy} />;
}
