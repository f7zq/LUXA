import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

/* محرر القص: الصورة جوه إطار، القارئ يكبّر ويصغّر ويسحب لحد ما الجزء اللي عايزه يبقى هو الظاهر، واللي في
   الإطار بالظبط هو اللي بيتحفظ. السحب بالماوس واللمس، والقرص بإصبعين، وفيه أزرار تكبير/تصغير وتوسيط عشان
   مش كل حاجة بالإصبع. لا يكتب أي حاجة في الستور: بيرجّع صورة واحدة جاهزة لصاحب الشاشة. */

type Props = {
  src: string;
  /** نسبة الإطار: 1 للمربع، 4 للغلاف العريض */
  aspect: number;
  outWidth: number;
  outHeight: number;
  onCancel: () => void;
  onDone: (dataUrl: string) => void;
};

const BOX = 320;

export function ImageCropper({ src, aspect, outWidth, outHeight, onCancel, onDone }: Props) {
  const { t } = useI18n();
  const c = t.cropper;
  const boxW = BOX;
  const boxH = Math.round(BOX / aspect);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const pinch = useRef<{ ids: number[]; dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setImg(image);
    image.src = src;
  }, [src]);

  const base = img ? Math.max(boxW / img.width, boxH / img.height) : 1;
  const scale = base * zoom;

  const clamp = (x: number, y: number, s: number) => {
    if (!img) return { x: 0, y: 0 };
    const overX = Math.max(0, (img.width * s - boxW) / 2);
    const overY = Math.max(0, (img.height * s - boxH) / 2);
    return { x: Math.min(overX, Math.max(-overX, x)), y: Math.min(overY, Math.max(-overY, y)) };
  };

  const setZoomClamped = (next: number) => {
    const z = Math.min(4, Math.max(1, next));
    setZoom(z);
    setPos((p) => clamp(p.x, p.y, base * z));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (pinch.current && pinch.current.ids.includes(e.pointerId)) {
      const ids = pinch.current.ids;
      if (ids.length === 2) {
        const [a, b] = ids;
        const pa = pointerPos.current[a];
        const pb = pointerPos.current[b];
        if (pa && pb) {
          const d = Math.hypot(pa.x - pb.x, pa.y - pb.y);
          if (pinch.current.dist > 0) setZoomClamped((pinch.current.zoom * d) / pinch.current.dist);
        }
      }
    }
    pointerPos.current[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (!drag.current || drag.current.id !== e.pointerId || pinch.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    setPos((p) => clamp(p.x + dx, p.y + dy, scale));
  };
  const pointerPos = useRef<Record<number, { x: number; y: number }>>({});
  const onPointerUp = (e: React.PointerEvent) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
    delete pointerPos.current[e.pointerId];
    if (pinch.current) {
      pinch.current.ids = pinch.current.ids.filter((id) => id !== e.pointerId);
      if (pinch.current.ids.length < 2) pinch.current = null;
    }
  };
  const onPointerDownCapture = (e: React.PointerEvent) => {
    pointerPos.current[e.pointerId] = { x: e.clientX, y: e.clientY };
    const ids = Object.keys(pointerPos.current).map(Number);
    if (ids.length === 2) {
      const [a, b] = ids;
      const d = Math.hypot(pointerPos.current[a].x - pointerPos.current[b].x, pointerPos.current[a].y - pointerPos.current[b].y);
      pinch.current = { ids, dist: d, zoom };
      drag.current = null;
    }
  };

  const done = () => {
    if (!img) return;
    const k = outWidth / boxW;
    const canvas = document.createElement('canvas');
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = img.width * scale * k;
    const h = img.height * scale * k;
    ctx.drawImage(img, (outWidth - w) / 2 + pos.x * k, (outHeight - h) / 2 + pos.y * k, w, h);
    onDone(canvas.toDataURL('image/jpeg', 0.88));
  };

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-bg/85 p-4" role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="w-full max-w-[360px] rounded-[14px] border border-line bg-surface p-3 shadow-pop">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-base2 font-bold text-ink">{c.title}</h2>
          <button type="button" onClick={onCancel} className="text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-goldBright">
            {c.cancel}
          </button>
        </div>
        <p className="m-0 mt-1 text-[calc(10px*var(--ui-scale,1))] leading-[1.8] text-ink3">{c.hint}</p>

        <div
          className="relative mt-2 overflow-hidden rounded-[10px] border border-gold/40 bg-surface3 touch-none select-none"
          style={{ width: boxW, height: boxH, marginInline: 'auto' }}
          onPointerDown={onPointerDown}
          onPointerDownCapture={onPointerDownCapture}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(e) => {
            e.preventDefault();
            setZoomClamped(zoom - e.deltaY / 400);
          }}
        >
          {img ? (
            <img
              src={src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute max-w-none"
              style={{
                left: '50%',
                top: '50%',
                width: img.width * scale,
                height: img.height * scale,
                transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px)`,
              }}
            />
          ) : null}
        </div>

        <div className="mt-2 flex items-center justify-center gap-2">
          <button
            type="button"
            aria-label={c.zoomOut}
            onClick={() => setZoomClamped(zoom - 0.2)}
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface2 text-ink2"
          >
            <span aria-hidden="true" className="text-[calc(16px*var(--ui-scale,1))] leading-none">−</span>
          </button>
          <button
            type="button"
            aria-label={c.center}
            onClick={() => {
              setZoom(1);
              setPos({ x: 0, y: 0 });
            }}
            className="h-9 rounded-full border border-line bg-surface2 px-3 text-[calc(10.5px*var(--ui-scale,1))] font-semibold text-ink2"
          >
            {c.center}
          </button>
          <button
            type="button"
            aria-label={c.zoomIn}
            onClick={() => setZoomClamped(zoom + 0.2)}
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface2 text-ink2"
          >
            <span aria-hidden="true" className="text-[calc(16px*var(--ui-scale,1))] leading-none">+</span>
          </button>
        </div>

        <button
          type="button"
          onClick={done}
          className="mt-2.5 h-10 w-full rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
        >
          {c.done}
        </button>
      </div>
    </div>
  );
}
