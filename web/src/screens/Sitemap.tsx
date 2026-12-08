import { Link } from 'react-router-dom';
import { LegalLayout } from '../ui/LegalLayout';
import { BackLink } from '../ui/ScreenLinks';
import { useI18n } from '../i18n';

/* Every page in one place. The list lives in the dictionary, so a route that moves is a copy change here and
   nothing goes stale on the page. */
export function Sitemap() {
  const { t } = useI18n();
  const s = t.sitemap;
  return (
    <LegalLayout footerLinks={false}>
      <BackLink to="/" />
      <h1 className="m-0 mt-3 text-hero font-bold">{s.title}</h1>
      <p className="mb-0 mt-3 text-base2 leading-[1.95] text-ink2">{s.intro}</p>
      {s.groups.map((group) => (
        <section key={group.label} className="mt-8">
          <h2 className="m-0 text-base2 font-bold text-ink">{group.label}</h2>
          <ul className="m-0 mt-2 grid list-none grid-cols-1 gap-x-6 gap-y-1.5 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {group.links.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="tap24 text-base2 text-goldBright underline-offset-4 hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </LegalLayout>
  );
}
