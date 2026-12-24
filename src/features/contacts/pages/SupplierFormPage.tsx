import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiHome4Line,
  RiRefreshLine,
  RiSaveLine,
} from '@remixicon/react';
import { contactsApi } from '@/features/contacts/api';
import { branchesApi } from '@/features/masters/api';
import { useToast } from '@/shared/context/ToastContext';

const INPUT_CLS =
  'h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#242424] outline-none transition-colors focus:border-[#2A9D8F] focus:ring-2 focus:ring-[#2A9D8F]/15';
const LABEL_CLS = 'mb-1.5 block text-xs font-bold text-[#374151]';

export const SupplierFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [companyGroup, setCompanyGroup] = useState('');
  const [gstin, setGstin] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [contactPersonName, setContactPersonName] = useState('');
  const [contactPersonMobile, setContactPersonMobile] = useState('');
  const [contactPersonEmail, setContactPersonEmail] = useState('');
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [companies, setCompanies] = useState<Array<{ name: string; code?: string | null }>>([]);
  const [countries, setCountries] = useState<Array<{ name: string; code: string }>>([]);
  const [states, setStates] = useState<Array<{ name: string; stateCode: string }>>([]);
  const [cities, setCities] = useState<Array<{ name: string }>>([]);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      branchesApi.companies().catch(() => ({ items: [], data: [] })),
      branchesApi.countries().catch(() => ({ items: [], data: [] })),
    ]).then(([compRes, countryRes]: any) => {
      setCompanies(compRes?.items || compRes?.data || []);
      setCountries(countryRes?.items || countryRes?.data || []);
    });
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
    contactsApi
      .getSupplier(Number(id))
      .then(({ item }) => {
        setCompanyGroup(item.company_group || '');
        setGstin(item.gstin || '');
        setCompanyName(item.company_name || item.name || '');
        setPhone(item.phone || '');
        setCompanyEmail(item.company_email || item.email || '');
        setContactPersonName(item.contact_person_name || item.name || '');
        setContactPersonMobile(item.contact_person_mobile || '');
        setContactPersonEmail(item.contact_person_email || '');
        setAddress(item.address || '');
        setCountry(item.country || '');
        setState(item.state || '');
        setCity(item.city || '');
        setStateCode(item.state_code || '');
        setIsActive(Number(item.active) !== 0);
      })
      .catch((err: any) => setError(err?.message || 'Failed to load supplier details.'))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const handleStateChange = (newState: string) => {
    setState(newState);
    setCity('');
    const matched = states.find((s) => s.name === newState);
    if (matched?.stateCode) setStateCode(matched.stateCode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!companyName.trim()) {
      setError('Supplier Company Name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        company_group: companyGroup || null,
        gstin: gstin.trim().toUpperCase() || null,
        company_name: companyName.trim(),
        name: contactPersonName.trim() || companyName.trim(),
        phone: phone.trim() || contactPersonMobile.trim(),
        email: companyEmail.trim() || null,
        company_email: companyEmail.trim() || null,
        contact_person_name: contactPersonName.trim() || null,
        contact_person_mobile: contactPersonMobile.trim() || null,
        contact_person_email: contactPersonEmail.trim() || null,
        address: address.trim() || null,
        country: country || null,
        state: state || null,
        city: city || null,
        state_code: stateCode.trim() || null,
        active: isActive ? 1 : 0,
      };
      if (isEdit && id) {
        await contactsApi.updateSupplier(Number(id), payload);
        showToast('Supplier updated successfully');
      } else {
        await contactsApi.createSupplier(payload);
        showToast('Supplier added successfully');
      }
      navigate('/contacts/suppliers');
    } catch (err: any) {
      setError(err?.message || 'Failed to save supplier.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-96 animate-pulse rounded-2xl bg-white" />;

  return (
    <div className="space-y-4">
      {/* Page Title & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
          {isEdit ? 'Edit Supplier' : 'Add Suppliers'}
        </h1>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
          <Link to="/" className="hover:text-[#057A70]"><RiHome4Line className="h-3.5 w-3.5" /></Link>
          <span>/</span>
          <Link to="/contacts/suppliers" className="text-[#2A9D8F] hover:text-[#057A70]">Contacts</Link>
          <span>/</span>
          <span className="text-[#2A9D8F]">{isEdit ? 'Edit Supplier' : 'Add Suppliers'}</span>
        </nav>
      </div>

      {/* Main Card */}
      <form onSubmit={handleSubmit} className="rounded-2xl border border-[#EBEBEB] bg-white p-6 shadow-sm space-y-5">
        <div className="flex justify-end border-b border-[#F1F5F9] pb-4">
          <button
            type="button"
            onClick={() => navigate('/contacts/suppliers')}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAF7F2] px-4 text-xs font-bold text-[#374151] hover:bg-[#F1F5F9]"
          >
            <RiArrowLeftLine className="h-4 w-4" />
            Back to List
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            <RiErrorWarningLine className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Row 1 */}
          <div>
            <label className={LABEL_CLS}>Company</label>
            <select value={companyGroup} onChange={(e) => setCompanyGroup(e.target.value)} className={INPUT_CLS}>
              <option value="">-- Select --</option>
              {companies.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>GSTIN</label>
            <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="Enter GSTIN" maxLength={15} className={`${INPUT_CLS} uppercase`} />
          </div>
          <div>
            <label className={LABEL_CLS}>Supplier Company Name<span className="text-rose-500">*</span></label>
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Enter Supplier Company Name" className={INPUT_CLS} />
          </div>

          {/* Row 2 */}
          <div>
            <label className={LABEL_CLS}>Company Phone Number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Enter Company Phone Number" className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Company Email Id</label>
            <input type="email" value={companyEmail} onChange={(e) => setCompanyEmail(e.target.value)} placeholder="Enter Company Email Id" className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Contact Person Name</label>
            <input value={contactPersonName} onChange={(e) => setContactPersonName(e.target.value)} placeholder="Enter Contact Person Name" className={INPUT_CLS} />
          </div>

          {/* Row 3 */}
          <div>
            <label className={LABEL_CLS}>Contact Person Mobile Number</label>
            <input value={contactPersonMobile} onChange={(e) => setContactPersonMobile(e.target.value)} placeholder="Enter Contact Person Mobile Number" className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Contact Person Email Id</label>
            <input type="email" value={contactPersonEmail} onChange={(e) => setContactPersonEmail(e.target.value)} placeholder="Enter Contact Person Email Id" className={INPUT_CLS} />
          </div>
          <div className="lg:row-span-2">
            <label className={LABEL_CLS}>Address</label>
            <textarea
              rows={5}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Enter Complete Address"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs font-semibold outline-none focus:border-[#2A9D8F] focus:ring-2 focus:ring-[#2A9D8F]/15"
            />
          </div>

          {/* Row 4 */}
          <div>
            <label className={LABEL_CLS}>Country</label>
            <select value={country} onChange={(e) => { setCountry(e.target.value); setState(''); setCity(''); setStateCode(''); }} className={INPUT_CLS}>
              <option value="">-- Select --</option>
              {countries.map((c) => <option key={c.code || c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>State</label>
            <select value={state} onChange={(e) => handleStateChange(e.target.value)} className={INPUT_CLS}>
              <option value="">-- Select --</option>
              {states.map((s) => <option key={s.stateCode || s.name} value={s.name}>{s.name}</option>)}
            </select>
          </div>

          {/* Row 5 */}
          <div>
            <label className={LABEL_CLS}>City</label>
            <select value={city} onChange={(e) => setCity(e.target.value)} className={INPUT_CLS}>
              <option value="">-- Select --</option>
              {cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>State Code</label>
            <input value={stateCode} onChange={(e) => setStateCode(e.target.value)} placeholder="Enter State Code" className={INPUT_CLS} />
          </div>
          <div className="flex h-10 items-center self-end">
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
            onClick={() => navigate('/contacts/suppliers')}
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
