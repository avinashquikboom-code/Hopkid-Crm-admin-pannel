import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  RiArrowLeftLine,
  RiBuilding2Line,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiImageAddLine,
  RiRefreshLine,
  RiSaveLine,
  RiStore2Line,
} from '@/shared/components/FaIcons';
import { SearchableSelect, type SearchableOption } from '@/shared/components/SearchableSelect';
import { useToast } from '@/shared/context/ToastContext';
import { branchesApi } from '@/features/masters/api';

interface BranchFormData {
  branchCode: string;
  companyName: string;
  branchType: string;
  branchName: string;
  gstNumber: string;
  panNumber: string;
  phone: string;
  email: string;
  contactPersonName: string;
  contactPersonMobile: string;
  contactPersonEmail: string;
  address: string;
  country: string;
  state: string;
  city: string;
  stateCode: string;
  pincode: string;
  logoUrl: string;
  latitude: string;
  longitude: string;
  billPrefix: string;
  creditNotePrefix: string;
  exchangePrefix: string;
  googleReviewLink: string;
  stockTallyBarcode: boolean;
  scanBarcode: boolean;
  isActive: boolean;
  enablePosLogin: boolean;
  hasExistingPosPassword: boolean;
  posPassword: string;
  posConfirmPassword: string;
}

const INITIAL_FORM: BranchFormData = {
  branchCode: '',
  companyName: '',
  branchType: 'Local Branch',
  branchName: '',
  gstNumber: '',
  panNumber: '',
  phone: '',
  email: '',
  contactPersonName: '',
  contactPersonMobile: '',
  contactPersonEmail: '',
  address: '',
  country: 'India',
  state: '',
  city: '',
  stateCode: '',
  pincode: '',
  logoUrl: '',
  latitude: '',
  longitude: '',
  billPrefix: '',
  creditNotePrefix: '',
  exchangePrefix: '',
  googleReviewLink: '',
  stockTallyBarcode: false,
  scanBarcode: false,
  isActive: true,
  enablePosLogin: false,
  hasExistingPosPassword: false,
  posPassword: '',
  posConfirmPassword: '',
};

const GSTIN_RE = /^[0-9A-Z]{15}$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;
const PINCODE_RE = /^[0-9A-Za-z\s-]{4,10}$/;

const INPUT_CLS =
  'h-10 w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#242424] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15';

const LABEL_CLS = 'mb-1.5 block text-[11px] font-bold text-[#545454]';

