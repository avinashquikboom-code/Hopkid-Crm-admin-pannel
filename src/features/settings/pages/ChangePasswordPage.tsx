import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiCheckLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiEyeOffLine,
  RiLockLine,
  RiShieldCheckLine,
} from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { authApi } from '@/features/auth/api';

function scorePassword(password: string) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (password.length >= 12) score += 1;
  return score;
}

export const ChangePasswordPage: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const checks = useMemo(
    () => [
      { label: 'At least 8 characters long', ok: newPassword.length >= 8 },
      { label: 'Contains an uppercase letter (A–Z)', ok: /[A-Z]/.test(newPassword) },
      { label: 'Contains a lowercase letter (a–z)', ok: /[a-z]/.test(newPassword) },
      { label: 'Contains a number (0–9)', ok: /[0-9]/.test(newPassword) },
      { label: 'Contains a special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(newPassword) },
      { label: 'Different from current password', ok: Boolean(newPassword) && newPassword !== currentPassword },
      { label: 'Matches confirm password', ok: Boolean(confirmPassword) && newPassword === confirmPassword },
    ],
    [currentPassword, newPassword, confirmPassword]
  );

  const strength = useMemo(() => {
    if (!newPassword) return { label: '', pct: 0, cls: 'bg-[#E5E7EB]' };
    const s = scorePassword(newPassword);
    if (s <= 2) return { label: 'Weak', pct: 25, cls: 'bg-rose-500' };
    if (s === 3) return { label: 'Fair', pct: 50, cls: 'bg-amber-500' };
    if (s === 4) return { label: 'Good', pct: 75, cls: 'bg-blue-500' };
    return { label: 'Strong', pct: 100, cls: 'bg-[#3C9F89]' };
  }, [newPassword]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    const nextFieldErrors: Record<string, string> = {};

    if (!currentPassword.trim()) {
      nextFieldErrors.currentPassword = 'Current password is required.';
    }
    if (!newPassword.trim()) {
      nextFieldErrors.newPassword = 'New password is required.';
    } else if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      nextFieldErrors.newPassword =
        'New password must be 8+ characters with uppercase, lowercase, a number, and a special character.';
    } else if (newPassword === currentPassword) {
      nextFieldErrors.newPassword = 'New password must be different from your current password.';
    }
    if (!confirmPassword.trim()) {
      nextFieldErrors.confirmPassword = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      nextFieldErrors.confirmPassword = 'Confirm password does not match the new password.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const res = await authApi.changePassword({ currentPassword, newPassword });
      showToast(res?.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (res?.requireRelogin !== false) {
        logout();
        navigate('/user/userlogin', { replace: true });
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to update password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">Change Password</h1>
        <p className="mt-0.5 text-xs font-semibold text-[#545454]">
          Account Settings → Security · Update the password for <strong>{user?.email || user?.username}</strong>
        </p>
      </div>

      <div className="overflow-hidden rounded-3xl border border-[#EBEBEB] bg-white shadow-2xs">
        <div className="flex items-center gap-3 border-b border-[#EBEBEB] bg-gradient-to-r from-[#EBF7F4] to-white px-6 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#3C9F89] text-white shadow-sm">
            <RiShieldCheckLine className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-[#242424]">Security &amp; Credentials</h2>
            <p className="text-[11px] font-medium text-[#545454]">
              Changing your password signs out all active sessions for security.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6 text-xs">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-bold text-rose-700">
              <RiErrorWarningLine className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Password */}
          <div>
            <label className="mb-1.5 block font-extrabold text-[#242424]">
              Current Password <span className="text-[#DB1215]">*</span>
            </label>
            <div className="relative">
              <RiLockLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (fieldErrors.currentPassword) setFieldErrors((p) => ({ ...p, currentPassword: '' }));
                }}
                placeholder="Enter your current password"
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-2.5 pl-9 pr-10 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
                tabIndex={-1}
              >
                {showCurrent ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.currentPassword && (
              <p className="mt-1 text-[11px] font-bold text-rose-600">{fieldErrors.currentPassword}</p>
            )}
          </div>

          {/* New Password */}
          <div>
            <label className="mb-1.5 block font-extrabold text-[#242424]">
              New Password <span className="text-[#DB1215]">*</span>
            </label>
            <div className="relative">
              <RiLockLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword) setFieldErrors((p) => ({ ...p, newPassword: '' }));
                }}
                placeholder="Enter a strong new password"
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-2.5 pl-9 pr-10 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
                tabIndex={-1}
              >
                {showNew ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.newPassword && (
              <p className="mt-1 text-[11px] font-bold text-rose-600">{fieldErrors.newPassword}</p>
            )}

            {/* Strength Meter */}
            {newPassword && (
              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[#6B7280]">Password Strength</span>
                  <span className="text-[#242424]">{strength.label}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                  <div
                    className={`h-full transition-all duration-300 ${strength.cls}`}
                    style={{ width: `${strength.pct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Confirm New Password */}
          <div>
            <label className="mb-1.5 block font-extrabold text-[#242424]">
              Confirm New Password <span className="text-[#DB1215]">*</span>
            </label>
            <div className="relative">
              <RiLockLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                }}
                placeholder="Re-enter your new password"
                className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-2.5 pl-9 pr-10 text-xs font-semibold outline-none focus:border-[#3C9F89] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
                tabIndex={-1}
              >
                {showConfirm ? <RiEyeOffLine className="h-4 w-4" /> : <RiEyeLine className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-[11px] font-bold text-rose-600">{fieldErrors.confirmPassword}</p>
            )}
          </div>

          {/* Requirements Checklist */}
          <div className="rounded-2xl border border-[#EBEBEB] bg-[#F9FAFB] p-4 space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#545454]">
              Password Requirements
            </p>
            <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {checks.map((c) => (
                <li
                  key={c.label}
                  className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                    c.ok ? 'text-[#057A70]' : 'text-[#6B7280]'
                  }`}
                >
                  {c.ok ? (
                    <RiCheckLine className="h-3.5 w-3.5 shrink-0 text-[#3C9F89]" />
                  ) : (
                    <RiCloseLine className="h-3.5 w-3.5 shrink-0 text-[#D1D5DB]" />
                  )}
                  <span>{c.label}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => navigate(-1)}
              className="rounded-xl border border-[#EBEBEB] px-4 py-2 font-bold text-[#545454] hover:bg-[#F8F8F8] disabled:opacity-40 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#3C9F89] px-5 py-2 font-extrabold text-white shadow-sm hover:bg-[#318572] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Updating...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
