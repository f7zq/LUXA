// The floating LUXA companion: draggable, remembered on either side of the screen, and opening a compact chat panel.
// It never navigates away from the page. RobotDoor decides which routes may show it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSettings } from '../settings';
import { Bot } from '../bot/Chat';
import Robot3D from './Robot3D';

type Spot = { side: 'start' | 'end'; bottom: number };
const KEY = 'luxa.robotdock.spot';
const EDGE = 12;

function read(): Spot {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Spot;
      if ((s.side === 'start' || s.side === 'end') && typeof s.bottom === 'number' && isFinite(s.bottom)) return s;
    }
  } catch { /* A blocked or invalid store uses the default corner. */ }
  return { side: 'start', bottom: -1 };
}

export function RobotDock() {
  const { t } = useSettings();
  const el = useRef<HTMLButtonElement | null>(null);
  const [spot, setSpot] = useState<Spot>(read);
  const [open, setOpen] = useState(false);
  const drag = useRef({ on: false, moved: false, x: 0, y: 0, bottom: 0, side: 'start' as 'start' | 'end' });

  const floor = useCallback(() => {
    const bar = document.querySelector('.tabbar');
    const h = bar ? bar.getBoundingClientRect().height : 0;
    return Math.round(h) + EDGE;
  }, []);

  const place = useCallback((s: Spot) => {
    const node = el.current;
    if (!node) return;
    const renderedSize = node.getBoundingClientRect().height || 58;
    const max = Math.max(floor(), window.innerHeight - renderedSize - EDGE);
    const bottom = Math.min(Math.max(s.bottom < 0 ? floor() : s.bottom, EDGE), max);
    node.dataset.side = s.side;
    node.style.setProperty('--dock-bottom', bottom + 'px');
    return bottom;
  }, [floor]);

  useEffect(() => { place(spot); }, [spot, place]);
  useEffect(() => {
    const onResize = () => setSpot((s) => ({ ...s, bottom: place(s) ?? s.bottom }));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [place]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const down = (e: React.PointerEvent<HTMLButtonElement>) => {
    const node = el.current;
    if (!node) return;
    const r = node.getBoundingClientRect();
    drag.current = { on: true, moved: false, x: e.clientX, y: e.clientY, bottom: window.innerHeight - r.bottom, side: (node.dataset.side as 'start' | 'end') ?? 'start' };
    node.setPointerCapture(e.pointerId);
  };

  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d.on) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    d.moved = true;
    const node = el.current;
    if (!node) return;
    node.dataset.dragging = '1';
    node.style.setProperty('--dock-bottom', place({ side: d.side, bottom: d.bottom - dy }) + 'px');
  };

  const up = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    const node = el.current;
    if (!d.on || !node) return;
    d.on = false;
    node.releasePointerCapture?.(e.pointerId);
    if (!d.moved) { delete node.dataset.dragging; return; }
    const r = node.getBoundingClientRect();
    const side: 'start' | 'end' = e.clientX < window.innerWidth / 2 ? 'start' : 'end';
    const bottom = Math.round(window.innerHeight - r.bottom);
    delete node.dataset.dragging;
    setSpot({ side, bottom });
    try { localStorage.setItem(KEY, JSON.stringify({ side, bottom })); } catch { /* The spot will reset on the next visit. */ }
  };

  // Keyboard users can reposition the companion without needing a pointer or touch screen.
  const moveByKeyboard = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const rtl = getComputedStyle(document.documentElement).direction === 'rtl';
    const side = e.key === 'ArrowLeft' ? (rtl ? 'end' : 'start')
      : e.key === 'ArrowRight' ? (rtl ? 'start' : 'end') : spot.side;
    const currentBottom = spot.bottom < 0 ? floor() : spot.bottom;
    const delta = e.key === 'ArrowUp' ? 24 : e.key === 'ArrowDown' ? -24 : 0;
    const next = { side, bottom: place({ side, bottom: currentBottom + delta }) ?? currentBottom + delta };
    setSpot(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Position remains available until reload. */ }
  };

  const renderedSize = el.current?.getBoundingClientRect().height || 58;
  const baseBottom = spot.bottom < 0 ? floor() : spot.bottom;
  const nearTop = baseBottom > window.innerHeight * 0.55;
  const panelStyle: React.CSSProperties = nearTop
    ? { top: `calc(${Math.max(EDGE, window.innerHeight - baseBottom + 8)}px)`, bottom: EDGE }
    : { bottom: `${baseBottom + renderedSize + 8}px`, top: EDGE };

  return (
    <>
      <button
        ref={el}
        type="button"
        className="robotdock"
        aria-label={t('botOpen')}
        aria-expanded={open}
        aria-controls="luxa-bot-float"
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        onKeyDown={moveByKeyboard}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={() => {
          if (drag.current.moved) { drag.current.moved = false; return; }
          setOpen((v) => !v);
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        <span className="robotdock-face" aria-hidden="true"><Robot3D size="small" alt="" /></span>
      </button>
      {open ? (
        <section id="luxa-bot-float" className="bot-float-panel" data-side={spot.side} style={panelStyle} role="dialog" aria-label={t('botName')} aria-modal="false">
          <header className="bot-float-top">
            <b>{t('botName')}</b>
            <button type="button" className="iconbtn" aria-label={t('close')} onClick={() => setOpen(false)}>×</button>
          </header>
          <div className="bot-float-content"><Bot embedded /></div>
        </section>
      ) : null}
    </>
  );
}