export const BranchMasterFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isEdit = Boolean(id);
  const [form, setForm] = useState<BranchFormData>(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Dropdown metadata
  const [companies, setCompanies] = useState<SearchableOption[]>([]);
  const [branchTypes, setBranchTypes] = useState<SearchableOption[]>([
    { value: 'Head Office', label: 'Head Office' },
    { value: 'Regional Office', label: 'Regional Office' },
    { value: 'Local Branch', label: 'Local Branch' },
  ]);
  const [countries, setCountries] = useState<SearchableOption[]>([]);
  const [states, setStates] = useState<Array<{ name: string; stateCode: string }>>([]);
  const [cities, setCities] = useState<SearchableOption[]>([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);

  const setField = <K extends keyof BranchFormData>(key: K, value: BranchFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setFormError(null);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  // Load initial metadata + branch record (edit) or next code preview (create)
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setLoading(true);
      try {
        const [compRes, typeRes, countryRes] = await Promise.all([
          branchesApi.companies(),
          branchesApi.types(),
          branchesApi.countries(),
        ]);

        if (cancelled) return;

        const compItems = (compRes.data || compRes.items || []) as Array<{ name: string; code?: string | null }>;
        setCompanies(compItems.map((c) => ({ value: c.name, label: c.name, sublabel: c.code || undefined })));

        const typeItems = (typeRes.data || typeRes.items || []) as string[];
        if (typeItems.length > 0) {
          setBranchTypes(typeItems.map((t) => ({ value: t, label: t })));
        }

        const countryItems = (countryRes.data || countryRes.items || []) as Array<{ name: string; code: string }>;
        setCountries(countryItems.map((c) => ({ value: c.name, label: c.name, sublabel: c.code })));

        if (isEdit && id) {
          const brRes = await branchesApi.get(Number(id));
          if (cancelled) return;
          const b = brRes.data || brRes.item;
          if (!b) throw new Error('Branch not found');
          const loadedCountry = b.country || 'India';
          setForm({
            branchCode: b.code || b.branchCode || '',
            companyName: b.company_name || b.companyName || '',
            branchType: b.type || b.branchType || 'Local Branch',
            branchName: b.name || b.branchName || '',
            gstNumber: b.gstin || '',
            panNumber: b.pan_number || '',
            phone: b.phone || '',
            email: b.email || '',
            contactPersonName: b.contact_person_name || '',
            contactPersonMobile: b.contact_person_mobile || '',
            contactPersonEmail: b.contact_person_email || '',
            address: b.address || '',
            country: loadedCountry,
            state: b.state || '',
            city: b.city || '',
            stateCode: b.state_code || '',
            pincode: b.pincode || '',
            logoUrl: b.logo_url || '',
            latitude: b.latitude || '',
            longitude: b.longitude || '',
            billPrefix: b.bill_prefix || '',
            creditNotePrefix: b.credit_note_prefix || '',
            exchangePrefix: b.exchange_prefix || '',
            googleReviewLink: b.google_review_link || '',
            stockTallyBarcode: Boolean(b.stock_tally_barcode),
            scanBarcode: Boolean(b.scan_barcode),
            isActive: b.active === 1 || b.isActive === true,
            enablePosLogin: Boolean(b.pos_login_enabled),
            hasExistingPosPassword: Boolean(b.hasPosPassword),
            posPassword: '',
            posConfirmPassword: '',
          });
          // Ensure legacy types remain selectable when editing older records
          if (b.type && !typeItems.includes(b.type)) {
            setBranchTypes((prev) => [...prev, { value: b.type, label: b.type }]);
          }
          setDirty(false);
        } else {
          const codeRes = await branchesApi.nextCode();
          if (cancelled) return;
          const preview = codeRes.data?.nextCode || codeRes.nextCode || 'BR-0001';
          setForm((prev) => ({ ...prev, branchCode: preview }));
          setDirty(false);
        }
      } catch (err: any) {
        if (!cancelled) {
          setFormError(err?.message || 'Failed to load Branch Master data.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  // Dependent dropdown: Country -> States
  useEffect(() => {
    let cancelled = false;
    if (!form.country) {
      setStates([]);
      return;
    }
    setLoadingStates(true);
    branchesApi
      .states(form.country)
      .then((res) => {
        if (cancelled) return;
        const items = (res.data || res.items || []) as Array<{ name: string; stateCode: string }>;
        setStates(items);
      })
      .catch(() => {
        if (!cancelled) setStates([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingStates(false);
      });
    return () => {
      cancelled = true;
    };
  }, [form.country]);

  // Dependent dropdown: State -> Cities
  useEffect(() => {
    let cancelled = false;
    if (!form.country || !form.state) {
      setCities([]);
      return;
    }
    setLoadingCities(true);
    branchesApi
      .cities(form.country, form.state)
      .then((res) => {
        if (cancelled) return;
        const items = (res.data || res.items || []) as Array<{ name: string }>;
        setCities(items.map((c) => ({ value: c.name, label: c.name })));
      })
      .catch(() => {
        if (!cancelled) setCities([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingCities(false);
      });
    return () => {
      cancelled = true;
    };
  }, [form.country, form.state]);

  const stateOptions = useMemo<SearchableOption[]>(
    () => states.map((s) => ({ value: s.name, label: s.name, sublabel: s.stateCode })),
    [states]
  );

  // Preserve an existing custom city/state option when editing legacy rows
  const mergedStateOptions = useMemo(() => {
    if (form.state && !stateOptions.some((o) => o.value === form.state)) {
      return [{ value: form.state, label: form.state }, ...stateOptions];
    }
    return stateOptions;
  }, [form.state, stateOptions]);

  const mergedCityOptions = useMemo(() => {
    if (form.city && !cities.some((o) => o.value === form.city)) {
      return [{ value: form.city, label: form.city }, ...cities];
    }
    return cities;
  }, [form.city, cities]);

  const handleCountryChange = (newCountry: string) => {
    setForm((prev) => ({
      ...prev,
      country: newCountry,
      state: '',
      stateCode: '',
      city: '',
    }));
    setDirty(true);
    setFormError(null);
  };

  const handleStateChange = (newState: string) => {
    const matched = states.find((s) => s.name === newState);
    setForm((prev) => ({
      ...prev,
      state: newState,
      stateCode: matched?.stateCode || '',
      city: '',
    }));
    setDirty(true);
    setFormError(null);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WebP, GIF, AVIF).', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Branch logo must be 5 MB or smaller.', 'error');
      return;
    }
    setUploadingLogo(true);
    try {
      const url = await branchesApi.uploadLogo(file);
      if (url) {
        setField('logoUrl', url);
        showToast('Branch logo uploaded');
      } else {
        showToast('Upload succeeded but no file URL was returned.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload branch logo', 'error');
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.branchName.trim()) errs.branchName = 'Branch Name is required.';
    if (!form.branchType) errs.branchType = 'Branch Type is required.';

    if (form.gstNumber.trim() && !GSTIN_RE.test(form.gstNumber.trim().toUpperCase())) {
      errs.gstNumber = 'GST Number must be 15 alphanumeric characters.';
    }
    if (form.panNumber.trim() && !PAN_RE.test(form.panNumber.trim().toUpperCase())) {
      errs.panNumber = 'PAN Number must follow format ABCDE1234F.';
    }
    if (form.phone.trim() && !PHONE_RE.test(form.phone.trim())) {
      errs.phone = 'Enter a valid branch mobile number.';
    }
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) {
      errs.email = 'Enter a valid branch email address.';
    }
    if (form.contactPersonMobile.trim() && !PHONE_RE.test(form.contactPersonMobile.trim())) {
      errs.contactPersonMobile = 'Enter a valid contact person mobile number.';
    }
    if (form.contactPersonEmail.trim() && !EMAIL_RE.test(form.contactPersonEmail.trim())) {
      errs.contactPersonEmail = 'Enter a valid contact person email.';
    }
    if (form.pincode.trim() && !PINCODE_RE.test(form.pincode.trim())) {
      errs.pincode = 'Enter a valid pincode.';
    }
    if (form.latitude.trim()) {
      const lat = Number(form.latitude);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) errs.latitude = 'Latitude must be between -90 and 90.';
    }
    if (form.longitude.trim()) {
      const lng = Number(form.longitude);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) errs.longitude = 'Longitude must be between -180 and 180.';
    }
    if (form.googleReviewLink.trim()) {
      try {
        const u = new URL(form.googleReviewLink.trim());
        if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('bad');
      } catch {
        errs.googleReviewLink = 'Enter a valid http:// or https:// URL.';
      }
    }
    if (form.enablePosLogin) {
      const needsPassword = !isEdit || !form.hasExistingPosPassword;
      if (needsPassword && form.posPassword.length < 6) {
        errs.posPassword = 'POS Password (min 6 characters) is required when POS Store Login is enabled.';
      } else if (form.posPassword && form.posPassword.length < 6) {
        errs.posPassword = 'POS Password must be at least 6 characters.';
      }
      if ((form.posPassword || form.posConfirmPassword) && form.posPassword !== form.posConfirmPassword) {
        errs.posConfirmPassword = 'POS Password and Confirm Password do not match.';
      }
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted validation errors before saving.');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !validate()) return;

    setSaving(true);
    setFormError(null);
    try {
      // Never send branchCode on create (backend generates it atomically)
      const payload = {
        companyName: form.companyName.trim(),
        branchType: form.branchType,
        branchName: form.branchName.trim(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        panNumber: form.panNumber.trim().toUpperCase(),
        branchMobile: form.phone.trim(),
        branchEmail: form.email.trim().toLowerCase(),
        contactPersonName: form.contactPersonName.trim(),
        contactPersonMobile: form.contactPersonMobile.trim(),
        contactPersonEmail: form.contactPersonEmail.trim().toLowerCase(),
        address: form.address.trim(),
        country: form.country,
        state: form.state,
        city: form.city,
        stateCode: form.stateCode.trim(),
        pincode: form.pincode.trim(),
        logoUrl: form.logoUrl.trim(),
        latitude: form.latitude.trim(),
        longitude: form.longitude.trim(),
        billPrefix: form.billPrefix.trim(),
        creditNotePrefix: form.creditNotePrefix.trim(),
        exchangePrefix: form.exchangePrefix.trim(),
        googleReviewLink: form.googleReviewLink.trim(),
        stockTallyBarcode: form.stockTallyBarcode,
        scanBarcode: form.scanBarcode,
        isActive: form.isActive,
        pos_login_enabled: form.enablePosLogin,
        ...(form.posPassword ? { pos_password: form.posPassword } : {}),
      };

      if (isEdit && id) {
        await branchesApi.update(Number(id), payload);
        showToast('Branch updated successfully');
      } else {
        const res = await branchesApi.create(payload);
        const createdCode = res?.data?.branchCode || res?.data?.code || res?.item?.code || '';
        showToast(createdCode ? `Branch created with code ${createdCode}` : 'Branch created successfully');
      }
      setDirty(false);
      navigate('/masters/branches');
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save branch. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    navigate('/masters/branches');
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-64 animate-pulse rounded-xl bg-white" />
        <div className="h-96 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF7F4] text-[#057A70]">
              <RiBuilding2Line className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-brand text-xl sm:text-2xl font-extrabold text-[#242424]">
                {isEdit ? 'Edit Branch Master' : 'Branch Master'}
              </h1>
              <p className="text-xs font-semibold text-[#545454]">
                {isEdit
                  ? `Updating branch ${form.branchCode} — branch code is locked and cannot be changed.`
                  : 'Create a new branch with an automatically generated unique Branch Code.'}
              </p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCancel}
          className="flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-bold text-[#242424] hover:bg-[#EBF7F4] hover:text-[#057A70]"
        >
          <RiArrowLeftLine className="h-4 w-4" />
          Branch Master Records
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
        >
          <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. Branch Information */}
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between border-b border-[#EBEBEB] pb-3">
            <h2 className="font-brand text-sm font-bold text-[#242424]">Branch Information</h2>
            <span className="rounded-lg bg-[#EBF7F4] px-2.5 py-1 text-[10px] font-bold text-[#057A70]">
              {isEdit ? 'Editing Record' : 'Auto Code Enabled'}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="branchCode" className={LABEL_CLS}>
                Branch Code <span className="text-[#057A70]">(Auto Generated)</span>
              </label>
              <input
                id="branchCode"
                value={form.branchCode || 'BR-0001'}
                readOnly
                disabled
                className="h-10 w-full cursor-not-allowed rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4]/70 px-3 font-mono text-xs font-extrabold text-[#057A70] outline-none"
              />
              <p className="mt-1 text-[10px] font-medium text-[#6B7280]">
                {isEdit ? 'Branch code is permanent and read-only.' : 'Assigned atomically by server on save.'}
              </p>
            </div>

            <div>
              <label htmlFor="companyName" className={LABEL_CLS}>
                Company
              </label>
              <SearchableSelect
                id="companyName"
                value={form.companyName}
                onChange={(v) => setField('companyName', v)}
                options={companies}
                placeholder="Select company"
                searchPlaceholder="Search company..."
              />
            </div>

            <div>
              <label htmlFor="branchType" className={LABEL_CLS}>
                Branch Type <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                id="branchType"
                value={form.branchType}
                onChange={(v) => setField('branchType', v)}
                options={branchTypes}
                clearable={false}
                placeholder="Select branch type"
                searchPlaceholder="Search branch type..."
                error={Boolean(fieldErrors.branchType)}
              />
              {fieldErrors.branchType && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.branchType}</p>
              )}
            </div>

            <div>
              <label htmlFor="branchName" className={LABEL_CLS}>
                Branch Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="branchName"
                value={form.branchName}
                onChange={(e) => setField('branchName', e.target.value)}
                placeholder="e.g. Mumbai Flagship Branch"
                className={`${INPUT_CLS} ${fieldErrors.branchName ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.branchName && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.branchName}</p>
              )}
            </div>

            <div>
              <label htmlFor="gstNumber" className={LABEL_CLS}>
                GST Number
              </label>
              <input
                id="gstNumber"
                maxLength={15}
                value={form.gstNumber}
                onChange={(e) => setField('gstNumber', e.target.value.toUpperCase())}
                placeholder="27AABCH1234F1Z5"
                className={`${INPUT_CLS} font-mono uppercase ${fieldErrors.gstNumber ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.gstNumber && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.gstNumber}</p>
              )}
            </div>

            <div>
              <label htmlFor="panNumber" className={LABEL_CLS}>
                PAN Number
              </label>
              <input
                id="panNumber"
                maxLength={10}
                value={form.panNumber}
                onChange={(e) => setField('panNumber', e.target.value.toUpperCase())}
                placeholder="AABCH1234F"
                className={`${INPUT_CLS} font-mono uppercase ${fieldErrors.panNumber ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.panNumber && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.panNumber}</p>
              )}
            </div>
          </div>
        </section>

        {/* 2. Contact Information */}
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
          <h2 className="mb-4 border-b border-[#EBEBEB] pb-3 font-brand text-sm font-bold text-[#242424]">
            Contact Information
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="phone" className={LABEL_CLS}>
                Branch Mobile Number
              </label>
              <input
                id="phone"
                value={form.phone}
                onChange={(e) => setField('phone', e.target.value)}
                placeholder="9820112233"
                className={`${INPUT_CLS} ${fieldErrors.phone ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.phone}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className={LABEL_CLS}>
                Branch Email
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                placeholder="branch@hopkid.in"
                className={`${INPUT_CLS} ${fieldErrors.email ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="contactPersonName" className={LABEL_CLS}>
                Contact Person Name
              </label>
              <input
                id="contactPersonName"
                value={form.contactPersonName}
                onChange={(e) => setField('contactPersonName', e.target.value)}
                placeholder="Branch manager name"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="contactPersonMobile" className={LABEL_CLS}>
                Contact Person Mobile Number
              </label>
              <input
                id="contactPersonMobile"
                value={form.contactPersonMobile}
                onChange={(e) => setField('contactPersonMobile', e.target.value)}
                placeholder="9876543210"
                className={`${INPUT_CLS} ${fieldErrors.contactPersonMobile ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.contactPersonMobile && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.contactPersonMobile}</p>
              )}
            </div>

            <div>
              <label htmlFor="contactPersonEmail" className={LABEL_CLS}>
                Contact Person Email
              </label>
              <input
                id="contactPersonEmail"
                type="email"
                value={form.contactPersonEmail}
                onChange={(e) => setField('contactPersonEmail', e.target.value)}
                placeholder="manager@hopkid.in"
                className={`${INPUT_CLS} ${fieldErrors.contactPersonEmail ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.contactPersonEmail && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.contactPersonEmail}</p>
              )}
            </div>
          </div>
        </section>

        {/* 3. Address Information */}
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
          <h2 className="mb-4 border-b border-[#EBEBEB] pb-3 font-brand text-sm font-bold text-[#242424]">
            Address Information
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="address" className={LABEL_CLS}>
                Address
              </label>
              <textarea
                id="address"
                rows={2}
                value={form.address}
                onChange={(e) => setField('address', e.target.value)}
                placeholder="Shop/Plot number, street, landmark..."
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold text-[#242424] outline-none transition-colors focus:border-[#3C9F89] focus:bg-white focus:ring-2 focus:ring-[#3C9F89]/15"
              />
            </div>

            <div>
              <label htmlFor="country" className={LABEL_CLS}>
                Country
              </label>
              <SearchableSelect
                id="country"
                value={form.country}
                onChange={handleCountryChange}
                options={countries}
                placeholder="Select country"
                searchPlaceholder="Search country..."
              />
            </div>

            <div>
              <label htmlFor="state" className={LABEL_CLS}>
                State
              </label>
              <SearchableSelect
                id="state"
                value={form.state}
                onChange={handleStateChange}
                options={mergedStateOptions}
                disabled={!form.country}
                loading={loadingStates}
                placeholder={form.country ? 'Select state' : 'Select country first'}
                searchPlaceholder="Search state..."
              />
            </div>

            <div>
              <label htmlFor="city" className={LABEL_CLS}>
                City
              </label>
              <SearchableSelect
                id="city"
                value={form.city}
                onChange={(v) => setField('city', v)}
                options={mergedCityOptions}
                disabled={!form.state}
                loading={loadingCities}
                placeholder={form.state ? 'Select city' : 'Select state first'}
                searchPlaceholder="Search city..."
              />
            </div>

            <div>
              <label htmlFor="stateCode" className={LABEL_CLS}>
                State Code
              </label>
              <input
                id="stateCode"
                value={form.stateCode}
                onChange={(e) => setField('stateCode', e.target.value)}
                placeholder="e.g. 27"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="pincode" className={LABEL_CLS}>
                Pincode
              </label>
              <input
                id="pincode"
                maxLength={10}
                value={form.pincode}
                onChange={(e) => setField('pincode', e.target.value)}
                placeholder="400001"
                className={`${INPUT_CLS} ${fieldErrors.pincode ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.pincode && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.pincode}</p>
              )}
            </div>
          </div>
        </section>

        {/* 4. Additional Information */}
        <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
          <h2 className="mb-4 border-b border-[#EBEBEB] pb-3 font-brand text-sm font-bold text-[#242424]">
            Additional Information
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Branch Logo Upload */}
            <div className="sm:col-span-2 lg:col-span-3">
              <label className={LABEL_CLS}>Branch Logo</label>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#3C9F89]/50 bg-[#EBF7F4]/40">
                  {form.logoUrl ? (
                    <img
                      src={form.logoUrl}
                      alt="Branch logo preview"
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <RiStore2Line className="h-8 w-8 text-[#3C9F89]/70" />
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingLogo}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 rounded-xl border border-[#3C9F89] bg-[#EBF7F4] px-3.5 py-2 text-xs font-bold text-[#057A70] hover:bg-[#3C9F89] hover:text-white disabled:opacity-60"
                    >
                      {uploadingLogo ? (
                        <RiRefreshLine className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RiImageAddLine className="h-3.5 w-3.5" />
                      )}
                      {uploadingLogo ? 'Uploading...' : form.logoUrl ? 'Change Logo' : 'Upload Logo'}
                    </button>
                    {form.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setField('logoUrl', '')}
                        className="flex items-center gap-1 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#A7144C] hover:bg-[#FFF2F6]"
                      >
                        <RiDeleteBinLine className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-[#6B7280]">
                    PNG, JPG, WebP, GIF, or AVIF up to 5 MB.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="latitude" className={LABEL_CLS}>
                Latitude
              </label>
              <input
                id="latitude"
                value={form.latitude}
                onChange={(e) => setField('latitude', e.target.value)}
                placeholder="e.g. 19.0760"
                className={`${INPUT_CLS} ${fieldErrors.latitude ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.latitude && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.latitude}</p>
              )}
            </div>

            <div>
              <label htmlFor="longitude" className={LABEL_CLS}>
                Longitude
              </label>
              <input
                id="longitude"
                value={form.longitude}
                onChange={(e) => setField('longitude', e.target.value)}
                placeholder="e.g. 72.8777"
                className={`${INPUT_CLS} ${fieldErrors.longitude ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.longitude && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.longitude}</p>
              )}
            </div>

            <div>
              <label htmlFor="billPrefix" className={LABEL_CLS}>
                Bill Prefix
              </label>
              <input
                id="billPrefix"
                value={form.billPrefix}
                onChange={(e) => setField('billPrefix', e.target.value.toUpperCase())}
                placeholder="e.g. HK-INV-"
                className={`${INPUT_CLS} uppercase`}
              />
            </div>

            <div>
              <label htmlFor="creditNotePrefix" className={LABEL_CLS}>
                Credit Note Prefix
              </label>
              <input
                id="creditNotePrefix"
                value={form.creditNotePrefix}
                onChange={(e) => setField('creditNotePrefix', e.target.value.toUpperCase())}
                placeholder="e.g. HK-CN-"
                className={`${INPUT_CLS} uppercase`}
              />
            </div>

            <div>
              <label htmlFor="exchangePrefix" className={LABEL_CLS}>
                Exchange Prefix
              </label>
              <input
                id="exchangePrefix"
                value={form.exchangePrefix}
                onChange={(e) => setField('exchangePrefix', e.target.value.toUpperCase())}
                placeholder="e.g. HK-EX-"
                className={`${INPUT_CLS} uppercase`}
              />
            </div>

            <div>
              <label htmlFor="googleReviewLink" className={LABEL_CLS}>
                Google Review Link
              </label>
              <input
                id="googleReviewLink"
                type="url"
                value={form.googleReviewLink}
                onChange={(e) => setField('googleReviewLink', e.target.value)}
                placeholder="https://g.page/r/..."
                className={`${INPUT_CLS} ${fieldErrors.googleReviewLink ? 'border-rose-400' : ''}`}
              />
              {fieldErrors.googleReviewLink && (
                <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.googleReviewLink}</p>
              )}
            </div>
          </div>
        </section>

        {/* 5. Stock Transfer Settings & Branch Status */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
            <h2 className="mb-4 border-b border-[#EBEBEB] pb-3 font-brand text-sm font-bold text-[#242424]">
              Stock Transfer Settings
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-3.5 transition-colors hover:border-[#3C9F89]/50">
                <div>
                  <span className="block text-xs font-bold text-[#242424]">Stock Tally Barcode</span>
                  <span className="block text-[10px] font-medium text-[#6B7280]">
                    Enable barcode verification on tally
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={form.stockTallyBarcode}
                  onChange={(e) => setField('stockTallyBarcode', e.target.checked)}
                  className="h-4 w-4 accent-[#3C9F89]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-3.5 transition-colors hover:border-[#3C9F89]/50">
                <div>
                  <span className="block text-xs font-bold text-[#242424]">Scan Barcode</span>
                  <span className="block text-[10px] font-medium text-[#6B7280]">
                    Allow direct barcode scanning on transfer
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={form.scanBarcode}
                  onChange={(e) => setField('scanBarcode', e.target.checked)}
                  className="h-4 w-4 accent-[#3C9F89]"
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-[#EBEBEB] bg-white p-5 shadow-sm">
            <h2 className="mb-4 border-b border-[#EBEBEB] pb-3 font-brand text-sm font-bold text-[#242424]">
              Branch Status &amp; POS Access
            </h2>
            <div className="space-y-3">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#EBEBEB] bg-[#F8FAFC] p-3.5">
                <div>
                  <span className="block text-xs font-bold text-[#242424]">Is Active</span>
                  <span className="block text-[10px] font-medium text-[#6B7280]">
                    Active branches are visible across operations &amp; dropdowns
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setField('isActive', e.target.checked)}
                  className="h-4 w-4 accent-[#3C9F89]"
                />
              </label>

              <div className="rounded-xl border border-[#3C9F89]/30 bg-[#EBF7F4]/50 p-3.5">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <span className="block text-xs font-extrabold text-[#057A70]">
                      Enable POS Store Login
                    </span>
                    <span className="block text-[10px] font-medium text-[#545454]">
                      Allow this branch to sign in directly on POS
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.enablePosLogin}
                    onChange={(e) => setField('enablePosLogin', e.target.checked)}
                    className="h-4 w-4 accent-[#3C9F89]"
                  />
                </label>

                {form.enablePosLogin && (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="posPassword" className={LABEL_CLS}>
                        {isEdit ? 'New POS Password (optional)' : 'POS Password *'}
                      </label>
                      <input
                        id="posPassword"
                        type="password"
                        value={form.posPassword}
                        onChange={(e) => setField('posPassword', e.target.value)}
                        placeholder="Min 6 characters"
                        className={`${INPUT_CLS} bg-white ${fieldErrors.posPassword ? 'border-rose-400' : ''}`}
                      />
                      {fieldErrors.posPassword && (
                        <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.posPassword}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="posConfirmPassword" className={LABEL_CLS}>
                        Confirm Password
                      </label>
                      <input
                        id="posConfirmPassword"
                        type="password"
                        value={form.posConfirmPassword}
                        onChange={(e) => setField('posConfirmPassword', e.target.value)}
                        placeholder="Re-enter password"
                        className={`${INPUT_CLS} bg-white ${fieldErrors.posConfirmPassword ? 'border-rose-400' : ''}`}
                      />
                      {fieldErrors.posConfirmPassword && (
                        <p className="mt-1 text-[10px] font-semibold text-rose-600">{fieldErrors.posConfirmPassword}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Form Actions */}
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EBEBEB] bg-white/95 px-5 py-3.5 shadow-sm backdrop-blur">
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC]"
          >
            Branch Master Records
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleCancel}
              className="rounded-xl border border-[#EBEBEB] bg-white px-4 py-2 text-xs font-bold text-[#545454] hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingLogo}
              className="flex items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-60"
            >
              {saving ? (
                <RiRefreshLine className="h-4 w-4 animate-spin" />
              ) : (
                <RiSaveLine className="h-4 w-4" />
              )}
              {saving ? 'Saving...' : isEdit ? 'Update Branch' : 'Save Branch'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
