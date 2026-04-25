import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

type ToastKind = 'success' | 'error' | 'info';
type Toast = { id: number; kind: ToastKind; message: string };

type ToastContextValue = {
  show: (message: string, kind?: ToastKind) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

let nextId = 1;

export function ToasterProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = nextId++;
    setToasts((t) => [...t, { id, kind, message }]);
    // Auto-dismiss after 3s
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 3000);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {/* Render toasts — top on mobile (avoids bottom-nav overlap), bottom-right on desktop */}
      <div
        className="fixed top-4 inset-x-4 md:inset-x-auto md:right-4 md:top-auto md:bottom-4 z-50 flex flex-col gap-2 pointer-events-none"
        data-testid="toaster"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            data-testid={`toast-${t.kind}`}
            className={`pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-lg backdrop-blur ${
              t.kind === 'success'
                ? 'bg-emerald-700/90 text-emerald-50'
                : t.kind === 'error'
                  ? 'bg-red-700/90 text-red-50'
                  : 'bg-slate-800/90 text-slate-100'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToasterProvider>');
  return ctx;
}
