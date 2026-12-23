import React, { useEffect, useRef, useState } from 'react';
import {
  RiArrowDownSLine,
  RiNotification3Line,
  RiNotificationOffLine,
  RiVolumeUpLine,
} from '@remixicon/react';

interface OrderSoundToggleProps {
  enabled: boolean;
  onToggle: () => void;
  volume: number;
  onVolumeChange: (volume: number) => void;
  onTestSound: () => void;
}

export const OrderSoundToggle: React.FC<OrderSoundToggleProps> = ({
  enabled,
  onToggle,
  volume,
  onVolumeChange,
  onTestSound,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  return (
    <div ref={rootRef} className="relative flex items-center">
      <div className="flex items-center overflow-hidden rounded-lg border border-[#EBEBEB] bg-white">
        <button
          type="button"
          onClick={onToggle}
          title={enabled ? 'Order Sound Enabled' : 'Order Sound Disabled'}
          aria-label={enabled ? 'Order Sound Enabled' : 'Order Sound Disabled'}
          className={`flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
            enabled
              ? 'text-[#057A70] hover:bg-[#EBF7F4]'
              : 'text-[#6B7280] hover:bg-[#F3F4F6]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${enabled ? 'bg-emerald-500' : 'bg-gray-400'}`}
          />
          {enabled ? (
            <RiNotification3Line className="h-3.5 w-3.5" />
          ) : (
            <RiNotificationOffLine className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          title="Order Sound Settings"
          aria-label="Order Sound Settings"
          className="border-l border-[#EBEBEB] px-1 py-1 text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
        >
          <RiArrowDownSLine className="h-3 w-3" />
        </button>
      </div>

      {menuOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-2xl border border-[#EBEBEB] bg-white p-3.5 shadow-xl text-xs">
          <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-2.5">
            <div>
              <p className="font-extrabold text-[#242424]">Order Sound Alert</p>
              <p className="text-[10px] font-semibold text-[#6B7280]">
                {enabled ? 'Bell plays on new orders' : 'Notifications muted'}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggle}
              className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold transition-colors cursor-pointer ${
                enabled
                  ? 'bg-[#EBF7F4] text-[#057A70]'
                  : 'bg-[#F3F4F6] text-[#545454]'
              }`}
            >
              {enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#545454]">
              <span className="flex items-center gap-1">
                <RiVolumeUpLine className="h-3.5 w-3.5 text-[#3C9F89]" />
                Volume
              </span>
              <span className="tabular-nums">{Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="w-full accent-[#3C9F89]"
            />
          </div>

          <button
            type="button"
            disabled={!enabled}
            title={enabled ? 'Play sample bell sound' : 'Enable order sound to test'}
            onClick={() => {
              if (!enabled) return;
              onTestSound();
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#3C9F89] px-3 py-2 text-[11px] font-bold text-white transition-colors hover:bg-[#057A70] cursor-pointer disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] disabled:cursor-not-allowed"
          >
            {enabled ? (
              <RiNotification3Line className="h-3.5 w-3.5" />
            ) : (
              <RiNotificationOffLine className="h-3.5 w-3.5" />
            )}
            Test Sound
          </button>
        </div>
      )}
    </div>
  );
};
