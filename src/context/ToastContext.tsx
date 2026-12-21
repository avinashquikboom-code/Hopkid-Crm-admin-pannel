import React, { createContext, useCallback, useContext, useState } from 'react';
import { RiCheckboxCircleLine, RiErrorWarningLine, RiInformationLine } from '../components/common/FaIcons';

type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed right-4 bottom-4 z-50 flex flex-col gap-2 no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-bold shadow-lg border transition-all ${
              t.type === 'success'
                ? 'bg-[#EBF7F4] text-[#057A70] border-[#3BA38B]/30'
                : t.type === 'error'
                ? 'bg-rose-50 text-[#DB1215] border-rose-200'
                : 'bg-white text-[#242424] border-[#EBEBEB]'
            }`}
          >
            {t.type === 'success' ? (
              <RiCheckboxCircleLine className="h-5 w-5 text-[#22C55E] shrink-0" />
            ) : t.type === 'error' ? (
              <RiErrorWarningLine className="h-5 w-5 text-[#DB1215] shrink-0" />
            ) : (
              <RiInformationLine className="h-5 w-5 text-[#3BA38B] shrink-0" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
