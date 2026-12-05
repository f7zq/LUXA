import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { isAalGate } from '../auth/api';
import { adminCurriculumCatalogue, adminCurriculumDay, adminCurriculumStatus, publishCurriculum, saveCurriculumDay, type AdminCurriculumStatus, type CurriculumAssignedItem, type CurriculumCatalogItem } from './api';

export function CurriculumAdmin() {
  const { lang } = useSettings();
  const { me } = useAuth();
  const ar = lang === 'ar';
  const owner = !!me?.roles?.includes('owner');
  useTitle(ar ? 'إدارة رحلة التعلم لمدة 90 يومًا' : '90-day learning journey');
  const [status, setStatus] = useState<AdminCurriculumStatus | null>(null);
  const [day, setDay] = useState(1);
  const [assigned, setAssigned] = useState<CurriculumAssignedItem[]>([]);
  const [catalogue, setCatalogue] = useState<CurriculumCatalogItem[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [note, setNote] = useState('');
  const locked = !!status?.published || (status?.enrolled ?? 0) > 0;

  const load = useCallback(async () => {
    try { setStatus(await adminCurriculumStatus()); const rows = await adminCurriculumDay(day); setAssigned(rows); setSelected(rows.map((item) => item.activity_id)); }
    catch (e) { if (isAalGate(e)) setDenied(true); else setNote(ar ? 'تعذر تحميل إعدادات المنهج.' : 'Could not load curriculum settings.'); }
  }, [day, ar]);
  useEffect(() => { if (owner) void load(); }, [owner, load]);

  const searchItems = async () => {
    setBusy(true); setNote('');
    try { setCatalogue(await adminCurriculumCatalogue(search.trim())); }
    catch (e) { if (isAalGate(e)) setDenied(true); else setNote(ar ? 'تعذر البحث في المحتوى.' : 'Could not search learning content.'); }
    finally { setBusy(false); }
  };
  const save = async () => {
    if (!selected.length || selected.length > 20) return;
    setBusy(true); setNote('');
    try {
      await saveCurriculumDay(day, selected);
      const rows = await adminCurriculumDay(day); setAssigned(rows); setStatus(await adminCurriculumStatus()); setSelected(rows.map((item) => item.activity_id));
      setNote(ar ? 'تم حفظ محتوى اليوم.' : 'Day content saved.');
    } catch (e) { if (isAalGate(e)) setDenied(true); else setNote(ar ? 'تعذر الحفظ. تأكد أن كل نشاط غير مخصص ليوم آخر.' : 'Save failed. Ensure each activity is not assigned to another day.'); }
    finally { setBusy(false); }
  };
  const publish = async (value: boolean) => {
    const prompt = value
      ? (ar ? 'سيتم تفعيل القفل اليومي للمتعلمين. تأكد من مراجعة توزيع الأيام الـ90. متابعة؟' : 'This activates daily learning gates. Confirm the 90-day mapping has been reviewed. Continue?')
      : (ar ? 'سيتم إيقاف القفل اليومي. متابعة؟' : 'This disables the daily gate. Continue?');
    if (!window.confirm(prompt)) return;
    setBusy(true); setNote('');
    try { await publishCurriculum(value); await load(); setNote(value ? (ar ? 'تم نشر المنهج وتفعيل القفل.' : 'Curriculum published and gates enabled.') : (ar ? 'تم إيقاف المنهج.' : 'Curriculum unpublished.')); }
    catch (e) { if (isAalGate(e)) setDenied(true); else setNote(ar ? 'لم يتم النشر. يجب أن يحتوي كل يوم على أنشطة وأسئلة تقييم كافية.' : 'Publish failed. Every day needs activities and enough assessment questions.'); }
    finally { setBusy(false); }
  };

  if (!owner) return <p className="card muted">{ar ? 'هذه الصفحة للمالك فقط.' : 'Owner only.'}</p>;
  if (denied) return <p className="card muted">{ar ? 'يلزم التحقق بخطوتين بصلاحية المالك.' : 'Owner access with second-factor verification is required.'}</p>;
  return <div className="stack">
    <h1>{ar ? 'إدارة رحلة التعلم لمدة 90 يومًا' : '90-day learning journey'}</h1>
    <p className="muted tiny">{ar ? 'لا يتم توزيع الأنشطة تلقائيًا. اختر المحتوى لكل يوم بعد مراجعته تربويًا. بعد أول تسجيل للمتعلمين تُجمّد الخريطة لمنع تغيير تقدمهم.' : 'Activities are not assigned automatically. Curate each day after pedagogical review. Once learners enrol, the map is frozen to protect their progress.'}</p>
    {status ? <section className="card stack">
      <div className="row between"><b>{ar ? 'حالة المنهج' : 'Curriculum status'}</b><span className="chip">{status.published ? (ar ? 'منشور' : 'Published') : (ar ? 'مسودة' : 'Draft')}</span></div>
      <div className="row wrap"><span className="chip" dir="ltr">{status.assigned_activities} / 90+ {ar ? 'نشاط' : 'activities'}</span><span className="chip" dir="ltr">{status.enrolled} {ar ? 'متعلم مسجل' : 'enrolled learners'}</span></div>
      <label className="stack tiny">{ar ? 'اختر اليوم' : 'Select day'}
        <select className="input" value={day} disabled={busy} onChange={async (e) => { const d = Number(e.target.value); setDay(d); setSelected([]); try { const rows = await adminCurriculumDay(d); setAssigned(rows); setSelected(rows.map((item) => item.activity_id)); } catch { setAssigned([]); } }}>
          {status.days.map((d) => <option key={d.day} value={d.day}>{ar ? 'اليوم' : 'Day'} {d.day} · {d.count} {ar ? 'نشاط' : 'activities'}</option>)}
        </select>
      </label>
      <button type="button" className="btn primary" disabled={busy || locked || status.days.some((d) => d.count === 0)} onClick={() => void publish(true)}>{ar ? 'نشر وتفعيل المنهج' : 'Publish and activate'}</button>
      {status.published ? <button type="button" className="btn ghost" disabled={busy} onClick={() => void publish(false)}>{ar ? 'إيقاف القفل اليومي' : 'Disable daily gate'}</button> : null}
      {locked ? <p className="muted tiny">{ar ? 'تم تجميد التعديلات لأن المنهج منشور أو بدأ المتعلمون التسجيل.' : 'Editing is frozen because the plan is published or learners have enrolled.'}</p> : null}
    </section> : <div className="skeleton" />}
    {note ? <p className="chip" role="status">{note}</p> : null}
    <section className="card stack">
      <div className="row between"><b>{ar ? `محتوى اليوم ${day}` : `Day ${day} content`}</b><span className="muted tiny">{assigned.length} / 20</span></div>
      {assigned.map((item) => <div className="row between" key={item.activity_id}><span dir="auto">{item.title}</span><span className="faint tiny" dir="ltr">{item.level} · {item.unit}</span></div>)}
      {!assigned.length ? <p className="muted tiny">{ar ? 'لم يتم اختيار أنشطة لهذا اليوم.' : 'No activities assigned to this day yet.'}</p> : null}
    </section>
    <section className="card stack">
      <b>{ar ? 'ابحث عن الأنشطة التعليمية' : 'Find learning activities'}</b>
      <form className="row" onSubmit={(e) => { e.preventDefault(); void searchItems(); }}>
        <input className="input grow" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={ar ? 'اسم النشاط أو رقمه...' : 'Activity title or ID...'} />
        <button className="btn" type="submit" disabled={busy}>{ar ? 'بحث' : 'Search'}</button>
      </form>
      {catalogue.map((item) => {
        const checked = selected.includes(item.activity_id);
        const elsewhere = item.assigned_day !== null && item.assigned_day !== day;
        return <label className="row between" key={item.activity_id}>
          <span className="grow"><b dir="auto">{item.title}</b><span className="faint tiny" dir="ltr">{item.level} · {item.unit} · {item.question_count} Q</span></span>
          <input type="checkbox" checked={checked} disabled={busy || locked || elsewhere} onChange={(e) => setSelected((old) => e.target.checked ? [...old, item.activity_id].slice(0,20) : old.filter((id) => id !== item.activity_id))} />
          {elsewhere ? <span className="faint tiny">{ar ? `اليوم ${item.assigned_day}` : `Day ${item.assigned_day}`}</span> : null}
        </label>;
      })}
      <button type="button" className="btn primary" disabled={busy || locked || !selected.length} onClick={() => void save()}>{ar ? `إضافة ${selected.length} نشاط لليوم ${day}` : `Save ${selected.length} activities to day ${day}`}</button>
    </section>
  </div>;
}
