import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { useFocusTrap } from './FocusTrap';
import { members } from '../content/members';
import { stripHandle } from '../lib/mentions';

/* The invite sheet: a copyable link plus the members the app already shows, each with one button. Nothing here
   counts anything, because the build has no server to confirm an invitation was accepted. */
export function InviteDialog({
  open,
  heading,
  link,
  onClose,
}: {
  open: boolean;
  heading: string;
  link: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const copy = t.invite;
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState<string[]>([]);

  /* The keyboard stays inside the sheet while it is open, and Escape closes it. */
  const trap = useFocusTrap(open, onClose);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      setSent([]);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={trap}
      className="fixed inset-0 z-50 grid place-items-center bg-bg/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <div className="flex max-h-[86vh] w-full max-w-[440px] flex-col overflow-hidden rounded-[14px] border border-line bg-surface shadow-pop">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
          <h2 className="m-0 text-base2 font-bold text-ink">{copy.title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="grid h-8 w-8 flex-none place-items-center rounded-full border border-line text-ink3"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto p-3.5">
          <p className="m-0 text-meta leading-[1.8] text-ink3">{heading}</p>

          <div className="flex flex-col gap-1.5">
            <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">{copy.linkLabel}</span>
            <div className="flex items-center gap-2">
              <input
                readOnly
                dir="ltr"
                value={link}
                aria-label={copy.linkLabel}
                className="h-9 min-w-0 flex-1 rounded-[9px] border border-line bg-surface2 px-2.5 font-en text-[calc(10.5px*var(--ui-scale,1))] text-ink2"
              />
              <button
                type="button"
                onClick={() => {
                  const done = () => setCopied(true);
                  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(link).then(done, () => setCopied(false));
                }}
                className="h-9 flex-none rounded-[9px] border border-gold/40 bg-gold/[0.08] px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright"
              >
                {copied ? copy.copied : copy.copy}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[calc(10px*var(--ui-scale,1))] font-semibold text-ink3">{copy.friends}</span>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {members.map((m) => {
                const done = sent.includes(m.key);
                return (
                  <li
                    key={m.key}
                    className="flex items-center gap-2 rounded-[10px] border border-line bg-surface2 px-2.5 py-2"
                  >
                    <span className="grid h-7 w-7 flex-none place-items-center rounded-full border border-line bg-surface3 text-[calc(10px*var(--ui-scale,1))] font-bold text-goldBright">
                      {t.members[m.key].initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-[calc(11.5px*var(--ui-scale,1))] font-bold text-ink">{t.members[m.key].name}</b>
                      <span dir="ltr" className="block font-en text-[calc(9.5px*var(--ui-scale,1))] text-ink3">
                        {stripHandle(m.handle)}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => setSent((s) => [...s, m.key])}
                      className={
                        'h-7 flex-none rounded-full border px-2.5 text-[calc(10px*var(--ui-scale,1))] font-semibold ' +
                        (done
                          ? 'border-line text-ink3'
                          : 'border-gold/45 bg-gold/[0.08] text-goldBright')
                      }
                    >
                      {done ? copy.sent : copy.send}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
