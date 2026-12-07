'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { LoadingDots } from './loading-dots';

type ToastKind = 'info' | 'success' | 'error';
type Toast = { id: string; message: string; kind: ToastKind };
type ToastContextValue = { showToast: (message: string, kind?: ToastKind, duration?: number) => void; dismissToast: (id: string) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismissToast = useCallback((id: string) => {
    setToasts(current => current.filter(toast => toast.id !== id));
  }, []);
  const showToast = useCallback((message: string, kind: ToastKind = 'info', duration = 4_500) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts(current => [...current.slice(-2), { id, message, kind }]);
    window.setTimeout(() => dismissToast(id), duration);
  }, [dismissToast]);
  const value = useMemo(() => ({ showToast, dismissToast }), [dismissToast, showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-viewport" aria-live="polite" aria-atomic="false">
        {toasts.map(toast => (
          <div key={toast.id} className={`site-toast site-toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
            <span className="site-toast-mark" aria-hidden="true">{toast.kind === 'success' ? '✓' : toast.kind === 'error' ? '!' : 'i'}</span>
            <p>{toast.message}</p>
            <button type="button" onClick={() => dismissToast(toast.id)} aria-label="Dismiss notification">×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

export function NavigationFeedback() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const locationKey = `${pathname}?${searchParams.toString()}`;
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setPending(false);
  }, [locationKey]);

  useEffect(() => {
    let timer: number | undefined;
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target.closest('a[href]') as HTMLAnchorElement | null : null;
      if (!target || target.target === '_blank' || target.hasAttribute('download')) return;
      const next = new URL(target.href, window.location.href);
      if (next.origin !== window.location.origin) return;
      const current = `${window.location.pathname}${window.location.search}`;
      if (`${next.pathname}${next.search}` === current) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setPending(true), 90);
    };
    window.addEventListener('click', handleClick);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  if (!pending) return null;
  return <div className="navigation-loader" aria-label="Loading page"><LoadingDots label="Loading page" /></div>;
}
