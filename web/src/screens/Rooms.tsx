import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { useI18n } from '../i18n';
import { Icon } from '../ui/icons';
import { useStored } from '../lib/useStored';

/* The voice rooms list. The speaker and listener counts are the length of the member lists the build already
   carries, so nothing here is a number someone made up. */
export function Rooms() {
  const { t } = useI18n();
  const r = t.rooms;
  /* النموذج ظاهر بدل سطر الإفصاح: اسم الغرفة وزر إنشاء، والغرفة الجديدة تتخزن بمفتاحها وتظهر في القايمة */
  const [form, setForm] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [made, setMade] = useStored<{ id: string; name: string }[]>('luxa-made-rooms', []);
  const created = made.map((m) => ({ id: m.id, name: m.name, topic: '', state: 'scheduled' as const, when: '', speakers: [] as string[], listeners: [] as string[] }));
  type Row = { id: string; name: string; topic: string; state: string; when: string; speakers: readonly string[]; listeners: readonly string[] };
  const rooms: Row[] = [...created, ...(r.list as unknown as Row[])];

  return (
    <Shell
      path="/rooms"
      head={<h1 className="m-0 min-w-0 text-title font-bold leading-[1.3] text-ink">{r.title}</h1>}
    >
      <div className="flex flex-col gap-3">
        <p className="m-0 text-meta leading-[1.9] text-ink3">{r.sub}</p>
        <div className="flex justify-start">
          <button
            type="button"
            aria-expanded={form}
            onClick={() => setForm((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gold/45 bg-gold/[0.08] px-3.5 text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
          >
            <Icon name={form ? 'close' : 'plus'} size={13} />
            {r.create}
          </button>
        </div>
        {form ? (
          <div className="flex flex-col gap-2 rounded-[10px] border border-line bg-surface2 p-3">
            <label className="flex flex-col gap-1">
              <span className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2">{r.nameLabel}</span>
              <input
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder={r.namePlaceholder}
                className="h-10 w-full rounded-[9px] border border-line bg-surface3 px-3 text-sm2 text-ink outline-none placeholder:text-ink3"
              />
            </label>
            <button
              type="button"
              disabled={!roomName.trim()}
              onClick={() => {
                const label = roomName.trim();
                if (!label) return;
                setMade([{ id: 'own-' + Date.now(), name: label }, ...made]);
                setRoomName('');
                setForm(false);
              }}
              className="h-10 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface2 disabled:text-ink3 disabled:shadow-none"
            >
              {r.submit}
            </button>
            <p className="m-0 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{r.createNote}</p>
          </div>
        ) : null}

        {rooms.length === 0 ? (
          <p className="m-0 text-meta text-ink3">{r.empty}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0 lg:grid lg:grid-cols-2">
            {rooms.map((room) => (
              <li key={room.id} className="card flex flex-col gap-2 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <b className="block text-[calc(12.5px*var(--ui-scale,1))] font-bold text-ink">{room.name}</b>
                    <span className="block text-[calc(10.5px*var(--ui-scale,1))] leading-[1.7] text-ink3">{room.topic}</span>
                  </div>
                  <span
                    className={
                      'flex-none rounded-full border px-2 py-0.5 text-[calc(9px*var(--ui-scale,1))] font-semibold ' +
                      (room.state === 'live'
                        ? 'border-gold/45 bg-gold/[0.08] text-goldBright'
                        : 'border-line text-ink3')
                    }
                  >
                    {room.state === 'live' ? r.live : r.scheduled}
                  </span>
                </div>

                {room.when ? <span className="text-[calc(10px*var(--ui-scale,1))] text-ink3">{room.when}</span> : null}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[calc(10px*var(--ui-scale,1))] text-ink3">
                  <span>
                    {r.speakers} <b className="text-ink2">{room.speakers.length}</b>
                  </span>
                  <span>
                    {r.listeners} <b className="text-ink2">{room.listeners.length}</b>
                  </span>
                </div>

                <Link
                  to={`/rooms/${room.id}`}
                  className="mt-0.5 flex h-9 items-center justify-center rounded-[9px] border border-gold/40 bg-gold/[0.08] text-[calc(11px*var(--ui-scale,1))] font-semibold text-goldBright"
                >
                  {r.join}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Shell>
  );
}
