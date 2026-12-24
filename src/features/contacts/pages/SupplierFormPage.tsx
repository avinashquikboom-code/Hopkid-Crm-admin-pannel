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
import { gstIntegrationApi } from '@/features/settings/api';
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
  const [gstFetching, setGstFetching] = useState(false);
  const [gstStatus, setGstStatus] = useState<string | null>(null);
  const [gstError, setGstError] = useState<string | null>(null);
  const [gstDetails, setGstDetails] = useState<{
    gstin: string;
    legalName: string;
    tradeName: string;
    businessType: string;
    registrationStatus: string;
    isActive: boolean;
    registrationDate: string;
    address: string;
    city: string;
    district: string;
    state: string;
    stateCode: string;
    pincode: string;
  } | null>(null);
  const [duplicateSupplier, setDuplicateSupplier] = useState<{ id: number; name: string; gstin: string } | null>(null);

  const handleFetchGst = async () => {
    const clean = gstin.trim().toUpperCase();
    if (!clean) {
      setGstError('Enter a 15-character GSTIN first.');
      return;
    }
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(clean)) {
      setGstError('Invalid GSTIN format. Expected 15 characters (e.g. 33AAACC1206D1ZN).');
      return;
    }
    setGstFetching(true);
    setGstError(null);
    setError(null);
    setDuplicateSupplier(null);
    try {
      const res = await contactsApi.lookupGstin(clean);
      const d = res.data;
      setGstDetails(d);
      setGstin(d.gstin);
      if (d.legalName || d.tradeName) {
        setCompanyName(d.legalName || d.tradeName);
      }
      if (d.address) {
        setAddress(d.pincode ? `${d.address} - ${d.pincode}` : d.address);
      }
      if (d.stateCode) setStateCode(d.stateCode);
      if (d.state) {
        setCountry((prev) => prev || 'India');
        setState(d.state);
      }
      if (d.city || d.district) {
        setCity(d.city || d.district);
      }
      if (res.duplicateSupplier && (!isEdit || String(res.duplicateSupplier.id) !== String(id))) {
        setDuplicateSupplier(res.duplicateSupplier);
      }
      if (!d.isActive) {
        showToast(`GSTIN status is "${d.registrationStatus}". Please verify before saving.`, 'error');
      } else {
        showToast('GST details fetched successfully.');
      }
    } catch (err: any) {
      setGstDetails(null);
      setGstError(err?.message || 'Unable to fetch GST details. You can enter supplier details manually.');
    } finally {
      setGstFetching(false);
    }
  };

  useEffect(() => {
    Promise.all([
      branchesApi.companies().catch(() => ({ items: [], data: [] })),
      branchesApi.countries().catch(() => ({ items: [], data: [] })),
      gstIntegrationApi.get().catch(() => null),
    ]).then(([compRes, countryRes, gstRes]: any) => {
      setCompanies(compRes?.items || compRes?.data || []);
      setCountries(countryRes?.items || countryRes?.data || []);
      if (gstRes?.config) setGstStatus(String(gstRes.config.connectionStatus || 'CONFIGURATION_MISSING'));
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
            <div className="flex gap-2">
              <input
                value={gstin}
                onChange={(e) => {
                  setGstin(e.target.value.toUpperCase());
                  setGstError(null);
                  setDuplicateSupplier(null);
                }}
                placeholder="Enter 15-char GSTIN"
                maxLength={15}
                className={`${INPUT_CLS} uppercase font-mono`}
              />
              <button
                type="button"
                onClick={handleFetchGst}
                disabled={gstFetching || gstStatus === 'DISABLED'}
                title={
                  gstStatus === 'DISABLED'
                    ? 'GST Verification integration is disabled.'
                    : gstStatus === 'CONFIGURATION_MISSING'
                    ? 'Configure GSTINAPI.in under Settings → Integrations.'
                    : 'Fetch registered GST details'
                }
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#2A9D8F] px-3.5 text-xs font-bold text-white hover:bg-[#057A70] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {gstFetching && <RiRefreshLine className="h-3.5 w-3.5 animate-spin" />}
                {gstFetching ? 'Fetching...' : 'Fetch Details'}
              </button>
            </div>
            {gstStatus === 'DISABLED' && (
              <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
                GST Verification integration is disabled. You can still enter supplier details manually.{' '}
                <Link to="/settings/integration" className="font-extrabold underline">
                  Manage integration
                </Link>
              </p>
            )}
            {gstStatus === 'CONFIGURATION_MISSING' && (
              <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
                GSTINAPI.in is not configured yet.{' '}
                <Link to="/settings/integration" className="font-extrabold underline">
                  Configure under Settings → Integrations
                </Link>{' '}
                or enter supplier details manually.
              </p>
            )}
            {gstError && (
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
                <span>{gstError}</span>
                <button
                  type="button"
                  onClick={handleFetchGst}
                  className="shrink-0 font-extrabold underline hover:text-rose-900 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}
            {duplicateSupplier && (
              <div className="mt-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
                Existing supplier found with this GSTIN: <strong>{duplicateSupplier.name}</strong>.{' '}
                <Link to={`/contacts/suppliers/${duplicateSupplier.id}/edit`} className="font-extrabold underline">
                  Open existing
                </Link>
              </div>
            )}
            {gstDetails && (
              <div
                className={`mt-1.5 rounded-lg border px-2.5 py-2 text-[11px] space-y-0.5 ${
                  gstDetails.isActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-300 bg-amber-50 text-amber-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1 font-bold">
                  <span>{gstDetails.tradeName || gstDetails.legalName}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      gstDetails.isActive ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-200 text-amber-900'
                    }`}
                  >
                    {gstDetails.registrationStatus}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-3 text-[10px] opacity-85">
                  {gstDetails.businessType && <span>Type: {gstDetails.businessType}</span>}
                  {gstDetails.registrationDate && <span>Reg: {gstDetails.registrationDate}</span>}
                  {gstDetails.pincode && <span>PIN: {gstDetails.pincode}</span>}
                </div>
              </div>
            )}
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
