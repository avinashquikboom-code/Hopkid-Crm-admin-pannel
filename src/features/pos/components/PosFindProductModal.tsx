import React, { useState } from 'react';
import { RiBarcodeLine, RiCloseLine, RiSearchEyeLine, RiSearchLine } from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { formatCurrency } from '@/shared/lib/format';

interface PosFindProductModalProps {
  open: boolean;
  onClose: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const PosFindProductModal: React.FC<PosFindProductModalProps> = ({ open, onClose, onToast }) => {
  const [tab, setTab] = useState<'PRODUCT' | 'BARCODE'>('PRODUCT');
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [barcode, setBarcode] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'TABLE' | 'TIMELINE'>('TABLE');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleSearchProducts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ items?: any[] }>(`/inventory/products?search=${encodeURIComponent(query.trim())}&limit=50`);
      setProducts(res.items || []);
      setSelected(res.items?.[0] || null);
    } catch (err: any) {
      onToast(err?.message || 'Product search failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleBarcodeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcode.trim()) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ items?: any[]; history?: any[] }>(`/inventory/barcode-history?barcode=${encodeURIComponent(barcode.trim())}`);
      setHistory(res.items || res.history || []);
    } catch (err: any) {
      onToast(err?.message || 'Barcode history lookup failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[1px]" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[88dvh] sm:max-w-6xl sm:rounded-2xl sm:border sm:border-[#E5E7EB]">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3C9F89] text-white">
              <RiSearchEyeLine className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#242424]">Find Product</h2>
              <p className="text-[11px] font-semibold text-[#64748B]">Branch stock lookup &amp; barcode history</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer">
            <RiCloseLine className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2">
          <button type="button" onClick={() => setTab('PRODUCT')} className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${tab === 'PRODUCT' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}>
            Find Product
          </button>
          <button type="button" onClick={() => setTab('BARCODE')} className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${tab === 'BARCODE' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}>
            Barcode History
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 text-xs space-y-4">
          {tab === 'PRODUCT' ? (
            <>
              <form onSubmit={handleSearchProducts} className="flex gap-2">
                <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by product name, brand, design no, or item code..." className="h-9 flex-1 rounded-xl border border-[#E5E7EB] px-3 font-semibold outline-none focus:border-[#3C9F89]" />
                <button type="submit" disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer">
                  <RiSearchLine className="h-4 w-4" />
                  {loading ? 'Searching...' : 'Search'}
                </button>
              </form>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-8 overflow-x-auto rounded-xl border border-[#E5E7EB]">
                  <table className="w-full min-w-[620px] text-left">
                    <thead className="bg-[#EAF6F2] text-[11px] font-bold uppercase text-[#057A70]">
                      <tr>
                        <th className="px-3 py-2">Design No</th>
                        <th className="px-3 py-2">Item Code</th>
                        <th className="px-3 py-2">Brand</th>
                        <th className="px-3 py-2">Product</th>
                        <th className="px-3 py-2">Size</th>
                        <th className="px-3 py-2">Color</th>
                        <th className="px-3 py-2 text-right">Price</th>
                        <th className="px-3 py-2 text-right">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] bg-white">
                      {products.length === 0 ? (
                        <tr><td colSpan={8} className="px-3 py-8 text-center text-[#64748B]">Search for a product to inspect variants &amp; stock.</td></tr>
                      ) : (
                        products.map((p: any, i: number) => (
                          <tr key={p.variant_id || p.id || i} onClick={() => setSelected(p)} className={`cursor-pointer hover:bg-[#F0F8F5] ${selected === p ? 'bg-[#EAF6F2]/60' : ''}`}>
                            <td className="px-3 py-2 font-mono">{p.design_no || '—'}</td>
                            <td className="px-3 py-2 font-mono">{p.item_code || p.sku || '—'}</td>
                            <td className="px-3 py-2">{p.brand_name || '—'}</td>
                            <td className="px-3 py-2 font-bold">{p.name || p.product_name}</td>
                            <td className="px-3 py-2">{p.size_name || '—'}</td>
                            <td className="px-3 py-2">{p.color_name || '—'}</td>
                            <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(Number(p.selling_price ?? p.mrp ?? 0))}</td>
                            <td className="px-3 py-2 text-right font-extrabold text-[#057A70] tabular-nums">{p.stock_qty ?? p.on_hand ?? 0}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="lg:col-span-4 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                  <h3 className="mb-2 font-extrabold text-[#242424]">Branch Stock &amp; Barcode</h3>
                  {!selected ? (
                    <p className="text-[#64748B]">Select a product row to view details.</p>
                  ) : (
                    <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-white p-3">
                      <p className="font-extrabold text-[#242424]">{selected.name || selected.product_name}</p>
                      <div className="flex justify-between"><span className="text-[#64748B]">Barcode:</span><strong className="font-mono">{selected.barcode || '—'}</strong></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Branch:</span><strong>{selected.branch_name || 'Current Store'}</strong></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Available Stock:</span><strong className="text-[#057A70]">{selected.stock_qty ?? selected.on_hand ?? 0}</strong></div>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <form onSubmit={handleBarcodeSearch} className="flex flex-1 min-w-[240px] gap-2">
                  <div className="relative flex-1">
                    <RiBarcodeLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3C9F89]" />
                    <input type="text" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Scan or enter unique barcode..." className="h-9 w-full rounded-xl border border-[#E5E7EB] pl-9 pr-3 font-mono font-semibold outline-none focus:border-[#3C9F89]" />
                  </div>
                  <button type="submit" disabled={loading} className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#3C9F89] px-4 font-extrabold text-white cursor-pointer">
                    Search
                  </button>
                </form>
                <div className="flex overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-0.5 font-bold">
                  <button type="button" onClick={() => setViewMode('TABLE')} className={`rounded px-2.5 py-1 cursor-pointer ${viewMode === 'TABLE' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}>Table</button>
                  <button type="button" onClick={() => setViewMode('TIMELINE')} className={`rounded px-2.5 py-1 cursor-pointer ${viewMode === 'TIMELINE' ? 'bg-[#3C9F89] text-white' : 'text-[#545454]'}`}>Timeline</button>
                </div>
              </div>

              {viewMode === 'TABLE' ? (
                <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                  <table className="w-full min-w-[820px] text-left">
                    <thead className="bg-[#EAF6F2] text-[10px] font-bold uppercase text-[#057A70]">
                      <tr>
                        <th className="px-2.5 py-2">Status</th>
                        <th className="px-2.5 py-2">Type</th>
                        <th className="px-2.5 py-2">Barcode</th>
                        <th className="px-2.5 py-2">Product</th>
                        <th className="px-2.5 py-2">Date</th>
                        <th className="px-2.5 py-2">From Branch</th>
                        <th className="px-2.5 py-2">To Branch</th>
                        <th className="px-2.5 py-2">Created By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] bg-white">
                      {history.length === 0 ? (
                        <tr><td colSpan={8} className="px-3 py-8 text-center text-[#64748B]">Scan a barcode to view its history.</td></tr>
                      ) : (
                        history.map((h: any, i: number) => (
                          <tr key={h.id ?? i}>
                            <td className="px-2.5 py-2 font-bold">{h.status || '—'}</td>
                            <td className="px-2.5 py-2">{h.type || '—'}</td>
                            <td className="px-2.5 py-2 font-mono">{h.barcode || barcode}</td>
                            <td className="px-2.5 py-2 font-bold">{h.product_name || '—'}</td>
                            <td className="px-2.5 py-2">{String(h.date || h.createdAt || '').slice(0, 10)}</td>
                            <td className="px-2.5 py-2">{h.from_branch || '—'}</td>
                            <td className="px-2.5 py-2">{h.to_branch || '—'}</td>
                            <td className="px-2.5 py-2">{h.created_by || '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-3 border-l-2 border-[#3C9F89] pl-4">
                  {history.length === 0 ? (
                    <p className="text-[#64748B]">No timeline events found.</p>
                  ) : (
                    history.map((h: any, i: number) => (
                      <div key={h.id ?? i} className="rounded-xl border border-[#E5E7EB] bg-white p-3">
                        <div className="flex justify-between font-bold">
                          <span className="text-[#057A70]">{h.type || 'Event'} · {h.status || ''}</span>
                          <span className="text-[#64748B]">{String(h.date || h.createdAt || '').slice(0, 10)}</span>
                        </div>
                        <p className="mt-1 text-[#242424]">{h.product_name || ''} ({h.from_branch || '—'} → {h.to_branch || '—'})</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
