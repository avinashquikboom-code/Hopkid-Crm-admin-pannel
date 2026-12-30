import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiMapPinLine,
  RiMoneyRupeeCircleLine,
  RiRefreshLine,
  RiTruckLine,
  RiUserLine,
} from '@remixicon/react';
import { deliveryApi, type DeliveryDashboardStats } from '../api';
import { formatCurrency } from '@/shared/lib/format';

export const DeliveryDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<DeliveryDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setStats(await deliveryApi.dashboard());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const cards = [
    { label: 'Total Delivery Agents', value: stats?.totalAgents ?? 0, icon: RiUserLine, to: '/delivery/agents' },
    { label: 'Online / Offline', value: `${stats?.onlineAgents ?? 0} / ${stats?.offlineAgents ?? 0}`, icon: RiTruckLine, to: '/delivery/tracking' },
    { label: 'Awaiting Assignment', value: stats?.awaitingAssignment ?? 0, icon: RiErrorWarningLine, to: '/delivery/unassigned' },
    { label: 'Assigned Orders', value: stats?.totalAssigned ?? 0, icon: RiTruckLine, to: '/delivery/assignments' },
    { label: 'Ready for Pickup', value: stats?.readyForPickup ?? 0, icon: RiMapPinLine, to: '/delivery/assignments' },
    { label: 'Out for Delivery', value: stats?.outForDelivery ?? 0, icon: RiTruckLine, to: '/delivery/tracking' },
    { label: 'Delivered Orders', value: stats?.delivered ?? 0, icon: RiCheckboxCircleLine, to: '/delivery/history' },
    { label: 'Failed Deliveries', value: stats?.failed ?? 0, icon: RiErrorWarningLine, to: '/delivery/failed' },
    { label: 'Pending COD Settlement', value: formatCurrency(stats?.pendingCodSettlement ?? 0), icon: RiMoneyRupeeCircleLine, to: '/delivery/cod-settlement' },
    { label: 'Delivery Success Rate', value: `${stats?.successRate ?? 100}%`, icon: RiCheckboxCircleLine, to: '/delivery/reports' },
  ];

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Delivery Dashboard</h1>
          <p className="text-xs font-medium text-[#6B7280]">Centralized Hopkid delivery operations control centre</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 text-xs font-bold text-[#242424] hover:bg-[#F8FAFC] disabled:opacity-60"
        >
          <RiRefreshLine className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs transition hover:border-[#3C9F89]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">{c.label}</span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF6F2] text-[#057A70]">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#242424]">{loading ? '—' : c.value}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
