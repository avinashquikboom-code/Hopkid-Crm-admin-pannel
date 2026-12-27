import React, { useEffect } from 'react';
import { RiCloseLine } from '@remixicon/react';

export interface POSActionModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  loading?: boolean;
  error?: string | null;
  children: React.ReactNode;
  bodyClassName?: string;
}

/**
 * Unified modal shell matching the Hopkid POS Online Orders popup design.
 * Provides consistent header, icon badge, close control, backdrop overlay,
 * Escape-key dismissal, body scroll lock, internal scrolling, and responsive sizing.
 */
export const POS_MODAL_DIMENSIONS = 'w-full h-[100dvh] sm:w-[90vw] sm:max-w-[1280px] sm:h-[88dvh]';

export const POSActionModal: React.FC<POSActionModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon: Icon,
  headerActions,
  footer,
  loading = false,
  error = null,
  children,
  bodyClassName = 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden',
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex flex-col overflow-hidden bg-white shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:pt-0 sm:pb-0 ${POS_MODAL_DIMENSIONS} sm:rounded-2xl sm:border sm:border-[#E5E7EB]`}
      >
        {/* Standardized Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon && (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#3C9F89]">
                <Icon className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-base font-extrabold text-[#1F2937]">{title}</h2>
              {subtitle && (
                <div className="truncate text-[11px] font-medium text-[#6B7280]">{subtitle}</div>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#1F2937] cursor-pointer"
            >
              <RiCloseLine className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Optional Error Banner */}
        {error && (
          <div className="mx-4 mt-3 shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 sm:mx-5">
            {error}
          </div>
        )}

        {/* Body */}
        <div className={bodyClassName}>
          {loading ? (
            <div className="flex h-full min-h-[200px] items-center justify-center text-xs font-semibold text-[#6B7280]">
              Loading…
            </div>
          ) : (
            children
          )}
        </div>

        {/* Optional Footer */}
        {footer && (
          <div className="shrink-0 border-t border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 sm:px-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
