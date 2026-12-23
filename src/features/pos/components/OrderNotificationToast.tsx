import React from 'react';
import { RiCloseLine, RiNotification3Line, RiVolumeMuteLine } from '@remixicon/react';
import type { IncomingOnlineOrder } from '@/features/pos/services/orderNotificationService';
import { formatCurrency } from '@/shared/lib/format';

interface OrderNotificationToastProps {
  orders: IncomingOnlineOrder[];
  audioBlocked: boolean;
  onDismiss: (id: number, orderNo: string) => void;
  onViewOrder: (order: IncomingOnlineOrder) => void;
  onEnableAudio: () => void;
}

export const OrderNotificationToast: React.FC<OrderNotificationToastProps> = ({
  orders,
  audioBlocked,
  onDismiss,
  onViewOrder,
  onEnableAudio,
}) => {
  if (orders.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 top-16 z-50 flex w-full max-w-xs flex-col gap-2.5 sm:max-w-sm">
      {orders.map((order) => (
        <div
          key={`${order.id}-${order.orderNo}`}
          className="pointer-events-auto overflow-hidden rounded-2xl border border-[#3C9F89]/40 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between bg-[#057A70] px-3.5 py-2 text-white">
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <RiNotification3Line className="h-4 w-4 animate-bounce" />
              <span>New Online Order Received!</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(order.id, order.orderNo)}
              className="rounded-md p-0.5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
              aria-label="Dismiss notification"
            >
              <RiCloseLine className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-1.5 p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono font-extrabold text-[#057A70]">{order.orderNo}</span>
              <span className="text-[10px] font-semibold text-[#6B7280]">{order.receivedAt}</span>
            </div>
            <div className="flex items-center justify-between text-[#242424]">
              <span className="font-semibold text-[#545454]">Amount:</span>
              <span className="font-extrabold tabular-nums">{formatCurrency(order.amount)}</span>
            </div>
            <div className="flex items-center justify-between text-[#242424]">
              <span className="font-semibold text-[#545454]">Store:</span>
              <span className="truncate pl-2 font-bold">{order.storeName}</span>
            </div>
            {audioBlocked && (
              <button
                type="button"
                onClick={onEnableAudio}
                className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer"
              >
                <RiVolumeMuteLine className="h-3 w-3" />
                Browser blocked audio — click to enable sound
              </button>
            )}
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => onDismiss(order.id, order.orderNo)}
                className="rounded-lg border border-[#EBEBEB] px-3 py-1.5 text-[11px] font-bold text-[#545454] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => {
                  onViewOrder(order);
                  onDismiss(order.id, order.orderNo);
                }}
                className="rounded-lg bg-[#3C9F89] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#057A70] cursor-pointer"
              >
                View Order
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
