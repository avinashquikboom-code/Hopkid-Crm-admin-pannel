import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RiArrowLeftLine, RiErrorWarningLine, RiRefreshLine, RiSaveLine, RiUser3Line } from '@remixicon/react';
import { useAuth } from '@/features/auth/AuthContext';
import { contactsApi } from '@/features/contacts/api';
import { useToast } from '@/shared/context/ToastContext';

const INPUT_CLS =
  'h-10 w-full rounded-xl border border-[#E5DFD3] bg-[#FAF8F4] px-3 text-xs font-semibold text-[#242424] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15';
const LABEL_CLS = 'mb-1.5 block text-xs font-bold text-[#374151]';
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LOCATION_DATA: Record<string, Record<string, string[]>> = {
  India: {
    Gujarat: ['Vadodara', 'Ahmedabad', 'Surat', 'Rajkot', 'Gandhinagar', 'Bharuch', 'Anand'],
    Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane', 'Aurangabad'],
    Rajasthan: ['Jaipur', 'Udaipur', 'Jodhpur', 'Kota', 'Ajmer'],
    Delhi: ['New Delhi', 'Central Delhi', 'South Delhi', 'North Delhi'],
    Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'],
    'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Salem'],
    Telangana: ['Hyderabad', 'Warangal', 'Nizamabad'],
    'Madhya Pradesh': ['Indore', 'Bhopal', 'Ujjain', 'Gwalior'],
    'Uttar Pradesh': ['Lucknow', 'Noida', 'Kanpur', 'Agra', 'Varanasi'],
    'West Bengal': ['Kolkata', 'Howrah', 'Siliguri'],
  },
};

