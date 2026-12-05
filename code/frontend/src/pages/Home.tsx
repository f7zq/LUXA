import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { Feed } from '../feed/Feed';
import { Icon } from '../components/Icon';

const ICONS = {
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8m13 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  game: 'M6 12h4m-2-2v4m6-1h.01M18 13h.01M7.5 5h9A4.5 4.5 0 0 1 21 9.5v5A4.5 4.5 0 0 1 16.5 19h-9A4.5 4.5 0 0 1 3 14.5v-5A4.5 4.5 0 0 1 7.5 5z',
  learn: 'M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h13',
  spark: 'm12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3zm7 12 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z',
};

export function Home() {
  const { t, lang } = useSettings();
  const { status } = useAuth();
  useTitle(status === 'in' ? t('feedTitle') : 'LUXA — Learn, play, connect');

  // A signed-in member lands in the social feed, not on a separate academy welcome screen.
  if (status === 'in') return <Feed />;
  if (status === 'loading') return <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;

  const ar = lang === 'ar';
  return (
    <div className="landing-page">
      <section className="landing-hero">
        <div className="landing-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> {ar ? 'مجتمعك، اهتماماتك، ومساحة للنمو' : 'YOUR COMMUNITY. YOUR GAME. YOUR JOURNEY.'}</span>
          <h1>{ar ? <>تواصل مع مجتمعك.<br /><em>وتعلّم من كل تجربة.</em></> : <>Learn together.<br /><em>Play to grow.</em></>}</h1>
          <p>{ar ? 'LUXA مساحة اجتماعية تجمع الأشخاص والمنشورات والمحادثات والألعاب، وتمنحك فرصًا ممتعة لممارسة الإنجليزية كل يوم.' : 'LUXA brings friends, stories, learning, games and challenges together in one social space.'}</p>
          <div className="landing-actions">
            <Link className="btn primary landing-cta" to="/register">{ar ? 'ابدأ رحلتك مجانًا' : 'Join for free'} <span aria-hidden="true">{ar ? '←' : '→'}</span></Link>
            <Link className="landing-login" to="/login">{ar ? 'لديك حساب بالفعل؟ سجّل الدخول' : 'Already a member? Sign in'}</Link>
          </div>
          <div className="landing-proof"><span className="proof-avatars"><i>ل</i><i>م</i><i>ع</i></span><span>{ar ? 'تواصل، شارك، واكتشف شيئًا جديدًا كل يوم' : 'Learn, share and challenge your community'}</span></div>
        </div>
        <div className="landing-art" aria-label={ar ? 'مساحة اجتماعية للتواصل والاكتشاف والتعلّم' : 'A social learning universe'}>
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="art-core"><div className="art-core-glow" /><svg className="art-symbol" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 10v22c0 3 2 5 5 5h15M14 10l17 4"/><circle cx="14" cy="10" r="3.5"/><circle cx="31" cy="14" r="4.5"/><circle cx="34" cy="37" r="3.5"/></svg><span className="art-core-caption">LEARN • PLAY • CONNECT</span></div>
          <div className="float-card float-social"><span className="float-icon"><Icon d={ICONS.people} /></span><b>{ar ? 'مجتمعك' : 'Your people'}</b><small>{ar ? 'أصدقاء وأفكار' : 'Friends & ideas'}</small></div>
          <div className="float-card float-game"><span className="float-icon"><Icon d={ICONS.game} /></span><b>{ar ? 'تحديات' : 'Challenges'}</b><small>{ar ? 'العب وتقدم' : 'Play & progress'}</small></div>
          <div className="float-card float-learn"><span className="float-icon"><Icon d={ICONS.learn} /></span><b>{ar ? 'تعلم يومي' : 'Daily learning'}</b><small>{ar ? 'خطوة كل يوم' : 'One step a day'}</small></div>
          <div className="float-spark"><Icon d={ICONS.spark} /></div>
        </div>
      </section>

      <section className="landing-features">
        <div className="section-heading"><span className="eyebrow">{ar ? 'مساحة واحدة تجمع اهتماماتك' : 'ONE PLACE. MANY WAYS TO GROW.'}</span><h2>{ar ? 'مجتمع واحد، وتجارب كثيرة' : 'More than a learning app'}</h2><p>{ar ? 'تواصل مع الآخرين، واكتشف مجتمعات جديدة، وشارك في تجارب ممتعة.' : 'A social world with something new to discover.'}</p></div>
        <div className="feature-grid">
          <article className="feature-card feature-community"><span className="feature-icon"><Icon d={ICONS.people} /></span><h3>{ar ? 'مجتمع حقيقي' : 'A real community'}</h3><p>{ar ? 'شارك أفكارك ومنشوراتك، وتابع الأشخاص والموضوعات التي تهمك.' : 'Share ideas, follow friends and celebrate wins.'}</p></article>
          <article className="feature-card feature-games"><span className="feature-icon"><Icon d={ICONS.game} /></span><h3>{ar ? 'ألعاب وتحديات' : 'Games that teach'}</h3><p>{ar ? 'شارك في تحديات فردية وجماعية، وتعلّم أثناء اللعب.' : 'Solo and team challenges that make learning fun.'}</p></article>
          <article className="feature-card feature-learn"><span className="feature-icon"><Icon d={ICONS.learn} /></span><h3>{ar ? 'تعلّم وفق وتيرتك' : 'Progress your way'}</h3><p>{ar ? 'مسارات وأنشطة تساعدك على تطوير مهاراتك ومتابعة تقدمك.' : 'Lessons, skills and levels that track your growth.'}</p></article>
        </div>
      </section>
      <section className="landing-bottom"><div><span className="eyebrow">{ar ? 'جاهز تبدأ؟' : 'READY WHEN YOU ARE'}</span><h2>{ar ? 'ابدأ رحلتك الاجتماعية في LUXA.' : 'Your place is waiting in LUXA.'}</h2></div><Link className="btn primary landing-cta" to="/register">{ar ? 'انضم مجانًا' : 'Join LUXA'} <span aria-hidden="true">{ar ? '←' : '→'}</span></Link></section>
    </div>
  );
}
