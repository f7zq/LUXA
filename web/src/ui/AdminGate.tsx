import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminCopy } from '../admin/copy';
import { staffRole } from '../admin/api';
import { useStore } from '../store';
import { Shell } from './Shell';

/* اللوحة لدور الإدارة فقط: الحساب العادي يرى بطاقة واحدة تقول ذلك، ولا تُركَّب شاشة إدارية في شجرته.
   الفرض الحقيقي يبقى على الخادم حين يوجد، وهذه بوابة الواجهة لا أكثر. */
export function AdminGate({ children }: { children: ReactNode }) {
  const { s } = useStore();
  const c = useAdminCopy();
  const nav = useNavigate();
  if (staffRole(s.profile.email)) return <>{children}</>;
  return (
    <Shell path="/admin" head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{c.gate.title}</h1>}>
      <section className="card flex flex-col items-start gap-2 p-4">
        <h2 className="m-0 text-sm2 font-bold text-ink">{c.gate.title}</h2>
        <p className="m-0 text-[calc(11px*var(--ui-scale,1))] leading-[1.9] text-ink3">{c.gate.body}</p>
        <button
          type="button"
          onClick={() => nav('/profile')}
          className="mt-1 h-11 w-full rounded-[11px] bg-goldgrad text-[calc(12px*var(--ui-scale,1))] font-bold text-goldInk"
        >
          {c.gate.back}
        </button>
      </section>
    </Shell>
  );
}
