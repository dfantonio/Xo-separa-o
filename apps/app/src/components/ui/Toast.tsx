import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import styles from './Toast.module.css';

export interface ToastData {
  id: number;
  message: string;
  tone?: 'info' | 'success' | 'error';
}

interface ToastContextValue {
  show: (message: string, tone?: ToastData['tone']) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const value = useMemo<ToastContextValue>(
    () => ({
      show(message, tone = 'info') {
        const id = Date.now();
        setToasts((current) => [...current, { id, message, tone }]);
        window.setTimeout(() => {
          setToasts((current) => current.filter((toast) => toast.id !== id));
        }, 4000);
      },
    }),
    [],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" className={styles.stack}>
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={[styles.toast, styles[toast.tone ?? 'info']].join(' ')}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}
