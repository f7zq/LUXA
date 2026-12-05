// Learning home: the visual roadmap (levels + units), the daily goal, the streak, and the next lesson.
// Every state (lock, done, goal, streak) comes from the server; the page renders only.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { learnOverview, learnToday, learnUnits, weekStamps, curriculumToday, curriculumDayView, type Overview, type Today, type UnitRow, type WeekStamps, type CurriculumToday } from './api';
import Robot3D from '../components/Robot3D';
import { AdEvery } from '../ads/AdSlot';
import { Fragment } from 'react';

/** The weekday letter for one day of the strip, in the reader's own language. */
const weekday = (day: string, locale: string): string => new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(new Date(day + 'T12:00:00'));
/** The full day name and date, so the strip is readable by a screen reader and on hover. */
const dayName = (day: string, locale: string): string => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(day + 'T12:00:00'));

export function Roadmap() {
  const { t, lang } = useSettings();
  useTitle(t('learnTitle'));
  const locale = lang === 'ar' ? 'ar-EG' : 'en-GB';
  const nav = useNavigate();
  const [ov, setOv] = useState<Overview | null>(null);
  const [today, setToday] = useState<Today | null>(null);
  const [units, setUnits] = useState<UnitRow[] | null>(null);
  const [stamps, setStamps] = useState<WeekStamps | null>(null);
  const [curriculum, setCurriculum] = useState<CurriculumToday | null>(null);
  const [dayView, setDayView] = useState<CurriculumToday | null>(null);
  const [selectedDay, setSelectedDay] = useState(1);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let on = true;
    // A page load can land on a limit or a slow moment; asking once more a second later is the difference between a
    // blank error screen and the roadmap. Only the second failure is shown as an error.
    const load = async (attempt: number): Promise<void> => {
      try {
        const [o, td, plan] = await Promise.all([learnOverview(), learnToday(), curriculumToday().catch(() => null)]);
        if (!on) return;
        setOv(o); setToday(td);
        if (plan?.active) { setCurriculum(plan); const d = plan.day ?? 1; setSelectedDay(Math.min(90, d)); if (d >= 1) setDayView(await curriculumDayView(Math.min(90, d)));  }
        if (o.placed) {
          const [u, st] = await Promise.all([learnUnits(o.level), weekStamps().catch(() => null)]);
          if (!on) return;
          setUnits(u); setStamps(st);
        }
      } catch {
        if (!on) return;
        if (attempt < 1) { await new Promise((r) => setTimeout(r, 900)); return load(attempt + 1); }
        setErr(true);
      }
    };
    void load(0);
    return () => { on = false; };
  }, []);

  if (err) return <div className="empty"><p>{t('loadFailed')}</p><button type="button" className="btn" onClick={() => location.reload()}>{t('retry')}</button></div>;
  if (!ov || !today) return <div className="stack"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>;

  if (!ov.placed) {
    return (
      <div className="stack">
        <h1>{t('journey')}</h1>
        <div className="card stack">
          <p className="muted">{t('placementStart')}</p>
          <div className="ladder" aria-label={t('learningLevels')}>
            {ov.levels.map((level) => (
              <span
                key={level.level}
                className={'chip' + (level.state === 'current' ? ' solid' : '')}
                dir="ltr"
                aria-current={level.state === 'current' ? 'step' : undefined}
                title={`${level.level}: ${level.done}/${level.total}`}
              >
                {level.level}
              </span>
            ))}
          </div>
          <p className="muted tiny">{t('ladderHint')}</p>
          <button type="button" className="btn primary" onClick={() => nav('/learn/placement')}>{t('placementTitle')}</button>
        </div>
      </div>
    );
  }

  const pct = today.goal > 0 ? Math.min(100, Math.round((today.done / today.goal) * 100)) : 0;
  return (
    <div className="stack">
      <h1 className="flush">{t('journey')}: <span dir="ltr">{ov.level}</span></h1>
      <Robot3D size="small" mood="greet" alt={t('botName')} />
      <section className="card stack" aria-label={t('learningLevels')}>
        <b>{t('learningLevels')}</b>
        <div className="ladder">
          {ov.levels.map((level) => (
            <span
              key={level.level}
              className={'chip' + (level.state === 'current' ? ' solid' : '')}
              dir="ltr"
              aria-current={level.state === 'current' ? 'step' : undefined}
              title={`${level.level}: ${level.done}/${level.total}`}
            >
              {level.level}
            </span>
          ))}
        </div>
      </section>
      <div className="row wrap">
        <Link className="chip" to="/library">{t('libTitle')}</Link>
        <Link className="chip" to="/dictionary">{t('dictTitle')}</Link>
        <Link className="chip" to="/search">{t('searchTitle')}</Link>
      </div>
      <div className="card">
        <div className="row between">
          <b>{t('dailyGoal')}</b>
          <span dir="ltr" className="bigscore">{today.done} / {today.goal} {t('lessons')}</span>
        </div>
        <progress className="bar mt2" value={pct} max={100} aria-label={t('dailyGoal')} />
        <div className="row between mt3">
          <span><b dir="ltr">{today.streak}</b> {t('streakDays')}</span>
          {stamps ? <span className="muted tiny">{stamps.next_at ? t('nextReward') + ' ' + stamps.next_at + ' ' + t('daysShort') + ': +' + stamps.next_xp + ' ' + t('nextRewardPts') : t('streakTop')}</span> : null}
        </div>
        {stamps ? (
          <ul className="stamps mt3" aria-label={t('stampTitle')}>
            {stamps.days.map((d) => (
              <li key={d.day} className={'stamp' + (d.studied ? ' on' : '') + (d.today ? ' today' : '')}
                title={dayName(d.day, locale) + ' - ' + (d.studied ? t('stampStudied') : t('stampMissed')) + (d.today ? ' (' + t('stampToday') + ')' : '')}
                aria-label={dayName(d.day, locale) + ' - ' + (d.studied ? t('stampStudied') : t('stampMissed')) + (d.today ? ' (' + t('stampToday') + ')' : '')}>
                <span aria-hidden="true">{weekday(d.day, locale)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {ov.reviews_due > 0 ? (
        <div className="card row between">
          <span><b dir="ltr">{ov.reviews_due}</b> {t('reviewsDue')}</span>
          <Link className="btn ghost" to="/learn/review">{t('reviewNow')}</Link>
        </div>
      ) : null}
      {ov.continue && !curriculum?.active ? (
        <button type="button" className="btn primary" onClick={() => nav('/learn/lesson/' + encodeURIComponent(ov.continue!.activity_id))}>{t('continueLesson')}</button>
      ) : null}
      {curriculum?.active ? (
        <section className="card stack" aria-label={lang === 'ar' ? 'رحلة التسعين يومًا' : '90-day journey'}>
          <div className="row between wrap"><b>{lang === 'ar' ? 'رحلتك اليومية · 90 يومًا' : 'Your 90-day journey'}</b><span className="chip" dir="ltr">{curriculum.passed_days ?? 0} / 90</span></div>
          <progress className="bar" value={curriculum.passed_days ?? 0} max={90} aria-label={lang === 'ar' ? 'تقدم الرحلة' : 'Journey progress'} />
          <label className="stack tiny">{lang === 'ar' ? 'اليوم الحالي أو مراجعة يوم سابق' : 'Current day or previous-day review'}
            <select className="input" value={selectedDay} onChange={async (e) => { const d = Number(e.target.value); setSelectedDay(d); try { setDayView(await curriculumDayView(d)); } catch { setDayView(null); } }}>
              {Array.from({ length: Math.max(1, Math.min(90, curriculum.day ?? 1)) }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{lang === 'ar' ? 'اليوم' : 'Day'} {d}</option>)}
            </select>
          </label>
          {dayView?.items?.map((item) => <div className="row between" key={item.activity_id}>
            <span className="grow" dir="auto">{item.title}</span>
            {item.done ? <button className="btn sm ghost" type="button" onClick={() => nav('/learn/lesson/' + encodeURIComponent(item.activity_id))}>{lang === 'ar' ? 'مراجعة' : 'Review'}</button> : item.open ? <button className="btn sm primary" type="button" onClick={() => nav('/learn/lesson/' + encodeURIComponent(item.activity_id))}>{t('startLesson')}</button> : <span className="faint">{t('locked')}</span>}
          </div>)}
          {curriculum.day !== undefined && curriculum.day <= 90 && selectedDay === curriculum.day && !curriculum.available ? <p className="notice">{lang === 'ar' ? 'اليوم التالي يفتح عند منتصف الليل بتوقيت مصر بعد اجتياز اليوم السابق.' : 'The next day opens at Cairo midnight after the previous day is passed.'}</p> : null}
          {curriculum.day !== undefined && curriculum.day <= 90 && selectedDay === curriculum.day && dayView?.can_start_test ? <button type="button" className="btn primary" onClick={() => nav('/learn/day-test')}>{lang === 'ar' ? 'ابدأ اختبار اليوم' : 'Start today’s assessment'}</button> : null}
          {curriculum.day === 91 ? <p className="ok-text">{lang === 'ar' ? 'أكملت أيام الرحلة التسعين.' : 'You completed all 90 days.'}</p> : null}
        </section>
      ) : null}
      {!curriculum?.active ? <><h2>{t('units')}</h2>
      <div className="stack">
        {(units ?? []).map((u, i) => {
          const upct = u.total > 0 ? Math.round((u.done / u.total) * 100) : 0;
          return (
            <Fragment key={u.unit}>
            <Link className="card cardlink" to={'/learn/unit/' + encodeURIComponent(ov.level) + '/' + encodeURIComponent(u.unit)}>
              <div className="row between">
                <b>{u.unit}</b>
                {u.passed ? <span className="chip">{t('unitPassed')}</span> : <span className="faint" dir="ltr">{u.done} / {u.total}</span>}
              </div>
              <progress className="bar mt2" value={upct} max={100} aria-label={u.unit} />
            </Link>
            <AdEvery slot="lessons" index={i} />
            </Fragment>
          );
        })}
      </div></> : null}
    </div>
  );
}