export const CustomerFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { branches, activeBranchId } = useAuth();
  const { showToast } = useToast();

  const [companyName, setCompanyName] = useState<string>('Hopkid');
  const [branchId, setBranchId] = useState<string>(activeBranchId ? String(activeBranchId) : '');
  const [gstin, setGstin] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [mobile, setMobile] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [dob, setDob] = useState<string>('');
  const [loyaltyPoints, setLoyaltyPoints] = useState<string>('0');
  const [creditBalance, setCreditBalance] = useState<string>('0');
  const [pincode, setPincode] = useState<string>('');
  const [country, setCountry] = useState<string>('India');
  const [stateName, setStateName] = useState<string>('Gujarat');
  const [city, setCity] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [branchAccess, setBranchAccess] = useState<string>('OWN_BRANCH');
  const [isActive, setIsActive] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(isEdit);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const companyOptions = useMemo(() => {
    const names = new Set<string>(['Hopkid']);
    for (const b of branches) {
      const comp = (b as Record<string, any>).company_name;
      if (comp) names.add(String(comp));
    }
    return Array.from(names);
  }, [branches]);

  useEffect(() => {
    if (!isEdit && !branchId && branches.length > 0) {
      const preferred =
        activeBranchId && branches.some((b) => b.id === activeBranchId)
          ? String(activeBranchId)
          : String(branches[0].id);
      setBranchId(preferred);
    }
  }, [isEdit, branchId, branches, activeBranchId]);

  useEffect(() => {
    if (!isEdit || !id) return;
    let active = true;
    setLoading(true);
    contactsApi
      .getCustomer(Number(id))
      .then((res) => {
        if (!active || !res?.item) return;
        const c = res.item;
        if (c.company_name) setCompanyName(String(c.company_name));
        if (c.branch_id) setBranchId(String(c.branch_id));
        setGstin(String(c.gstin || ''));
        setName(String(c.name || ''));
        setMobile(String(c.mobile || ''));
        setEmail(String(c.email || ''));
        setDob(String(c.dob || ''));
        setLoyaltyPoints(String(c.loyalty_points ?? 0));
        setCreditBalance(String(c.credit_balance ?? 0));
        setPincode(String(c.pincode || ''));
        setCountry(String(c.country || 'India'));
        setStateName(String(c.state || ''));
        setCity(String(c.city || ''));
        setAddress(String(c.address || ''));
        setBranchAccess(String(c.branch_access || 'OWN_BRANCH'));
        setIsActive(Number(c.active ?? 1) === 1);
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Failed to load customer details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isEdit, id]);

  const countries = useMemo(() => Object.keys(LOCATION_DATA), []);
  const states = useMemo(() => Object.keys(LOCATION_DATA[country] || {}), [country]);
  const cities = useMemo(() => LOCATION_DATA[country]?.[stateName] || [], [country, stateName]);

  const validate = (): string | null => {
    if (!companyName.trim()) return 'Company is required.';
    if (!branchId) return 'Branch is required.';
    if (!name.trim()) return 'Customer Name is required.';
    const digits = mobile.replace(/\D/g, '');
    if (digits.length < 10) return 'Enter a valid 10-digit Phone Number.';
    if (email.trim() && !EMAIL_RE.test(email.trim())) return 'Enter a valid Email address.';
    if (gstin.trim() && !GSTIN_RE.test(gstin.trim().toUpperCase())) {
      return 'Invalid GST Number format (expected 15 characters, e.g. 27ABCDE1234F1Z5).';
    }
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) return 'Enter a valid 6-digit Pincode.';
    if (Number(loyaltyPoints) < 0 || Number(creditBalance) < 0) {
      return 'Opening Loyalty Points and Credit Points cannot be negative.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const msg = validate();
    if (msg) {
      setError(msg);
      return;
    }
    setSaving(true);
    setError(null);
    const branchObj = branches.find((b) => String(b.id) === branchId);
    const payload = {
      company_name: companyName.trim(),
      branch_id: branchId ? Number(branchId) : null,
      branch_name: branchObj?.name || null,
      gstin: gstin.trim().toUpperCase() || null,
      name: name.trim(),
      mobile: mobile.trim(),
      email: email.trim() || null,
      dob: dob || null,
      loyalty_points: Math.max(0, Math.floor(Number(loyaltyPoints) || 0)),
      credit_balance: Math.max(0, Number(creditBalance) || 0),
      pincode: pincode.trim() || null,
      country: country || null,
      state: stateName || null,
      city: city.trim() || null,
      address: address.trim() || null,
      branch_access: branchAccess || 'OWN_BRANCH',
      active: isActive ? 1 : 0,
    };
    try {
      if (isEdit && id) {
        await contactsApi.updateCustomer(Number(id), payload);
        showToast('Customer updated successfully');
      } else {
        await contactsApi.createCustomer(payload);
        showToast('Customer created successfully');
      }
      navigate('/Customer/CustomerList');
    } catch (err: any) {
      setError(err?.message || 'Failed to save customer.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#EBE4D8] bg-white p-10 text-center text-xs font-semibold text-[#6B7280]">
        Loading customer details...
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="min-w-0 space-y-5 pb-6">
      {/* Page Header & Breadcrumb */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-brand text-xl font-extrabold tracking-tight text-[#B8326A]">
          {isEdit ? 'Edit Customer' : 'Add Customer'}
        </h1>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
          <Link to="/" className="hover:text-[#057A70]">
            Home
          </Link>
          <span>/</span>
          <Link to="/Customer/CustomerList" className="hover:text-[#057A70]">
            Contacts
          </Link>
          <span>/</span>
          <span className="font-bold text-[#057A70]">{isEdit ? 'Edit Customer' : 'Add Customer'}</span>
        </nav>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main White Customer Details Card */}
      <div className="overflow-hidden rounded-2xl border border-[#EBE4D8] bg-white shadow-sm">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE2] px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF7F4] text-[#057A70]">
              <RiUser3Line className="h-4 w-4" />
            </span>
            <h2 className="font-brand text-base font-extrabold text-[#B8326A]">Customer Details</h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/Customer/CustomerList')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F4] px-4 text-xs font-bold text-[#374151] transition hover:bg-[#F3EEE4]"
          >
            <RiArrowLeftLine className="h-4 w-4" />
            Back to List
          </button>
        </div>

        {/* Form Body */}
        <div className="space-y-4 p-5">
          {/* Row 1: Company, Branch, GST Number */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={LABEL_CLS}>
                Company <span className="text-rose-600">*</span>
              </label>
              <select
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className={INPUT_CLS}
              >
                {companyOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>
                Branch <span className="text-rose-600">*</span>
              </label>
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={INPUT_CLS}>
                <option value="">Select Branch</option>
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>GST Number</label>
              <input
                type="text"
                value={gstin}
                maxLength={15}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="Enter 15-digit GSTIN"
                className={INPUT_CLS}
              />
            </div>
          </div>

          {/* Row 2: Customer Name, Phone Number, Email */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={LABEL_CLS}>
                Customer Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter customer name"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>
                Phone Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="Enter 10-digit mobile number"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter email address"
                className={INPUT_CLS}
              />
            </div>
          </div>

          {/* Row 3: DOB, Opening Loyalty Points, Opening Credit Points, Pincode */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={LABEL_CLS}>Date of Birth</label>
              <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Opening Loyalty Points</label>
              <input
                type="number"
                min={0}
                value={loyaltyPoints}
                onChange={(e) => setLoyaltyPoints(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Opening Credit Points</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={creditBalance}
                onChange={(e) => setCreditBalance(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Pincode</label>
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit pincode"
                className={INPUT_CLS}
              />
            </div>
          </div>

          {/* Row 4: Country, State, City */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={LABEL_CLS}>Country</label>
              <select
                value={country}
                onChange={(e) => {
                  const nextCountry = e.target.value;
                  setCountry(nextCountry);
                  const nextStates = Object.keys(LOCATION_DATA[nextCountry] || {});
                  setStateName(nextStates[0] || '');
                  setCity('');
                }}
                className={INPUT_CLS}
              >
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>State</label>
              <select
                value={stateName}
                onChange={(e) => {
                  setStateName(e.target.value);
                  setCity('');
                }}
                className={INPUT_CLS}
              >
                <option value="">Select State</option>
                {states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>City</label>
              <input
                list="hopkid-city-options"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Select or enter city"
                className={INPUT_CLS}
              />
              <datalist id="hopkid-city-options">
                {cities.map((ct) => (
                  <option key={ct} value={ct} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Row 5: Address, Branch Access, Is Active */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="lg:col-span-1">
              <label className={LABEL_CLS}>Address</label>
              <textarea
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter customer address"
                className="w-full rounded-xl border border-[#E5DFD3] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#242424] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Branch Access</label>
              <select
                value={branchAccess}
                onChange={(e) => setBranchAccess(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="OWN_BRANCH">Own Branch</option>
              </select>
              <p className="mt-1.5 text-[11px] font-medium text-[#6B7280]">
                Own Branch - only the branch you are working in
              </p>
            </div>
            <div className="flex items-start pt-6">
              <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5DFD3] bg-[#FAF8F4] px-4 py-2.5 text-xs font-bold text-[#242424]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#057A70] focus:ring-[#3C9F89]"
                />
                <span>Is Active</span>
              </label>
            </div>
          </div>
        </div>

        {/* Card Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#F1ECE2] bg-[#FCFBF8] px-5 py-3.5">
          <button
            type="button"
            onClick={() => navigate('/Customer/CustomerList')}
            className="inline-flex h-10 items-center rounded-xl border border-[#E5DFD3] bg-white px-5 text-xs font-extrabold text-[#374151] transition hover:bg-[#FAF5EB]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3C9F89] to-[#057A70] px-6 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
          >
            {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
            {saving ? 'Saving...' : isEdit ? 'Update Customer' : 'Save Customer'}
          </button>
        </div>
      </div>
    </form>
  );
};
