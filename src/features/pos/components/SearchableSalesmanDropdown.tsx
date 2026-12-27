import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  RiArrowDownSLine,
  RiCheckLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiRefreshLine,
  RiSearchLine,
  RiUser3Line,
} from '@/shared/components/FaIcons';
import { posApi } from '@/features/pos/api';

export interface SalesmanOption {
  id: number;
  employeeCode?: string;
  name: string;
  designation?: string;
  phone?: string;
  branchId?: number | null;
  branchName?: string;
  isActive?: boolean;
}

export interface SearchableSalesmanDropdownHandle {
  focusAndOpen: () => void;
}

interface SearchableSalesmanDropdownProps {
  value: number | '';
  selectedLabel?: string;
  branchId?: number | null;
  initialOptions?: SalesmanOption[];
  highlightError?: boolean;
  onChange: (salesman: SalesmanOption | null) => void;
}

const toSalesmanOption = (e: any): SalesmanOption => ({
  id: Number(e.id),
  employeeCode: e.employeeCode || '',
  name: e.name || e.employeeCode || `Employee #${e.id}`,
  designation: e.designation && e.designation !== '—' ? e.designation : undefined,
  phone: e.phone || undefined,
  branchId: e.branchId ?? null,
  branchName: e.branchName || undefined,
  isActive: e.isActive !== false && String(e.status || 'ACTIVE').toUpperCase() === 'ACTIVE',
});

export const SearchableSalesmanDropdown = forwardRef<
  SearchableSalesmanDropdownHandle,
  SearchableSalesmanDropdownProps
>(({
  value,
  selectedLabel,
  branchId,
  initialOptions = [],
  highlightError = false,
  onChange,
}, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    focusAndOpen: () => {
      triggerRef.current?.focus();
      setOpen(true);
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    },
  }));

  const [open, setOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [options, setOptions] = useState<SalesmanOption[]>(initialOptions);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [chosen, setChosen] = useState<SalesmanOption | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!value) {
      setChosen(null);
      return;
    }
    const found =
      options.find((o) => o.id === value) ||
      initialOptions.find((o) => o.id === value);
    if (found) setChosen(found);
  }, [value, options, initialOptions]);

  const fetchEmployees = useCallback(
    async (query: string) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams({
          page: '1',
          limit: '20',
        });
        if (query) sp.set('search', query);
        // Only filter by branchId if the user has selected a specific branch and isn't searching globally
        if (branchId && !query) {
          sp.set('branchId', String(branchId));
        }

        const res = await posApi.salesmen(sp);
        const list: SalesmanOption[] = (res?.data?.salesmen || res?.salesmen || []).map(toSalesmanOption);

        // If branch-scoped list returned empty without a search query, fallback to all active salesmen
        if (branchId && !query && list.length === 0) {
          const allSp = new URLSearchParams({ page: '1', limit: '20' });
          const allRes = await posApi.salesmen(allSp);
          const allList: SalesmanOption[] = (allRes?.data?.salesmen || allRes?.salesmen || []).map(toSalesmanOption);
          setOptions(allList);
        } else {
          setOptions(list);
        }
        setHighlightIndex(0);
      } catch (err: any) {
        setError(err?.message || 'Failed to load salesmen');
      } finally {
        setLoading(false);
      }
    },
    [branchId]
  );

  useEffect(() => {
    if (!open) return;
    fetchEmployees(debouncedSearch);
  }, [open, debouncedSearch, fetchEmployees]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (emp: SalesmanOption) => {
    setChosen(emp);
    onChange(emp);
    setOpen(false);
    setSearchInput('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setChosen(null);
    onChange(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((i) => Math.min(options.length - 1, i + 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === 'Enter' && options[highlightIndex]) {
      e.preventDefault();
      handleSelect(options[highlightIndex]);
    }
  };

  const displayText = chosen
    ? `${chosen.name}${chosen.employeeCode ? ` (${chosen.employeeCode})` : ''}`
    : selectedLabel || 'Select Salesman';

  return (
    <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select Salesman"
        className={`flex min-w-[180px] max-w-[240px] items-center justify-between gap-2 rounded-xl border bg-[#F9FAFB] px-2.5 py-1.5 text-left text-xs font-semibold text-[#1F2937] transition-colors hover:border-[#3C9F89] focus:border-[#3C9F89] focus:bg-white focus:outline-none cursor-pointer ${
          highlightError ? 'border-rose-500 ring-2 ring-rose-200' : 'border-[#E5E7EB]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <RiUser3Line className="h-3.5 w-3.5 shrink-0 text-[#3C9F89]" />
          <span className={`truncate ${chosen ? 'text-[#1F2937]' : 'text-[#6B7280]'}`}>
            {displayText}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {chosen && (
            <span
              role="button"
              tabIndex={-1}
              onClick={handleClear}
              title="Clear salesman"
              className="rounded p-0.5 text-[#9CA3AF] hover:bg-[#E5E7EB] hover:text-[#1F2937]"
            >
              <RiCloseLine className="h-3 w-3" />
            </span>
          )}
          <RiArrowDownSLine
            className={`h-3.5 w-3.5 text-[#6B7280] transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-50 mt-1.5 w-72 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-xl"
        >
          <div className="border-b border-[#F3F4F6] p-2">
            <div className="relative">
              <RiSearchLine className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search salesman by name or code..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] py-1.5 pl-8 pr-3 text-xs font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto p-1.5">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs font-semibold text-[#6B7280]">
                <RiRefreshLine className="h-3.5 w-3.5 animate-spin text-[#3C9F89]" />
                Searching salesmen...
              </div>
            ) : error ? (
              <div className="space-y-2 rounded-xl bg-rose-50 p-3 text-center text-xs text-rose-700">
                <div className="flex items-center justify-center gap-1.5 font-semibold">
                  <RiErrorWarningLine className="h-3.5 w-3.5" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchEmployees(debouncedSearch)}
                  className="rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                >
                  Retry
                </button>
              </div>
            ) : options.length === 0 ? (
              <div className="py-6 text-center text-xs font-semibold text-[#6B7280]">
                No Salesman Found
              </div>
            ) : (
              options.map((emp, idx) => {
                const isSelected = value === emp.id;
                const isHighlighted = idx === highlightIndex;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    onClick={() => handleSelect(emp)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#EBF7F4] text-[#3C9F89]'
                        : isHighlighted
                          ? 'bg-[#F3F4F6] text-[#1F2937]'
                          : 'text-[#1F2937] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">
                        {emp.name}
                        {emp.employeeCode ? (
                          <span className="ml-1 font-semibold text-[#3C9F89]">
                            ({emp.employeeCode})
                          </span>
                        ) : null}
                      </p>
                      <p className="truncate text-[10px] font-medium text-[#6B7280]">
                        {[emp.designation, emp.branchName, emp.phone].filter(Boolean).join(' · ') || 'Active employee'}
                      </p>
                    </div>
                    {isSelected && <RiCheckLine className="h-3.5 w-3.5 shrink-0 text-[#3C9F89]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
});

SearchableSalesmanDropdown.displayName = 'SearchableSalesmanDropdown';
