import React, { useEffect, useState } from 'react';
import { RiAddLine, RiDeleteBinLine, RiSaveLine } from '@/shared/components/FaIcons';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { settingsApi } from '@/features/settings/api';

export const SettingsConfigPage: React.FC<{
  settingKey: string;
  category: string;
  title: string;
  subtitle: string;
}> = ({ settingKey, category, title, subtitle }) => {
  const { showToast } = useToast();
  const [config, setConfig] = useState<Record<string, any>>({});

  useEffect(() => {
    setConfig({});
    settingsApi
      .get(settingKey)
      .then(setConfig)
      .catch((err: any) => showToast(err?.message || 'Failed to load settings', 'error'));
  }, [settingKey]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await settingsApi.save(settingKey, category, config);
      showToast(`${title} saved`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save settings', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">{title}</h1>
        <p className="text-xs font-semibold text-[#545454]">{subtitle}</p>
      </div>
      <form onSubmit={handleSave} className="max-w-2xl rounded-2xl border border-[#EBEBEB] bg-white p-6 space-y-4">
        {Object.keys(config).length === 0 && (
          <p className="text-xs font-semibold text-[#545454]">No configuration has been saved for this section yet.</p>
        )}
        {Object.entries(config).map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 border-b border-[#EBEBEB] pb-3">
            <label className="text-xs font-extrabold text-[#242424] uppercase">{k.replace(/([A-Z])/g, ' $1')}</label>
            {typeof v === 'boolean' ? (
              <input
                type="checkbox"
                checked={v}
                onChange={(e) => setConfig({ ...config, [k]: e.target.checked })}
                className="h-4 w-4 accent-[#3BA38B]"
              />
            ) : (
              <input
                type="text"
                value={Array.isArray(v) ? v.join(', ') : String(v ?? '')}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    [k]: Array.isArray(v) ? e.target.value.split(',').map((s) => s.trim()) : e.target.value,
                  })
                }
                className="w-72 rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-1.5 text-xs font-semibold"
              />
            )}
          </div>
        ))}
        <div className="flex justify-end">
          <button type="submit" disabled={Object.keys(config).length === 0} className="disabled:opacity-50 flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
            <RiSaveLine className="h-4 w-4" /> Save Configuration
          </button>
        </div>
      </form>
    </div>
  );
};
