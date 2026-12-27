import React, { useEffect, useRef, useState } from 'react';
import { RiAddLine, RiRefreshLine, RiSearchLine } from '@/shared/components/FaIcons';
import { contactsApi } from '@/features/contacts/api';

interface CustomerAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (customer: any) => void;
  onAddNew: (prefill: { name?: string; mobile?: string }) => void;
  onEnterLookup?: (value: string) => void;
  selectedCustomer: any | null;
  disabled?: boolean;
  disabledTitle?: string;
  placeholder?: string;
}

function highlightMatch(text: string, query: string) {
  const clean = query.trim();
  if (!clean) return text;
  const idx = text.toLowerCase().indexOf(clean.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-[#EBF7F4] px-0.5 font-extrabold text-[#3C9F89]">
        {text.slice(idx, idx + clean.length)}
      </mark>
      {text.slice(idx + clean.length)}
    </>
  );
}

export const CustomerAutocomplete: React.FC<CustomerAutocompleteProps> = ({
  value,
  onChange,
  onSelect,
  onAddNew,
  onEnterLookup,
  selectedCustomer,
  disabled = false,
  disabledTitle,
  placeholder = 'Customer Name / Mobile...',
}) => {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchedQuery, setSearchedQuery] = useState('');
  const [retryTick, setRetryTick] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (disabled) {
      setOpen(false);
      return;
    }
    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      setError(null);
      setLoading(false);
      setSearchedQuery('');
      return;
    }

    // Avoid re-opening dropdown immediately after choosing the selected customer.
    if (
      selectedCustomer &&
      (q === String(selectedCustomer.mobile || '').trim() || q === String(selectedCustomer.name || '').trim())
    ) {
      return;
    }

    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    const timer = setTimeout(async () => {
      try {
        const list = await contactsApi.searchCustomers(q, 10);
        if (seq !== seqRef.current) return; // Ignore stale responses.
        setResults(list);
        setSearchedQuery(q);
        setActiveIndex(list.length > 0 ? 0 : -1);
        setOpen(true);
      } catch (err: any) {
        if (seq !== seqRef.current) return;
        setResults([]);
        setError(err?.message || 'Unable to search customers.');
        setOpen(true);
      } finally {
        if (seq === seqRef.current) setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [value, disabled, selectedCustomer, retryTick]);

  const handleAddNewClick = () => {
    const clean = value.trim();
    const digitsOnly = clean.replace(/\D/g, '');
    const isPhone = digitsOnly.length >= 4 && digitsOnly.length >= clean.replace(/[\s+\-()]/g, '').length;
    setOpen(false);
    onAddNew(isPhone ? { mobile: digitsOnly.slice(-10) } : { name: clean });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        if (results.length > 0 || value.trim().length >= 2) setOpen(true);
        return;
      }
      setActiveIndex((prev) => (prev + 1) % Math.max(1, results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open || results.length === 0) return;
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && activeIndex >= 0 && results[activeIndex]) {
        onSelect(results[activeIndex]);
        setOpen(false);
        return;
      }
      if (onEnterLookup) {
        setOpen(false);
        onEnterLookup(value);
      }
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <RiSearchLine className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
      <input
        value={value}
        disabled={disabled}
        title={disabled ? disabledTitle : undefined}
        onChange={(e) => {
          onChange(e.target.value);
          if (!disabled && e.target.value.trim().length >= 2) setOpen(true);
        }}
        onFocus={() => {
          if (!disabled && value.trim().length >= 2 && (results.length > 0 || error || searchedQuery)) {
            setOpen(true);
          }
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={`w-full rounded-xl border bg-[#F9FAFB] py-2 pl-8 pr-7 text-xs font-semibold text-[#111827] placeholder:text-[#9CA3AF] transition-all focus:bg-white focus:outline-none focus:ring-2 disabled:opacity-55 disabled:cursor-not-allowed ${
          selectedCustomer?.id
            ? 'border-[#3C9F89] focus:border-[#3C9F89] focus:ring-[#3C9F89]/15'
            : error
              ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
              : 'border-[#E5E7EB] focus:border-[#3C9F89] focus:ring-[#3C9F89]/15'
        }`}
      />
      {loading && (
        <RiRefreshLine className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#3C9F89]" />
      )}

      {open && !disabled && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1.5 min-w-[260px] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-xl">
          {loading ? (
            <div className="px-3.5 py-3 text-xs font-semibold text-[#6B7280]">Searching customers...</div>
          ) : error ? (
            <div className="space-y-2 px-3.5 py-3 text-xs">
              <p className="font-bold text-rose-700">{error}</p>
              <button
                type="button"
                onClick={() => setRetryTick((t) => t + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <RiRefreshLine className="h-3 w-3" />
                Retry Search
              </button>
            </div>
          ) : results.length === 0 ? (
            <div className="px-3.5 py-3 text-xs text-[#6B7280]">
              <p className="font-semibold">No matching customers found</p>
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto divide-y divide-[#F3F4F6]">
              {results.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelect(c);
                    setOpen(false);
                  }}
                  className={`flex w-full items-start justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                    idx === activeIndex ? 'bg-[#EBF7F4]' : 'hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#1F2937] truncate">{highlightMatch(String(c.name || ''), value)}</p>
                    <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-[#4B5563]">
                      {highlightMatch(String(c.mobile || ''), value)}
                      {c.city ? <span className="font-normal text-[#6B7280]"> · {c.city}</span> : null}
                    </p>
                  </div>
                  {c.gstin && (
                    <span className="shrink-0 rounded-full bg-[#EBF7F4] px-2 py-0.5 text-[10px] font-extrabold text-[#3C9F89] border border-[#3C9F89]/25">
                      {c.gstin}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleAddNewClick}
            className="flex w-full items-center justify-center gap-1.5 border-t border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-[11px] font-extrabold text-[#3C9F89] hover:bg-[#EBF7F4] cursor-pointer"
          >
            <RiAddLine className="h-3.5 w-3.5" />
            Add New Customer
          </button>
        </div>
      )}
    </div>
  );
};
