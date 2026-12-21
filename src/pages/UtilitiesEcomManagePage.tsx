import React, { useEffect, useState } from 'react';
import { RiPrinterLine } from '../components/common/FaIcons';
import { apiRequest, formatCurrency } from '../services/api';
import { useToast } from '../context/ToastContext';

export const BarcodeUtilityPage: React.FC = () => {
  const [variants, setVariants] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [copies, setCopies] = useState(4);

  useEffect(() => {
    apiRequest<{ items: any[] }>('/inventory/variants/search')
      .then((res) => {
        setVariants(res.items || []);
        if (res.items?.[0]) setSelected(res.items[0]);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between no-print">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Barcode Utility</h1>
          <p className="text-xs font-semibold text-[#545454]">Generate and print retail garment barcode stickers</p>
        </div>
        <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white">
          <RiPrinterLine className="h-4 w-4" /> Print Labels
        </button>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-4 no-print">
        <select
          value={selected?.id || ''}
          onChange={(e) => setSelected(variants.find((v) => v.id === Number(e.target.value)))}
          className="rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
        >
          {variants.map((v) => <option key={v.id} value={v.id}>{v.product_name} ({v.item_code})</option>)}
        </select>
        <input type="number" min={1} max={24} value={copies} onChange={(e) => setCopies(Number(e.target.value))} className="w-24 rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-bold" />
      </div>

      {selected && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: copies }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-dashed border-[#EBEBEB] bg-white p-3 text-center">
              <p className="text-[11px] font-extrabold text-[#057A70]">HOPKID RETAIL</p>
              <p className="text-xs font-bold truncate">{selected.product_name}</p>
              <p className="my-1.5 font-mono text-sm font-extrabold tracking-widest border-y border-[#EBEBEB] py-1">
                *{selected.barcode}*
              </p>
              <p className="text-[11px] font-bold">MRP: {formatCurrency(selected.mrp)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const EcomOrdersPage: React.FC = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<any[]>([]);

  const load = async () => {
    const res = await apiRequest<{ items: any[] }>('/ecommerce/orders');
    setOrders(res.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const updateStatus = async (id: number, fulfillment_status: string) => {
    await apiRequest(`/ecommerce/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ fulfillment_status }),
    });
    showToast('Order fulfillment updated');
    load();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">HK E-Commerce Orders</h1>
        <p className="text-xs font-semibold text-[#545454]">Manage online store orders and dispatch status</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Order No</th>
              <th className="px-4 py-3 font-extrabold">Date</th>
              <th className="px-4 py-3 font-extrabold">Customer</th>
              <th className="px-4 py-3 font-extrabold">Total</th>
              <th className="px-4 py-3 font-extrabold">Payment</th>
              <th className="px-4 py-3 font-extrabold">Fulfillment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{o.order_no}</td>
                <td className="px-4 py-3">{o.order_date}</td>
                <td className="px-4 py-3 font-bold">{o.customer_name} ({o.customer_phone})</td>
                <td className="px-4 py-3 font-extrabold">{formatCurrency(o.total_amount)}</td>
                <td className="px-4 py-3">{o.payment_status}</td>
                <td className="px-4 py-3">
                  <select
                    value={o.fulfillment_status}
                    onChange={(e) => updateStatus(o.id, e.target.value)}
                    className="rounded-lg border border-[#EBEBEB] bg-[#F8F8F8] px-2 py-1 text-xs font-bold"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="PACKED">PACKED</option>
                    <option value="SHIPPED">SHIPPED</option>
                    <option value="DELIVERED">DELIVERED</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ManageVariantOpsPage: React.FC<{
  mode: 'barcode' | 'mrp' | 'commission';
  title: string;
  subtitle: string;
}> = ({ mode, title, subtitle }) => {
  const { showToast } = useToast();
  const [variants, setVariants] = useState<any[]>([]);
  const [edits, setEdits] = useState<Record<number, any>>({});

  const load = async () => {
    const res = await apiRequest<{ items: any[] }>('/inventory/variants/search');
    setVariants(res.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [mode]);

  const handleSave = async (v: any) => {
    const val = edits[v.id] || {};
    try {
      if (mode === 'barcode') {
        await apiRequest(`/inventory/variants/${v.id}/barcode`, {
          method: 'PATCH',
          body: JSON.stringify({ barcode: val.barcode ?? v.barcode, item_code: val.item_code ?? v.item_code }),
        });
      } else if (mode === 'mrp') {
        await apiRequest(`/inventory/variants/${v.id}/mrp`, {
          method: 'PATCH',
          body: JSON.stringify({ mrp: val.mrp ?? v.mrp, selling_price: val.selling_price ?? v.selling_price }),
        });
      } else {
        await apiRequest(`/inventory/products/${v.product_id}/commission`, {
          method: 'PATCH',
          body: JSON.stringify({ commission_percent: val.commission_percent ?? v.commission_percent }),
        });
      }
      showToast('Updated successfully');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Update failed', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">{title}</h1>
        <p className="text-xs font-semibold text-[#545454]">{subtitle}</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Product</th>
                <th className="px-4 py-3 font-extrabold">Item Code</th>
                <th className="px-4 py-3 font-extrabold">
                  {mode === 'barcode' ? 'Barcode' : mode === 'mrp' ? 'MRP & Selling Price' : 'Commission %'}
                </th>
                <th className="px-4 py-3 text-right font-extrabold">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {variants.map((v) => (
                <tr key={v.id}>
                  <td className="px-4 py-3 font-extrabold">{v.product_name}</td>
                  <td className="px-4 py-3 font-bold text-[#057A70]">{v.item_code}</td>
                  <td className="px-4 py-3">
                    {mode === 'barcode' && (
                      <input
                        defaultValue={v.barcode}
                        onChange={(e) => setEdits({ ...edits, [v.id]: { ...edits[v.id], barcode: e.target.value } })}
                        className="rounded-lg border border-[#EBEBEB] bg-[#F8F8F8] px-2.5 py-1 font-mono text-xs"
                      />
                    )}
                    {mode === 'mrp' && (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          defaultValue={v.mrp}
                          onChange={(e) => setEdits({ ...edits, [v.id]: { ...edits[v.id], mrp: Number(e.target.value) } })}
                          className="w-24 rounded-lg border border-[#EBEBEB] bg-[#F8F8F8] px-2 py-1 text-xs font-bold"
                        />
                        <input
                          type="number"
                          defaultValue={v.selling_price}
                          onChange={(e) => setEdits({ ...edits, [v.id]: { ...edits[v.id], selling_price: Number(e.target.value) } })}
                          className="w-24 rounded-lg border border-[#EBEBEB] bg-[#F8F8F8] px-2 py-1 text-xs font-bold"
                        />
                      </div>
                    )}
                    {mode === 'commission' && (
                      <input
                        type="number"
                        step="0.5"
                        defaultValue={v.commission_percent}
                        onChange={(e) => setEdits({ ...edits, [v.id]: { ...edits[v.id], commission_percent: Number(e.target.value) } })}
                        className="w-24 rounded-lg border border-[#EBEBEB] bg-[#F8F8F8] px-2 py-1 text-xs font-bold"
                      />
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => handleSave(v)} className="rounded-lg bg-[#3BA38B] px-3 py-1 text-[11px] font-extrabold text-white hover:bg-[#057A70]">
                      Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
