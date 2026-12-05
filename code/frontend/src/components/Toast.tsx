import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSettings } from '../settings';

type Kind = 'info' | 'error';
type Item = { id: number; msg: string; kind: Kind };
type Ctx = { toast: (msg: string, kind?: Kind) => void };
const ToastCtx = createContext<Ctx | null>(null);
export function useToast(): Ctx {
  const c = useContext(ToastCtx);
  if (!c) throw new Error('ToastProvider missing');
  return c;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const n = useRef(0);
  const { t } = useSettings();

  const toast = useCallback((msg: string, kind: Kind = 'info') => {
    const id = ++n.current;
    setItems((s) => [...s, { id, msg, kind }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4200);
  }, []);

  useEffect(() => {
    const friendly = () => (navigator.onLine === false ? t('errNetwork') : t('errGeneric'));
    const onErr = () => toast(friendly(), 'error');
    const onOff = () => toast(t('offline'), 'error');
    const onOn = () => toast(t('online'));
    addEventListener('error', onErr);
    addEventListener('unhandledrejection', onErr);
    addEventListener('offline', onOff);
    addEventListener('online', onOn);
    return () => {
      removeEventListener('error', onErr);
      removeEventListener('unhandledrejection', onErr);
      removeEventListener('offline', onOff);
      removeEventListener('online', onOn);
    };
  }, [toast, t]);

  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={'toast' + (i.kind === 'error' ? ' error' : '')}>{i.msg}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
