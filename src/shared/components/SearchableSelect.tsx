import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RiArrowDownSLine, RiCheckLine, RiCloseLine, RiSearchLine } from '@/shared/components/FaIcons';

export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  loading?: boolean;
  clearable?: boolean;
  error?: boolean;
  id?: string;
  ariaLabel?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search...',
  disabled = false,
  loading = false,
  clearable = true,
  error = false,
  id,
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    setHighlightIdx(0);
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 0);
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [open]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[highlightIdx];
      if (target) handleSelect(target.value);
    }
  };

  return (
    <div ref={rootRef} className="relative w-full" onKeyDown={handleKeyDown}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition-colors outline-none ${
          disabled
            ? 'cursor-not-allowed border-[#EBEBEB] bg-[#F1F5F9] text-[#9CA3AF]'
            : error
            ? 'border-rose-400 bg-white text-[#242424] focus:border-rose-500'
            : open
            ? 'border-[#3C9F89] bg-white text-[#242424] ring-2 ring-[#3C9F89]/15'
            : 'border-[#EBEBEB] bg-[#F8FAFC] text-[#242424] hover:border-[#3C9F89]/60 hover:bg-white'
        }`}
      >
        <span className={`truncate ${selected ? 'text-[#242424]' : 'text-[#9CA3AF]'}`}>
          {loading ? 'Loading...' : selected ? selected.label : placeholder}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {clearable && value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
                setQuery('');
              }}
              className="rounded p-0.5 text-[#9CA3AF] hover:bg-[#EBEBEB] hover:text-[#242424]"
            >
              <RiCloseLine className="h-3.5 w-3.5" />
            </span>
          )}
          <RiArrowDownSLine
            className={`h-4 w-4 text-[#6B7280] transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-50 mt-1.5 w-full overflow-hidden rounded-xl border border-[#EBEBEB] bg-white shadow-xl"
        >
          <div className="relative border-b border-[#EBEBEB] p-2">
            <RiSearchLine className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightIdx(0);
              }}
              placeholder={searchPlaceholder}
              className="w-full rounded-lg border border-[#EBEBEB] bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs font-semibold text-[#242424] outline-none focus:border-[#3C9F89] focus:bg-white"
            />
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {loading ? (
              <div className="px-3 py-3 text-center text-xs font-semibold text-[#6B7280]">
                Loading options...
              </div>
            ) : filtered.length === 0 ? (
              <div className="px-3 py-3 text-center text-xs font-semibold text-[#6B7280]">
                No matching options found
              </div>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightIdx;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightIdx(idx)}
                    onClick={() => handleSelect(opt.value)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#EBF7F4] font-bold text-[#057A70]'
                        : isHighlighted
                        ? 'bg-[#F8FAFC] font-semibold text-[#242424]'
                        : 'font-semibold text-[#242424]'
                    }`}
                  >
                    <span className="truncate">
                      {opt.label}
                      {opt.sublabel && (
                        <span className="ml-1.5 text-[11px] font-medium text-[#6B7280]">
                          {opt.sublabel}
                        </span>
                      )}
                    </span>
                    {isSelected && <RiCheckLine className="h-3.5 w-3.5 shrink-0 text-[#057A70]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
