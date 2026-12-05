import { useCallback, useEffect, useState } from 'react';
import { useSettings } from '../settings';
import { useTitle } from '../useTitle';
import { useAuth } from '../auth/AuthProvider';
import { isAalGate } from '../auth/api';
import { adminGameAccess, setAllGamesAccess, setGameAccess, type AdminGameAccess, type GameAccessMode } from './api';

export function GameAccess() {
  const { t, lang } = useSettings();
  const { me } = useAuth();
  const owner = !!me?.roles?.includes('owner');
  useTitle(lang === 'ar' ? 'التحكم في إتاحة الألعاب' : 'Game access control');
  const [items, setItems] = useState<AdminGameAccess[] | null>(null);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [denied, setDenied] = useState(false);
  const ar = lang === 'ar';
  const load = useCallback(() => {
    adminGameAccess().then(setItems).catch((e: unknown) => {
      if (isAalGate(e)) setDenied(true);
      else setNote(ar ? 'تعذر تحميل إعدادات الألعاب.' : 'Could not load game settings.');
    });
  }, [ar]);
  useEffect(() => { if (owner) load(); }, [owner, load]);

  const saveOne = async (id: string, mode: GameAccessMode) => {
    setBusy(id); setNote('');
    try {
      await setGameAccess(id, mode);
      setItems((old) => old?.map((g) => g.id === id ? { ...g, access_mode: mode } : g) ?? null);
      setNote(ar ? 'تم حفظ إعداد اللعبة.' : 'Game setting saved.');
    } catch (e) {
      if (isAalGate(e)) setDenied(true);
      else setNote(ar ? 'تعذر حفظ الإعداد.' : 'Could not save the setting.');
    } finally { setBusy(''); }
  };
  const saveAll = async (mode: GameAccessMode) => {
    if (!window.confirm(ar ? 'سيتم تطبيق الاختيار على كل الألعاب. هل تريد المتابعة؟' : 'This applies to every game. Continue?')) return;
    setBusy('all'); setNote('');
    try {
      await setAllGamesAccess(mode);
      setItems((old) => old?.map((g) => ({ ...g, access_mode: mode })) ?? null);
      setNote(ar ? 'تم تحديث كل الألعاب.' : 'All games updated.');
    } catch (e) {
      if (isAalGate(e)) setDenied(true);
      else setNote(ar ? 'تعذر تحديث الألعاب.' : 'Could not update games.');
    } finally { setBusy(''); }
  };

  if (!owner) return <p className="card muted">{t('adminOnly')}</p>;
  if (denied) return <p className="card muted">{t('adminNeedsAal2')}</p>;
  return <div className="stack">
    <h1>{ar ? 'التحكم في إتاحة الألعاب' : 'Game access control'}</h1>
    <p className="muted tiny">{ar ? 'تُطبّق الصلاحيات على السيرفر نفسه. الوضع الافتراضي يحافظ على تصنيف كل لعبة الحالي. Premium لا يفتح ميزة لأي عضو إلا باشتراك نشط.' : 'Access is enforced by the server. Defaults preserve each game’s current tier. Premium access requires an active subscription.'}</p>
    {note ? <p className="chip" role="status">{note}</p> : null}
    <section className="card stack">
      <b>{ar ? 'تطبيق على كل الألعاب' : 'Apply to all games'}</b>
      <div className="row wrap">
        <button className="btn sm" disabled={!!busy} onClick={() => void saveAll('free')}>{ar ? 'كلها مجانية' : 'All free'}</button>
        <button className="btn sm ghost" disabled={!!busy} onClick={() => void saveAll('premium')}>Premium</button>
        <button className="btn sm ghost" disabled={!!busy} onClick={() => void saveAll('disabled')}>{ar ? 'إيقاف الكل' : 'Disable all'}</button>
      </div>
    </section>
    {!items ? <div className="skeleton" /> : items.map((game) => <section className="card stack" key={game.id}>
      <div className="row between wrap"><b>{ar ? game.title : game.title_en}</b><span className="muted tiny" dir="ltr">{game.id}</span></div>
      <label className="muted tiny">{ar ? 'إتاحة اللعبة' : 'Game availability'}
        <select className="input" value={game.access_mode} disabled={!!busy} onChange={(e) => void saveOne(game.id, e.target.value as GameAccessMode)}>
          <option value="free">{ar ? 'مجانية للجميع' : 'Free for everyone'}</option>
          <option value="premium">Premium</option>
          <option value="disabled">{ar ? 'متوقفة' : 'Disabled'}</option>
        </select>
      </label>
      {game.access_mode !== game.default_mode ? <span className="muted tiny">{ar ? 'تم تخصيصها عن الوضع الافتراضي' : 'Custom override from default'}</span> : null}
    </section>)}
  </div>;
}
