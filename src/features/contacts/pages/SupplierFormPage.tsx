import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiCheckLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiHome4Line,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiShieldCheckLine,
} from '@remixicon/react';
import { contactsApi } from '@/features/contacts/api';
import { branchesApi } from '@/features/masters/api';
import { gstIntegrationApi } from '@/features/settings/api';
import { useToast } from '@/shared/context/ToastContext';

const INPUT_CLS =
  'h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#242424] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15';
const LABEL_CLS = 'mb-1.5 block text-xs font-bold text-[#374151]';
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const SupplierFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  // Company & GST fields
  const [companyGroup, setCompanyGroup] = useState('');
  const [gstin, setGstin] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [gstBusinessType, setGstBusinessType] = useState('');
  const [gstRegistrationStatus, setGstRegistrationStatus] = useState('');
  const [gstRegistrationDate, setGstRegistrationDate] = useState('');
  const [phone, setPhone] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');

  // Contact person fields
  const [contactPersonName, setContactPersonName] = useState('');
  const [contactPersonMobile, setContactPersonMobile] = useState('');
  const [contactPersonEmail, setContactPersonEmail] = useState('');

  // Address fields
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');

  // Status
  const [isActive, setIsActive] = useState(true);

  // Master dropdowns
  const [companies, setCompanies] = useState<Array<{ name: string; code?: string | null }>>([]);
  const [countries, setCountries] = useState<Array<{ name: string; code: string }>>([]);
  const [states, setStates] = useState<Array<{ name: string; stateCode: string }>>([]);
  const [cities, setCities] = useState<Array<{ name: string }>>([]);

  // UI & GST lookup states
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gstFetching, setGstFetching] = useState(false);
  const [gstStatus, setGstStatus] = useState<string | null>(null);
  const [gstError, setGstError] = useState<string | null>(null);
  const [gstSuccessMsg, setGstSuccessMsg] = useState<string | null>(null);
  const [duplicateSupplier, setDuplicateSupplier] = useState<{ id: number; name: string; gstin: string } | null>(null);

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
        setTradeName(item.trade_name || '');
        setGstBusinessType(item.gst_business_type || '');
        setGstRegistrationStatus(item.gst_registration_status || '');
        setGstRegistrationDate(item.gst_registration_date || '');
        setPhone(item.phone || '');
        setCompanyEmail(item.company_email || item.email || '');
        setContactPersonName(item.contact_person_name || '');
        setContactPersonMobile(item.contact_person_mobile || '');
        setContactPersonEmail(item.contact_person_email || '');
        setAddress(item.address || '');
        setCountry(item.country || '');
        setState(item.state || '');
        setStateCode(item.state_code || '');
        setDistrict(item.district || '');
        setCity(item.city || '');
        setPincode(item.pincode || '');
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

  const handleFetchGst = async () => {
    const clean = gstin.trim().toUpperCase();
    if (!clean) {
      setGstError('Please enter a 15-character GSTIN first.');
      return;
    }
    if (!GSTIN_RE.test(clean)) {
      setGstError('Invalid GSTIN format. Expected 15 characters (e.g. 33AAACC1206D1ZN).');
      return;
    }
    setGstFetching(true);
    setGstError(null);
    setGstSuccessMsg(null);
    setError(null);
    setDuplicateSupplier(null);
    try {
      const res = await contactsApi.lookupGstin(clean);
      const d = res.data;
      setGstin(d.gstin);
      if (d.legalName || d.tradeName) setCompanyName(d.legalName || d.tradeName);
      if (d.tradeName) setTradeName(d.tradeName);
      if (d.businessType) setGstBusinessType(d.businessType);
      if (d.registrationStatus) setGstRegistrationStatus(d.registrationStatus);
      if (d.registrationDate) setGstRegistrationDate(d.registrationDate);
      if (d.address) setAddress(d.address);
      if (d.pincode) setPincode(d.pincode);
      if (d.stateCode) setStateCode(d.stateCode);
      if (d.state) {
        setCountry((prev) => prev || 'India');
        setState(d.state);
      }
      if (d.district) setDistrict(d.district);
      if (d.city || d.district) setCity(d.city || d.district);

      if (res.duplicateSupplier && (!isEdit || String(res.duplicateSupplier.id) !== String(id))) {
        setDuplicateSupplier(res.duplicateSupplier);
      }

      if (!d.isActive) {
        const warn = `GST details fetched. Warning: GST status is "${d.registrationStatus}".`;
        setGstSuccessMsg(warn);
        showToast(warn, 'error');
      } else {
        setGstSuccessMsg('GST details fetched successfully. You can edit any field before saving.');
        showToast('GST details fetched successfully.');
      }
    } catch (err: any) {
      setGstError(err?.message || 'Unable to fetch GST details. You can enter supplier details manually.');
    } finally {
      setGstFetching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!companyName.trim()) {
      setError('Supplier Company Name is required.');
      return;
    }
    const cleanGstin = gstin.trim().toUpperCase();
    if (cleanGstin && !GSTIN_RE.test(cleanGstin)) {
      setError('Invalid GSTIN format. Expected 15 characters (e.g. 33AAACC1206D1ZN).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        company_group: companyGroup || null,
        gstin: cleanGstin || null,
        company_name: companyName.trim(),
        name: contactPersonName.trim() || companyName.trim(),
        trade_name: tradeName.trim() || null,
        gst_business_type: gstBusinessType.trim() || null,
        gst_registration_status: gstRegistrationStatus.trim() || null,
        gst_registration_date: gstRegistrationDate.trim() || null,
        phone: phone.trim() || contactPersonMobile.trim(),
        email: companyEmail.trim() || null,
        company_email: companyEmail.trim() || null,
        contact_person_name: contactPersonName.trim() || null,
        contact_person_mobile: contactPersonMobile.trim() || null,
        contact_person_email: contactPersonEmail.trim() || null,
        address: address.trim() || null,
        country: country || null,
        state: state || null,
        state_code: stateCode.trim() || null,
        district: district.trim() || null,
        city: city.trim() || null,
        pincode: pincode.trim() || null,
        active: isActive ? 1 : 0,
      };
      if (isEdit && id) {
        await contactsApi.updateSupplier(Number(id), payload);
        showToast('Supplier updated successfully.');
      } else {
        await contactsApi.createSupplier(payload);
        showToast('Supplier added successfully.');
      }
      navigate('/contacts/suppliers');
    } catch (err: any) {
      setError(err?.message || 'Failed to save supplier.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-96 animate-pulse rounded-2xl bg-white" />;

  const gstActiveFlag = gstRegistrationStatus
    ? gstRegistrationStatus.toLowerCase() === 'active'
    : null;
  const showGstExtras = Boolean(
    tradeName || gstBusinessType || gstRegistrationStatus || gstRegistrationDate || district || pincode
  );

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
          <Link to="/contacts/suppliers" className="text-[#3C9F89] hover:text-[#057A70]">Contacts</Link>
          <span>/</span>
          <span className="text-[#3C9F89]">{isEdit ? 'Edit Supplier' : 'Add Suppliers'}</span>
        </nav>
      </div>

      {/* Main White Card */}
      <form onSubmit={handleSubmit} className="rounded-2xl border border-[#EBEBEB] bg-white p-5 sm:p-6 shadow-xs space-y-5">
        {/* Card Top Row: Status badge & Back to List */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
          <div className="flex items-center gap-2">
            {gstRegistrationStatus && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
                  gstActiveFlag
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <RiShieldCheckLine className="h-3.5 w-3.5" />
                GST Status: {gstRegistrationStatus}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate('/contacts/suppliers')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAF7F2] px-4 text-xs font-bold text-[#374151] hover:bg-[#F1F5F9] cursor-pointer"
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

        {/* 3-Column Reference Layout */}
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
                  setGstSuccessMsg(null);
                  setDuplicateSupplier(null);
                }}
                placeholder="Enter GSTIN"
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
                    : 'Find GSTIN & Fetch Details'
                }
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#3C9F89] px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-[#057A70] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
              >
                {gstFetching ? (
                  <RiRefreshLine className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RiSearchLine className="h-3.5 w-3.5" />
                )}
                {gstFetching ? 'Fetching...' : 'Find'}
              </button>
            </div>
            {gstStatus === 'DISABLED' && (
              <p className="mt-1 text-[10px] font-semibold text-amber-700">
                GST Verification disabled. <Link to="/settings/integration" className="underline">Manage</Link>
              </p>
            )}
            {gstStatus === 'CONFIGURATION_MISSING' && (
              <p className="mt-1 text-[10px] font-semibold text-amber-700">
                GSTINAPI not configured. <Link to="/settings/integration" className="underline">Configure</Link>
              </p>
            )}
          </div>

          <div>
            <label className={LABEL_CLS}>
              Supplier Company Name <span className="text-rose-500">*</span>
            </label>
            <input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Enter Supplier Company Name"
              className={INPUT_CLS}
            />
          </div>

          {/* Inline GST feedback banners spanning full width */}
          {(gstSuccessMsg || gstError || duplicateSupplier) && (
            <div className="md:col-span-2 lg:col-span-3 space-y-2">
              {gstSuccessMsg && (
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                    gstActiveFlag === false
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  <RiCheckLine className="h-4 w-4 shrink-0" />
                  <span>{gstSuccessMsg}</span>
                </div>
              )}
              {gstError && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                  <span>{gstError}</span>
                  <button type="button" onClick={handleFetchGst} className="shrink-0 font-extrabold underline cursor-pointer">
                    Retry
                  </button>
                </div>
              )}
              {duplicateSupplier && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
                  Existing supplier found with this GSTIN: <strong>{duplicateSupplier.name}</strong>.{' '}
                  <Link to={`/contacts/suppliers/${duplicateSupplier.id}/edit`} className="font-extrabold underline">
                    Open existing supplier
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Row 2 */}
          <div>
            <label className={LABEL_CLS}>Company Phone Number</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter Company Phone Number"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Company Email Id</label>
            <input
              type="email"
              value={companyEmail}
              onChange={(e) => setCompanyEmail(e.target.value)}
              placeholder="Enter Company Email Id"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Contact Person Name</label>
            <input
              value={contactPersonName}
              onChange={(e) => setContactPersonName(e.target.value)}
              placeholder="Enter Contact Person Name"
              className={INPUT_CLS}
            />
          </div>

          {/* Row 3 */}
          <div>
            <label className={LABEL_CLS}>Contact Person Mobile Number</label>
            <input
              value={contactPersonMobile}
              onChange={(e) => setContactPersonMobile(e.target.value)}
              placeholder="Enter Contact Person Mobile Number"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Contact Person Email Id</label>
            <input
              type="email"
              value={contactPersonEmail}
              onChange={(e) => setContactPersonEmail(e.target.value)}
              placeholder="Enter Contact Person Email Id"
              className={INPUT_CLS}
            />
          </div>

          <div className="lg:row-span-2">
            <label className={LABEL_CLS}>Address</label>
            <textarea
              rows={5}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Enter Complete Address"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs font-semibold text-[#242424] outline-none placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15"
            />
          </div>

          {/* Row 4 */}
          <div>
            <label className={LABEL_CLS}>Country</label>
            <select
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setState('');
                setCity('');
                setStateCode('');
              }}
              className={INPUT_CLS}
            >
              <option value="">-- Select --</option>
              {country && !countries.some((c) => c.name === country) && (
                <option value={country}>{country}</option>
              )}
              {countries.map((c) => <option key={c.code || c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>

          <div>
            <label className={LABEL_CLS}>State</label>
            <select value={state} onChange={(e) => handleStateChange(e.target.value)} className={INPUT_CLS}>
              <option value="">-- Select --</option>
              {state && !states.some((s) => s.name === state) && (
                <option value={state}>{state}</option>
              )}
              {states.map((s) => <option key={s.stateCode || s.name} value={s.name}>{s.name}</option>)}
            </select>
          </div>

          {/* Row 5 */}
          <div>
            <label className={LABEL_CLS}>City</label>
            <input
              list="supplier-city-options"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="-- Select or Enter City --"
              className={INPUT_CLS}
            />
            <datalist id="supplier-city-options">
              {cities.map((c) => <option key={c.name} value={c.name} />)}
            </datalist>
          </div>

          <div>
            <label className={LABEL_CLS}>State Code</label>
            <input
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              placeholder="Enter State Code"
              className={`${INPUT_CLS} font-mono`}
            />
          </div>

          <div className="flex h-10 items-center self-end">
            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded accent-[#3C9F89]"
              />
              <span className="text-xs font-bold text-[#374151]">Is Active</span>
            </label>
          </div>
        </div>

        {/* Persisted GST Details (editable) */}
        {showGstExtras && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#057A70]">
              Fetched GST Registration Details (Saved with Supplier)
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={LABEL_CLS}>Trade Name</label>
                <input value={tradeName} onChange={(e) => setTradeName(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Business Type</label>
                <input value={gstBusinessType} onChange={(e) => setGstBusinessType(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Registration Date</label>
                <input value={gstRegistrationDate} onChange={(e) => setGstRegistrationDate(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>District</label>
                <input value={district} onChange={(e) => setDistrict(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Pincode</label>
                <input
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  maxLength={6}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
            </div>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#3C9F89] px-6 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-[#057A70] disabled:opacity-60 cursor-pointer"
          >
            {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/contacts/suppliers')}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAF7F2] px-6 text-xs font-bold text-[#374151] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <RiCloseLine className="h-4 w-4" />
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};
