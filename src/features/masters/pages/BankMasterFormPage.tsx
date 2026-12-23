import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiBankLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiRefreshLine,
  RiSaveLine,
} from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { banksApi, branchesApi } from '@/features/masters/api';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';

const BANK_GROUPS = ['Bank Account', 'Cash Account', 'UPI / Wallet', 'Credit Card'];

const INPUT_CLS =
  'h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#242424] outline-none transition-colors focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15';
const LABEL_CLS = 'mb-1.5 block text-xs font-bold text-[#374151]';

export const BankMasterFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { branches } = useAuth();
  const { showToast } = useToast();

  const [bankGroup, setBankGroup] = useState('Bank Account');
  const [ifscCode, setIfscCode] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [branchName, setBranchName] = useState('');
  const [swiftCode, setSwiftCode] = useState('');
  const [openingBalanceCredit, setOpeningBalanceCredit] = useState('');
  const [openingBalanceDebit, setOpeningBalanceDebit] = useState('');
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [pincode, setPincode] = useState('');
  const [branchIds, setBranchIds] = useState<number[]>([]);
  const [isUpiAvailable, setIsUpiAvailable] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const [countries, setCountries] = useState<Array<{ name: string; code: string }>>([]);
  const [states, setStates] = useState<Array<{ name: string; stateCode: string }>>([]);
  const [cities, setCities] = useState<Array<{ name: string }>>([]);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    branchesApi
      .countries()
      .then((res) => setCountries(res.items || res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!country) {
      setStates([]);
      setCities([]);
      return;
    }
    branchesApi
      .states(country)
      .then((res) => setStates(res.items || res.data || []))
      .catch(() => setStates([]));
  }, [country]);

  useEffect(() => {
    if (!country || !state) {
      setCities([]);
      return;
    }
    branchesApi
      .cities(country, state)
      .then((res) => setCities(res.items || res.data || []))
      .catch(() => setCities([]));
  }, [country, state]);

  useEffect(() => {
    if (!isEdit || !id) return;
    setLoading(true);
    banksApi
      .get(Number(id))
      .then(({ item }) => {
        setBankGroup(item.bankGroup || 'Bank Account');
        setIfscCode(item.ifscCode || '');
        setAccountHolderName(item.accountHolderName || '');
        setBankName(item.bankName || '');
        setAccountNumber(item.accountNumber || '');
        setBranchName(item.branchName || '');
        setSwiftCode(item.swiftCode || '');
        setOpeningBalanceCredit(item.openingBalanceCredit ? String(item.openingBalanceCredit) : '');
        setOpeningBalanceDebit(item.openingBalanceDebit ? String(item.openingBalanceDebit) : '');
        setCountry(item.country || '');
        setState(item.state || '');
        setCity(item.city || '');
        setAddressLine1(item.addressLine1 || '');
        setAddressLine2(item.addressLine2 || '');
        setPincode(item.pincode || '');
        setBranchIds(item.branchIds || []);
        setIsUpiAvailable(Boolean(item.isUpiAvailable));
        setIsActive(Boolean(item.isActive));
      })
      .catch((err: any) => setError(err?.message || 'Failed to load bank record.'))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const branchOptions = useMemo<SearchableOption[]>(
    () => branches.filter((b) => !branchIds.includes(b.id)).map((b) => ({ value: String(b.id), label: b.name })),
    [branches, branchIds]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!bankName.trim() || !ifscCode.trim() || !accountHolderName.trim() || !accountNumber.trim()) {
      setError('Please fill all required fields marked with *.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        bankGroup,
        ifscCode: ifscCode.trim().toUpperCase(),
        accountHolderName: accountHolderName.trim(),
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        branchName: branchName.trim(),
        swiftCode: swiftCode.trim().toUpperCase(),
        openingBalanceCredit: Number(openingBalanceCredit || 0),
        openingBalanceDebit: Number(openingBalanceDebit || 0),
        country,
        state,
        city,
        addressLine1: addressLine1.trim(),
        addressLine2: addressLine2.trim(),
        pincode: pincode.trim(),
        branchIds,
        branchNames: branchIds.map((bid) => branches.find((b) => b.id === bid)?.name).filter(Boolean) as string[],
        isUpiAvailable,
        isActive,
      };
      if (isEdit && id) {
        await banksApi.update(Number(id), payload);
        showToast('Bank account updated successfully');
      } else {
        await banksApi.create(payload);
        showToast('Bank account saved successfully');
      }
      navigate('/masters/banks');
    } catch (err: any) {
      setError(err?.message || 'Failed to save bank account.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-96 animate-pulse rounded-2xl bg-white" />;

  return (
    <div className="rounded-2xl border border-[#EBEBEB] bg-white p-6 shadow-sm">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
        <div className="flex items-center gap-2">
          <RiBankLine className="h-5 w-5 text-[#4F46E5]" />
          <h1 className="font-brand text-lg font-extrabold text-[#C2185B]">Bank Master</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/masters/banks')}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-[#2A9D8F] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#057A70]"
        >
          <RiArrowLeftLine className="h-4 w-4" />
          Bank Master Records
        </button>
      </div>

      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Row 1 */}
          <div>
            <label className={LABEL_CLS}>Bank Group<span className="text-rose-500">*</span></label>
            <select value={bankGroup} onChange={(e) => setBankGroup(e.target.value)} className={INPUT_CLS}>
              {BANK_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>IFSC Code<span className="text-rose-500">*</span></label>
            <input value={ifscCode} onChange={(e) => setIfscCode(e.target.value.toUpperCase())} placeholder="Enter IFSC Code" className={`${INPUT_CLS} uppercase`} />
          </div>
          <div>
            <label className={LABEL_CLS}>A/c Holder Name <span className="text-rose-500">*</span></label>
            <input value={accountHolderName} onChange={(e) => setAccountHolderName(e.target.value)} placeholder="Enter A/C Holder Name" className={INPUT_CLS} />
          </div>

          {/* Row 2 */}
          <div>
            <label className={LABEL_CLS}>Bank Name <span className="text-rose-500">*</span></label>
            <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Enter Bank Name" className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Bank Account No. <span className="text-rose-500">*</span></label>
            <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder="Enter Account Number" className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Branch Name</label>
            <input value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="Enter Bank Branch Name" className={INPUT_CLS} />
          </div>

          {/* Row 3 */}
          <div>
            <label className={LABEL_CLS}>Swift Code</label>
            <input value={swiftCode} onChange={(e) => setSwiftCode(e.target.value.toUpperCase())} placeholder="Enter Swift Code" className={`${INPUT_CLS} uppercase`} />
          </div>
          <div>
            <label className={LABEL_CLS}>Opening Balance</label>
            <input type="number" min="0" step="0.01" value={openingBalanceCredit} onChange={(e) => setOpeningBalanceCredit(e.target.value)} placeholder="Opening Balance Credit" className={INPUT_CLS} />
          </div>
          <div className="lg:pt-[22px]">
            <input type="number" min="0" step="0.01" value={openingBalanceDebit} onChange={(e) => setOpeningBalanceDebit(e.target.value)} placeholder="Opening Balance Debit" className={INPUT_CLS} />
          </div>

          {/* Row 4: Country -> State -> City */}
          <div>
            <label className={LABEL_CLS}>Country</label>
            <select value={country} onChange={(e) => { setCountry(e.target.value); setState(''); setCity(''); }} className={INPUT_CLS}>
              <option value="">-- Select --</option>
              {countries.map((c) => <option key={c.code || c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>State</label>
            <select value={state} onChange={(e) => { setState(e.target.value); setCity(''); }} className={INPUT_CLS}>
              <option value="">-- Select --</option>
              {states.map((s) => <option key={s.stateCode || s.name} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>City</label>
            <select value={city} onChange={(e) => setCity(e.target.value)} className={INPUT_CLS}>
              <option value="">-- Select --</option>
              {cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>

          {/* Row 5: Addresses + Pincode */}
          <div>
            <label className={LABEL_CLS}>Address Line 1</label>
            <textarea rows={3} value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} placeholder="Enter Address Line 1" className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15" />
          </div>
          <div>
            <label className={LABEL_CLS}>Address Line 2</label>
            <textarea rows={3} value={addressLine2} onChange={(e) => setAddressLine2(e.target.value)} placeholder="Enter Address Line 2" className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15" />
          </div>
          <div>
            <label className={LABEL_CLS}>Pincode</label>
            <input value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="Enter Pincode" maxLength={10} className={INPUT_CLS} />
          </div>

          {/* Row 6: Multi-branch tags + UPI + Active */}
          <div>
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white p-1.5 min-h-[40px]">
              {branchIds.map((bid) => {
                const bName = branches.find((b) => b.id === bid)?.name || `Branch #${bid}`;
                return (
                  <span key={bid} className="inline-flex items-center gap-1 rounded bg-[#E5E7EB] px-2 py-0.5 text-[11px] font-bold text-[#374151]">
                    <button type="button" onClick={() => setBranchIds((p) => p.filter((x) => x !== bid))} className="hover:text-rose-600">×</button>
                    {bName}
                  </span>
                );
              })}
              <div className="min-w-[120px] flex-1">
                <SearchableSelect
                  value=""
                  onChange={(val) => {
                    const num = Number(val);
                    if (num && !branchIds.includes(num)) setBranchIds((p) => [...p, num]);
                  }}
                  options={branchOptions}
                  placeholder="Add branch..."
                />
              </div>
              {branchIds.length > 0 && (
                <button type="button" onClick={() => setBranchIds([])} className="px-1 text-[#6B7280] hover:text-rose-600">
                  <RiCloseLine className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <div className="flex h-10 items-center">
            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input type="checkbox" checked={isUpiAvailable} onChange={(e) => setIsUpiAvailable(e.target.checked)} className="h-4 w-4 rounded accent-[#2A9D8F]" />
              <span className="text-xs font-bold text-[#374151]">Is UPI Available</span>
            </label>
          </div>
          <div className="flex h-10 items-center">
            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded accent-[#2A9D8F]" />
              <span className="text-xs font-bold text-[#374151]">Is Active</span>
            </label>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#2A9D8F] px-6 text-xs font-extrabold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-60"
          >
            {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/masters/banks')}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAF7F2] px-6 text-xs font-bold text-[#374151] hover:bg-[#F1F5F9]"
          >
            <RiCloseLine className="h-4 w-4" />
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};
