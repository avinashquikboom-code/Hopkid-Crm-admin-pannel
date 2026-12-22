import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  RiArrowRightLine,
  RiBarChartBoxLine,
  RiComputerLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiEyeOffLine,
  RiLockLine,
  RiRefreshLine,
  RiShieldCheckLine,
  RiStore2Line,
  RiUserLine,
  RiVolumeMuteLine,
  RiVolumeUpLine,
} from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { apiRequest } from '@/shared/api/client';

function playLoginChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.32);
  } catch {
    // ignore audio errors
  }
}

const HIGHLIGHTS = [
  {
    icon: RiComputerLine,
    title: 'Fast POS Billing',
    desc: 'Barcode scan, split payments, and instant GST receipts',
  },
  {
    icon: RiStore2Line,
    title: 'Multi-Warehouse ERP',
    desc: 'Real-time stock transfers, purchase orders, and branch control',
  },
  {
    icon: RiBarChartBoxLine,
    title: 'Live Retail Analytics',
    desc: 'Daily sales, margin insights, and automated audit trails',
  },
];

interface LoginErrorState {
  title: string;
  message: string;
}

function mapLoginError(rawError?: string, status?: number, requestId?: string): LoginErrorState {
  const msg = String(rawError || '').toLowerCase();
  const ref = requestId ? ` (Ref: ${requestId.slice(0, 8)})` : '';

  if (status === 400) {
    return {
      title: 'Invalid request',
      message: rawError || 'Please enter a valid username/email and password.',
    };
  }
  if (status === 401) {
    return {
      title: 'Invalid credentials',
      message: 'Please check your username/email and password and try again.',
    };
  }
  if (status === 403 || msg.includes('inactive') || msg.includes('disabled') || msg.includes('deactivated')) {
    return {
      title: 'Account inactive',
      message: 'Your account is inactive. Please contact your administrator.',
    };
  }
  if (status === 404) {
    return {
      title: 'Service unavailable',
      message: 'Authentication route was not found. Please contact your administrator.',
    };
  }
  if (status === 429 || msg.includes('too many') || msg.includes('rate limit')) {
    return {
      title: 'Too many attempts',
      message: 'Too many login attempts. Please try again later.',
    };
  }
  if (status === 502 || status === 503 || status === 504) {
    return {
      title: 'Backend unavailable',
      message: `The CRM server is temporarily unavailable. Please try again shortly.${ref}`,
    };
  }
  if (
    (status !== undefined && status >= 500) ||
    msg.includes('500') ||
    msg.includes('server error') ||
    msg.includes('something went wrong') ||
    msg.includes('internal crm error') ||
    msg.includes('relation ') ||
    msg.includes('does not exist') ||
    msg.includes('database')
  ) {
    return {
      title: 'Server error',
      message: `Something went wrong on the server. Please try again later.${ref}`,
    };
  }
  if (status === 0 || msg.includes('unable to reach') || msg.includes('network') || msg.includes('timed out')) {
    return {
      title: 'Connection error',
      message: 'Unable to connect to the server. Please check your internet connection.',
    };
  }
  if (msg.includes('locked') || msg.includes('suspended')) {
    return {
      title: 'Account locked',
      message: 'Your account is temporarily locked. Please contact your administrator.',
    };
  }
  return {
    title: 'Invalid credentials',
    message: 'Please check your username/email and password and try again.',
  };
}

