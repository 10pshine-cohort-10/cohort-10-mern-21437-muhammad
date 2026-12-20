import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Toast, ToastApi, ToastContext, ToastKind } from '../context/toastContext';
import { Icon, IconName } from './Icon';

const DURATION_MS = 4500;
const MAX_TOASTS = 4;
const ICONS: Record<ToastKind, IconName> = { success: 'check', error: 'alert', info: 'clock' };

function ToastItem({ toast, onClose }: { toast: Toast; onClose: (id: number) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onClose(toast.id), DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast.id, onClose]);

  return (
    // errors interrupt, everything else waits its turn
    <div className={`toast toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
      <Icon name={ICONS[toast.kind]} size={18} />
      <span className="toast-text">{toast.message}</span>
      <button type="button" className="icon-btn icon-btn-sm" aria-label="Dismiss" onClick={() => onClose(toast.id)}>
        <Icon name="x" size={14} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const close = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = nextId.current++;
    setToasts((list) => [...list, { id, kind, message }].slice(-MAX_TOASTS));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push('success', message),
      error: (message) => push('error', message),
      info: (message) => push('info', message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onClose={close} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
