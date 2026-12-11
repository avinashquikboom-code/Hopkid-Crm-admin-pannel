import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  RiEyeLine,
  RiEyeOffLine,
  RiLockLine,
  RiShieldCheckLine,
  RiUserLine,
  RiVipCrownFill,
  RiVolumeMuteLine,
  RiVolumeUpLine,
} from '@remixicon/react';
import { useAuth } from '../context/AuthContext';

function playLoginChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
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

export const LoginPage: React.FC = () => {
  const { isAuthenticated, login, soundEnabled, setSoundEnabled } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('hopkid123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/Dashboard/Index" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      return;
    }
    setLoading(true);
    const res = await login(username.trim(), password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Invalid credentials');
      return;
    }
    if (soundEnabled) playLoginChime();
    navigate('/Dashboard/Index');
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#F7F7F7] p-4 sm:p-6">
      {/* Sound Control */}
      <button
        type="button"
        onClick={() => setSoundEnabled(!soundEnabled)}
        className="fixed right-4 top-4 flex items-center gap-1.5 rounded-xl border border-[#EBEBEB] bg-white px-3 py-2 text-xs font-bold text-[#545454] shadow-xs hover:bg-[#EBF7F4] hover:text-[#3BA38B] transition-colors"
        title={soundEnabled ? 'Mute login & POS sound' : 'Enable login & POS sound'}
      >
        {soundEnabled ? (
          <RiVolumeUpLine className="h-4 w-4 text-[#3BA38B]" />
        ) : (
          <RiVolumeMuteLine className="h-4 w-4 text-[#545454]" />
        )}
        <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
      </button>

      <div className="w-full max-w-[440px] overflow-hidden rounded-3xl border border-[#EBEBEB] bg-white shadow-xl">
        {/* Top Brand Banner */}
        <div
          className="px-7 py-7 text-white"
          style={{ background: 'linear-gradient(135deg, #3BA38B 0%, #057A70 100%)' }}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <RiVipCrownFill className="h-7 w-7 text-[#FABF14]" />
            </div>
            <div>
              <span className="text-2xl font-extrabold tracking-tight">
                Hop<span className="text-[#FABF14]">kid</span>
              </span>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-100">
                Retail ERP · CRM · POS
              </p>
            </div>
          </div>
          <h1 className="mt-5 text-2xl font-extrabold">Welcome Back</h1>
          <p className="mt-1 text-xs font-semibold text-emerald-50/90">
            Sign in to access your Hopkid Retail Portal, POS billing, and inventory.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-[#DB1215]">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#242424]">
              Username or Email
            </label>
            <div className="relative">
              <RiUserLine className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#545454]" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username or email"
                autoComplete="username"
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-2.5 pl-10 pr-3.5 text-sm font-semibold text-[#242424] focus:border-[#3BA38B] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#242424]">
              Password
            </label>
            <div className="relative">
              <RiLockLine className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#545454]" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-2.5 pl-10 pr-10 text-sm font-semibold text-[#242424] focus:border-[#3BA38B] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#545454] hover:text-[#3BA38B]"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#3BA38B] py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#057A70] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>

          <div className="flex items-center justify-center gap-1.5 pt-2 text-[11px] font-bold text-[#545454]">
            <RiShieldCheckLine className="h-4 w-4 text-[#3BA38B]" />
            <span>Secured Hopkid Retail Access</span>
          </div>

          <div className="rounded-xl bg-[#EBF7F4] px-3 py-2 text-[11px] text-[#057A70] font-semibold text-center">
            Demo: <span className="font-extrabold">admin</span> / <span className="font-extrabold">hopkid123</span> (or <span className="font-extrabold">manager</span> / <span className="font-extrabold">cashier</span>)
          </div>
        </form>
      </div>
    </div>
  );
};
