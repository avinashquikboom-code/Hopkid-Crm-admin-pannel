import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RiArrowLeftLine, RiErrorWarningLine, RiRefreshLine, RiSaveLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { useToast } from '@/shared/context/ToastContext';
import { PrimaryButton } from '@/shared/components/ui';

export const ExpenseTypeFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEdit || !id) return;
    let active = true;
    setLoading(true);
    apiRequest<{ item?: Record<string, any> }>(`/masters/expense-types/${id}`)
      .then((res) => {
        if (!active || !res?.item) return;
        setName(String(res.item.name || ''));
        setIsActive(Number(res.item.active ?? 1) === 1);
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Failed to load expense type.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isEdit, id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Expense Type Name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = { name: trimmed, active: isActive ? 1 : 0 };
      if (isEdit && id) {
        await apiRequest(`/masters/expense-types/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Expense type updated successfully');
      } else {
        await apiRequest('/masters/expense-types', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Expense type created successfully');
      }
      navigate('/masters/expense-types');
    } catch (err: any) {
      setError(err?.message || 'Failed to save expense type.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="min-w-0 space-y-4">
      {/* Page Title & Breadcrumb */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold tracking-tight text-[#30343B]">
          {isEdit ? 'Edit Expense Type' : 'Add Expense Type'}
        </h1>
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
          <Link to="/" className="hover:text-[#3C9F89]">
            Home
          </Link>
          <span>/</span>
          <Link to="/masters/expense-types" className="hover:text-[#3C9F89]">
            Masters
          </Link>
          <span>/</span>
          <span className="font-bold text-[#3C9F89]">{isEdit ? 'Edit Expense Type' : 'Add Expense Type'}</span>
        </nav>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-[#DC3545]">
          <RiErrorWarningLine className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* White Form Card */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <h2 className="text-sm font-bold text-[#30343B]">Expense Type Details</h2>
          <PrimaryButton variant="cancel" onClick={() => navigate('/masters/expense-types')}>
            <RiArrowLeftLine className="h-4 w-4" />
            Back to List
          </PrimaryButton>
        </div>

        {loading ? (
          <div className="px-5 py-10 text-center text-xs font-semibold text-[#6B7280]">
            Loading expense type...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 p-5 sm:max-w-lg">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#30343B]">
                  Expense Type Name <span className="text-[#DC3545]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter expense type name"
                  className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm font-normal text-[#30343B] placeholder:text-[#6B7280] outline-none transition focus:border-[#3C9F89] focus:ring-2 focus:ring-[#3C9F89]/15"
                />
              </div>

              <label className="inline-flex w-fit cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#30343B]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#3C9F89] focus:ring-[#3C9F89]"
                />
                <span>Is Active</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E7EB] bg-[#F8FCFA] px-5 py-3.5">
              <PrimaryButton variant="cancel" onClick={() => navigate('/masters/expense-types')}>
                Cancel
              </PrimaryButton>
              <PrimaryButton type="submit" disabled={saving}>
                {saving ? <RiRefreshLine className="h-4 w-4 animate-spin" /> : <RiSaveLine className="h-4 w-4" />}
                {saving ? 'Saving...' : isEdit ? 'Update' : 'Save'}
              </PrimaryButton>
            </div>
          </>
        )}
      </div>
    </form>
  );
};
