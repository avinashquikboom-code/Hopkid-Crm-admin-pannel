import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiBuilding2Line,
  RiCheckLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiHome4Line,
  RiMapPinLine,
  RiRefreshLine,
  RiSaveLine,
  RiSearchLine,
  RiShieldCheckLine,
  RiToggleLine,
  RiUserLine,
} from '@remixicon/react';
import { contactsApi } from '@/features/contacts/api';
import { branchesApi } from '@/features/masters/api';
import { gstIntegrationApi } from '@/features/settings/api';
import { useToast } from '@/shared/context/ToastContext';

const INPUT_CLS =
  'h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F9FAFB] px-3 text-xs font-semibold text-[#1F2937] outline-none transition-all placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15';
const LABEL_CLS = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-[#4B5563]';
const CARD_CLS = 'rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-xs';
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const SupplierFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  // A. Company Information
  const [companyGroup, setCompanyGroup] = useState('');
  const [gstin, setGstin] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [gstBusinessType, setGstBusinessType] = useState('');
  const [gstRegistrationStatus, setGstRegistrationStatus] = useState('');
  const [gstRegistrationDate, setGstRegistrationDate] = useState('');
  const [phone, setPhone] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');

  // B. Contact Person
  const [contactPersonName, setContactPersonName] = useState('');
  const [contactPersonMobile, setContactPersonMobile] = useState('');
  const [contactPersonEmail, setContactPersonEmail] = useState('');

  // C. Registered Address
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');

  // D. Status
  const [isActive, setIsActive] = useState(true);

  // Master dropdown data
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
        setGstSuccessMsg('GST details fetched successfully. Review and edit if needed before saving.');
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

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-64 animate-pulse rounded-xl bg-white" />
        <div className="h-56 animate-pulse rounded-2xl bg-white" />
        <div className="h-44 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  const gstActiveFlag = gstRegistrationStatus
    ? gstRegistrationStatus.toLowerCase() === 'active'
    : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-20 sm:pb-6">
      {/* Header & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#1F2937]">
            {isEdit ? 'Edit Supplier' : 'Add Suppliers'}
          </h1>
          <nav className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
            <Link to="/" className="hover:text-[#057A70]"><RiHome4Line className="h-3.5 w-3.5" /></Link>
            <span>/</span>
            <Link to="/contacts/suppliers" className="text-[#3C9F89] hover:text-[#057A70]">Contacts</Link>
            <span>/</span>
            <Link to="/contacts/suppliers" className="text-[#3C9F89] hover:text-[#057A70]">Suppliers</Link>
            <span>/</span>
            <span className="text-[#374151]">{isEdit ? 'Edit' : 'Add'}</span>
          </nav>
        </div>
        <button
          type="button"
          onClick={() => navigate('/contacts/suppliers')}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 text-xs font-bold text-[#374151] shadow-2xs hover:border-[#3C9F89] hover:text-[#057A70] cursor-pointer"
        >
          <RiArrowLeftLine className="h-4 w-4" />
          Back to List
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* A. Company Information */}
      <section className={CARD_CLS}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF7F4] text-[#057A70]">
              <RiBuilding2Line className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#1F2937]">Company Information</h2>
              <p className="text-[11px] font-medium text-[#6B7280]">
                Enter GSTIN to auto-fill verified business details from GSTINAPI.in
              </p>
            </div>
          </div>
          {gstRegistrationStatus && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
                gstActiveFlag
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <RiShieldCheckLine className="h-3.5 w-3.5" />
              GST: {gstRegistrationStatus}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className={LABEL_CLS}>Company</label>
            <select value={companyGroup} onChange={(e) => setCompanyGroup(e.target.value)} className={INPUT_CLS}>
              <option value="">-- Select Company --</option>
              {companies.map((c) => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className={LABEL_CLS}>GSTIN</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={gstin}
                onChange={(e) => {
                  setGstin(e.target.value.toUpperCase());
                  setGstError(null);
                  setGstSuccessMsg(null);
                  setDuplicateSupplier(null);
                }}
                placeholder="Enter 15-character GSTIN (e.g. 33AAACC1206D1ZN)"
                maxLength={15}
                className={`${INPUT_CLS} uppercase font-mono tracking-wide`}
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
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#057A70] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
              >
                {gstFetching ? (
                  <RiRefreshLine className="h-4 w-4 animate-spin" />
                ) : (
                  <RiSearchLine className="h-4 w-4" />
                )}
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
                or enter details manually.
              </p>
            )}
            {gstSuccessMsg && (
              <div
                className={`mt-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-semibold ${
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
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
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
              <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                Existing supplier already registered with this GSTIN: <strong>{duplicateSupplier.name}</strong>.{' '}
                <Link to={`/contacts/suppliers/${duplicateSupplier.id}/edit`} className="font-extrabold underline">
                  Open existing supplier
                </Link>
              </div>
            )}
          </div>

          <div>
            <label className={LABEL_CLS}>
              Supplier Company Name <span className="text-rose-500">*</span>
            </label>
            <input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Legal / Registered Company Name"
              className={INPUT_CLS}
            />
          </div>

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
            <label className={LABEL_CLS}>Company Email ID</label>
            <input
              type="email"
              value={companyEmail}
              onChange={(e) => setCompanyEmail(e.target.value)}
              placeholder="Enter Company Email ID"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Trade Name</label>
            <input
              value={tradeName}
              onChange={(e) => setTradeName(e.target.value)}
              placeholder="Auto-filled from GST or enter manually"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Business Type</label>
            <input
              value={gstBusinessType}
              onChange={(e) => setGstBusinessType(e.target.value)}
              placeholder="e.g. Regular / Composition"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>GST Registration Date</label>
            <input
              value={gstRegistrationDate}
              onChange={(e) => setGstRegistrationDate(e.target.value)}
              placeholder="YYYY-MM-DD"
              className={INPUT_CLS}
            />
          </div>
        </div>
      </section>

      {/* B. Contact Person */}
      <section className={CARD_CLS}>
        <div className="mb-4 flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF7F4] text-[#057A70]">
            <RiUserLine className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-[#1F2937]">Contact Person</h2>
            <p className="text-[11px] font-medium text-[#6B7280]">Primary representative for purchases &amp; follow-ups</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-3">
          <div>
            <label className={LABEL_CLS}>Contact Person Name</label>
            <input
              value={contactPersonName}
              onChange={(e) => setContactPersonName(e.target.value)}
              placeholder="Enter Contact Person Name"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Contact Person Mobile Number</label>
            <input
              value={contactPersonMobile}
              onChange={(e) => setContactPersonMobile(e.target.value)}
              placeholder="Enter 10-digit Mobile Number"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Contact Person Email ID</label>
            <input
              type="email"
              value={contactPersonEmail}
              onChange={(e) => setContactPersonEmail(e.target.value)}
              placeholder="Enter Contact Person Email ID"
              className={INPUT_CLS}
            />
          </div>
        </div>
      </section>

      {/* C. Registered Address */}
      <section className={CARD_CLS}>
        <div className="mb-4 flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF7F4] text-[#057A70]">
            <RiMapPinLine className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-[#1F2937]">Registered Address</h2>
            <p className="text-[11px] font-medium text-[#6B7280]">Principal place of business &amp; GST billing address</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="md:col-span-2 lg:col-span-3">
            <label className={LABEL_CLS}>Address</label>
            <textarea
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Enter Complete Registered Address"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F9FAFB] p-3 text-xs font-semibold text-[#1F2937] outline-none transition-all placeholder:text-[#9CA3AF] focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
            />
          </div>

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
              <option value="">-- Select Country --</option>
              {country && !countries.some((c) => c.name === country) && (
                <option value={country}>{country}</option>
              )}
              {countries.map((c) => (
                <option key={c.code || c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={LABEL_CLS}>State</label>
            <select value={state} onChange={(e) => handleStateChange(e.target.value)} className={INPUT_CLS}>
              <option value="">-- Select State --</option>
              {state && !states.some((s) => s.name === state) && (
                <option value={state}>{state}</option>
              )}
              {states.map((s) => (
                <option key={s.stateCode || s.name} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={LABEL_CLS}>State Code</label>
            <input
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              placeholder="e.g. 24"
              className={`${INPUT_CLS} font-mono`}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>City</label>
            <input
              list="supplier-city-options"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Select or enter City"
              className={INPUT_CLS}
            />
            <datalist id="supplier-city-options">
              {cities.map((c) => (
                <option key={c.name} value={c.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label className={LABEL_CLS}>District</label>
            <input
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="Enter District"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Pincode</label>
            <input
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="e.g. 395010"
              maxLength={6}
              className={`${INPUT_CLS} font-mono`}
            />
          </div>
        </div>
      </section>

      {/* D. Supplier Status */}
      <section className={CARD_CLS}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF7F4] text-[#057A70]">
              <RiToggleLine className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#1F2937]">Supplier Status</h2>
              <p className="text-[11px] font-medium text-[#6B7280]">
                Inactive suppliers cannot be selected on new purchase bills.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2 text-xs font-extrabold text-[#1F2937] select-none">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded accent-[#3C9F89]"
            />
            <span>{isActive ? 'Is Active (Yes)' : 'Inactive (No)'}</span>
          </label>
        </div>
      </section>

      {/* Sticky Action Footer (mobile-friendly) */}
      <div className="sticky bottom-0 z-20 -mx-1 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-[#E5E7EB] bg-white/95 px-5 py-3.5 shadow-sm backdrop-blur-xs sm:static sm:mx-0">
        <button
          type="button"
          onClick={() => navigate('/contacts/suppliers')}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FAF7F2] px-6 text-xs font-bold text-[#374151] hover:bg-[#F1F5F9] cursor-pointer"
        >
          <RiCloseLine className="h-4 w-4" />
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#3C9F89] px-7 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-[#057A70] disabled:opacity-60 cursor-pointer"
        >
          {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
          {saving ? 'Saving...' : isEdit ? 'Update Supplier' : 'Save Supplier'}
        </button>
      </div>
    </form>
  );
};