export const LoginPage: React.FC = () => {
  const { isAuthenticated, user, login, storeLogin, soundEnabled, setSoundEnabled, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();
  const navigate = useNavigate();

  const [loginMode, setLoginMode] = useState<'user' | 'store'>('user');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<LoginErrorState | null>(null);
  const [loading, setLoading] = useState(false);

  const [stores, setStores] = useState<Array<{ id: number; code: string; name: string; city?: string }>>([]);
  const [storeSearch, setStoreSearch] = useState('');
  const [selectedStoreId, setSelectedStoreId] = useState<number | ''>('');
  const [storesLoading, setStoresLoading] = useState(false);

  useEffect(() => {
    if (loginMode !== 'store') return;
    let cancelled = false;
    setStoresLoading(true);
    apiRequest<{ stores?: Array<{ id: number; code: string; name: string; city?: string }>; data?: { stores?: Array<{ id: number; code: string; name: string; city?: string }> } }>(
      `/auth/stores${storeSearch.trim() ? `?search=${encodeURIComponent(storeSearch.trim())}` : ''}`
    )
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.stores)
          ? res.stores
          : Array.isArray(res.data?.stores)
          ? res.data.stores
          : [];
        setStores(list);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setStores([]);
        setError(mapLoginError(err?.message, err?.status, err?.requestId));
      })
      .finally(() => {
        if (!cancelled) setStoresLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loginMode, storeSearch]);

  if (isAuthenticated) {
    return <Navigate to={user?.roleName === 'Store POS' ? '/POS/Pos1' : '/Dashboard/Index'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    if (loginMode === 'store') {
      if (!selectedStoreId) {
        setError({ title: 'Store required', message: 'Please select an active store from the list.' });
        return;
      }
      if (!password) {
        setError({ title: 'Password required', message: 'Please enter the store POS password.' });
        return;
      }
      setLoading(true);
      clearSessionExpiredMessage();
      const res = await storeLogin(Number(selectedStoreId), password);
      setLoading(false);
      if (!res.ok) {
        setError(mapLoginError(res.error, res.status, res.requestId));
        return;
      }
      if (soundEnabled) playLoginChime();
      navigate('/POS/Pos1');
      return;
    }

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError({
        title: 'Username required',
        message: 'Please enter your username or email.',
      });
      return;
    }
    if (!password) {
      setError({
        title: 'Password required',
        message: 'Please enter your password.',
      });
      return;
    }

    setLoading(true);
    clearSessionExpiredMessage();
    const res = await login(trimmedUsername, password);
    setLoading(false);
    if (!res.ok) {
      setError(mapLoginError(res.error, res.status, res.requestId));
      return;
    }
    if (soundEnabled) playLoginChime();
    navigate('/Dashboard/Index');
  };

  return (
    <div className="relative flex min-h-screen bg-[#F7F8FA]">
      {/* Sound Control */}
      <button
        type="button"
        onClick={() => setSoundEnabled(!soundEnabled)}
        className="fixed right-4 top-4 z-20 flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#4B5563] shadow-sm backdrop-blur transition-colors hover:border-[#3BA38B] hover:text-[#057A70] cursor-pointer"
        title={soundEnabled ? 'Mute login & POS sound' : 'Enable login & POS sound'}
      >
        {soundEnabled ? (
          <RiVolumeUpLine className="h-4 w-4 text-[#3BA38B]" />
        ) : (
          <RiVolumeMuteLine className="h-4 w-4 text-[#6B7280]" />
        )}
        <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
      </button>

      {/* Left Panel: Login Form */}
      <div className="flex w-full flex-col justify-between bg-white px-6 py-8 sm:px-12 lg:w-[50%] lg:px-16 xl:px-20">
        <div className="h-4" aria-hidden="true" />

        {/* Centered Form Container */}
        <div className="mx-auto my-auto w-full max-w-[400px] py-6">
          {/* Centered Brand Logo & Heading */}
          <div className="mb-7 flex flex-col items-center text-center">
            <img
              src="/hopkid-wordmark.png"
              alt="Hopkid"
              className="h-12 w-auto object-contain"
            />
            <span className="mt-2.5 inline-flex items-center rounded-full bg-[#EBF7F4] px-3 py-1 text-[11px] font-bold tracking-wider text-[#057A70]">
              CRM · ERP · POS
            </span>
            <h1 className="mt-5 font-brand text-3xl font-bold tracking-tight text-[#1F2937]">
              Welcome back
            </h1>
            <p className="mt-1.5 text-sm text-[#6B7280]">
              Sign in to manage Hopkid retail operations, POS terminals, and inventory.
            </p>
          </div>

          <div className="mb-4 grid grid-cols-2 rounded-xl bg-[#EBF7F4] p-1">
            <button
              type="button"
              onClick={() => { setLoginMode('user'); setError(null); }}
              className={`rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                loginMode === 'user' ? 'bg-[#3BA38B] text-white shadow-sm' : 'text-[#057A70]'
              }`}
            >
              User Login
            </button>
            <button
              type="button"
              onClick={() => { setLoginMode('store'); setError(null); }}
              className={`rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                loginMode === 'store' ? 'bg-[#3BA38B] text-white shadow-sm' : 'text-[#057A70]'
              }`}
            >
              POS Store Login
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {sessionExpiredMessage && !error && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800"
              >
                <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold">Session expired</p>
                  <p className="mt-0.5 font-medium">Your session has expired. Please sign in again.</p>
                </div>
              </div>
            )}
            {error && (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
              >
                <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="font-bold">{error.title}</p>
                  <p className="mt-0.5 font-medium text-rose-700">{error.message}</p>
                </div>
              </div>
            )}

            {loginMode === 'user' ? (
              <div>
                <label
                  htmlFor="crm-username"
                  className="mb-1.5 block text-xs font-semibold text-[#374151]"
                >
                  Username or Email
                </label>
                <div className="relative">
                  <RiUserLine className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                  <input
                    id="crm-username"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Enter username or email"
                    autoComplete="username"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-4 text-sm font-medium text-[#111827] transition-all placeholder:text-[#9CA3AF] focus:border-[#3BA38B] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#3BA38B]/15"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label htmlFor="store-select" className="block text-xs font-semibold text-[#374151]">
                  Select Active Store
                </label>
                <input
                  type="text"
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  placeholder="Search store name or code..."
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2 text-xs font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#3BA38B] focus:bg-white focus:outline-none"
                />
                <div className="relative">
                  <RiStore2Line className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                  <select
                    id="store-select"
                    value={selectedStoreId}
                    onChange={(e) => {
                      setSelectedStoreId(e.target.value ? Number(e.target.value) : '');
                      if (error) setError(null);
                    }}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-4 text-sm font-medium text-[#111827] focus:border-[#3BA38B] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#3BA38B]/15"
                  >
                    <option value="">
                      {storesLoading ? 'Loading stores...' : stores.length === 0 ? 'No POS-enabled stores found' : 'Choose your store'}
                    </option>
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code}){s.city ? ` — ${s.city}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="crm-password"
                className="mb-1.5 block text-xs font-semibold text-[#374151]"
              >
                Password
              </label>
              <div className="relative">
                <RiLockLine className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  id="crm-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] py-3 pl-10 pr-11 text-sm font-medium text-[#111827] transition-all placeholder:text-[#9CA3AF] focus:border-[#3BA38B] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#3BA38B]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#6B7280] transition-colors hover:text-[#3BA38B] cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#3BA38B] py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#057A70] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              {loading && <RiRefreshLine className="h-4 w-4 animate-spin" />}
              <span>{loading ? 'Signing in...' : 'Sign In to Portal'}</span>
              {!loading && <RiArrowRightLine className="h-4 w-4" />}
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between text-xs text-[#6B7280]">
          <span className="flex items-center gap-1.5 font-medium">
            <RiShieldCheckLine className="h-4 w-4 text-[#3BA38B]" />
            Secured Hopkid Retail Access
          </span>
          <span>FY 2026-2027</span>
        </div>
      </div>

      {/* Right Panel: Brand Visual Showcase */}
      <div
        className="relative hidden w-[50%] flex-col justify-between overflow-hidden p-12 text-white lg:flex xl:p-16"
        style={{ background: 'linear-gradient(145deg, #3BA38B 0%, #057A70 60%, #045C54 100%)' }}
      >
        {/* Subtle decorative blobs */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-[#FABF14]/15 blur-3xl" />

        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-[#FABF14]" />
            Unified Retail Operations
          </span>
        </div>

        <div className="relative z-10 my-auto max-w-lg space-y-8">
          <div>
            <h2 className="font-brand text-4xl font-bold leading-tight">
              Run every Hopkid store from one command center.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-50/90">
              Seamlessly connect point-of-sale counters, warehouse stock, supplier purchases, and customer loyalty in real time.
            </p>
          </div>

          <div className="space-y-3.5">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#FABF14]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                    <p className="mt-0.5 text-xs text-emerald-50/85">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-5 text-xs text-emerald-50/80">
          <span>Hopkid Retail ERP + POS</span>
          <span>v2.0 · Multi-Branch Ready</span>
        </div>
      </div>
    </div>
  );
};
