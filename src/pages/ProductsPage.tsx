import React, { useEffect, useState } from 'react';
import {
  RiAddLine,
  RiDeleteBinLine,
  RiEditLine,
  RiEyeLine,
  RiSearchLine,
} from '../components/common/FaIcons';
import { apiRequest, formatCurrency } from '../services/api';
import { useToast } from '../context/ToastContext';

export const ProductsPage: React.FC = () => {
  const { showToast } = useToast();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [brands, setBrands] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [taxGroups, setTaxGroups] = useState<any[]>([]);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [detailData, setDetailData] = useState<{ item: any; variants: any[] } | null>(null);
  const [form, setForm] = useState<any>({
    name: '',
    sku: '',
    barcode: '',
    brand_id: '',
    department_id: '',
    category_id: '',
    tax_group_id: '',
    hsn_code: '6109',
    mrp: 0,
    purchase_price: 0,
    selling_price: 0,
    stock_qty: 10,
    commission_percent: 2.5,
    description: '',
    active: 1,
  });

  const loadProducts = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ pageSize: '50' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<{ items: any[] }>(`/inventory/products?${qs.toString()}`);
      setProducts(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load products', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [search]);

  useEffect(() => {
    Promise.all([
      apiRequest('/masters/brands?pageSize=100'),
      apiRequest('/masters/departments?pageSize=100'),
      apiRequest('/masters/categories?pageSize=100'),
      apiRequest('/masters/tax-groups?pageSize=100'),
    ])
      .then(([b, d, c, t]: any[]) => {
        setBrands(b.items || []);
        setDepartments(d.items || []);
        setCategories(c.items || []);
        setTaxGroups(t.items || []);
      })
      .catch(() => {});
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: '',
      sku: `HK-${Date.now().toString().slice(-4)}`,
      barcode: `8901001${Date.now().toString().slice(-5)}`,
      brand_id: brands[0]?.id || '',
      department_id: departments[0]?.id || '',
      category_id: categories[0]?.id || '',
      tax_group_id: taxGroups[0]?.id || '',
      hsn_code: '6109',
      mrp: 999,
      purchase_price: 450,
      selling_price: 899,
      stock_qty: 20,
      commission_percent: 2.5,
      description: '',
      active: 1,
    });
    setShowModal(true);
  };

  const openEdit = (p: any) => {
    setEditingId(p.id);
    setForm({ ...p });
    setShowModal(true);
  };

  const openDetails = async (p: any) => {
    try {
      const res = await apiRequest<{ item: any; variants: any[] }>(`/inventory/products/${p.id}`);
      setDetailData(res);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load product details', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.sku || !form.barcode) {
      showToast('Name, SKU, and Barcode are required', 'error');
      return;
    }
    try {
      if (editingId) {
        await apiRequest(`/inventory/products/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
        showToast('Product updated');
      } else {
        await apiRequest('/inventory/products', { method: 'POST', body: JSON.stringify(form) });
        showToast('Product created with default variant');
      }
      setShowModal(false);
      loadProducts();
    } catch (err: any) {
      showToast(err?.message || 'Save failed', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this product?')) return;
    try {
      await apiRequest(`/inventory/products/${id}`, { method: 'DELETE' });
      showToast('Product deleted');
      loadProducts();
    } catch (err: any) {
      showToast(err?.message || 'Cannot delete product', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Products & Variants</h1>
          <p className="text-xs font-semibold text-[#545454]">
            Manage SKUs, barcodes, pricing, tax slabs, and variant stock
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]"
        >
          <RiAddLine className="h-4 w-4" />
          Add Product
        </button>
      </div>

      <div className="rounded-2xl border border-[#EBEBEB] bg-white p-3.5">
        <div className="relative max-w-sm">
          <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#545454]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product name, SKU or barcode..."
            className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] py-2 pl-9 pr-3 text-xs font-semibold focus:border-[#3BA38B] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold text-[#545454]">Product</th>
                <th className="px-4 py-3 font-extrabold text-[#545454]">SKU / Barcode</th>
                <th className="px-4 py-3 font-extrabold text-[#545454]">Brand / Category</th>
                <th className="px-4 py-3 font-extrabold text-[#545454]">MRP</th>
                <th className="px-4 py-3 font-extrabold text-[#545454]">Selling Price</th>
                <th className="px-4 py-3 font-extrabold text-[#545454]">Stock</th>
                <th className="px-4 py-3 text-right font-extrabold text-[#545454]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#545454]">Loading products...</td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#545454]">No products found.</td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8F8F8]">
                    <td className="px-4 py-3 font-extrabold text-[#242424]">{p.name}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#057A70]">{p.sku}</div>
                      <div className="text-[11px] text-[#545454]">{p.barcode}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{p.brand_name || '—'}</div>
                      <div className="text-[11px] text-[#545454]">{p.category_name || '—'}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(p.mrp)}</td>
                    <td className="px-4 py-3 font-extrabold text-[#242424]">{formatCurrency(p.selling_price)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70]">
                        {p.total_stock} ({p.variant_count} var)
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => openDetails(p)} className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#057A70]">
                          <RiEyeLine className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => openEdit(p)} className="rounded-lg p-1.5 text-[#545454] hover:bg-[#EBF7F4] hover:text-[#3BA38B]">
                          <RiEditLine className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => handleDelete(p.id)} className="rounded-lg p-1.5 text-[#545454] hover:bg-rose-50 hover:text-[#DB1215]">
                          <RiDeleteBinLine className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-[#242424]">
              {editingId ? 'Edit Product' : 'Add New Product'}
            </h2>
            <form onSubmit={handleSave} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold">Product Name *</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">SKU *</label>
                <input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Barcode *</label>
                <input
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Brand</label>
                <select
                  value={form.brand_id || ''}
                  onChange={(e) => setForm({ ...form, brand_id: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Select Brand</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Department</label>
                <select
                  value={form.department_id || ''}
                  onChange={(e) => setForm({ ...form, department_id: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Select Department</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Category</label>
                <select
                  value={form.category_id || ''}
                  onChange={(e) => setForm({ ...form, category_id: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Tax Group</label>
                <select
                  value={form.tax_group_id || ''}
                  onChange={(e) => setForm({ ...form, tax_group_id: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Select Tax</option>
                  {taxGroups.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">MRP (₹)</label>
                <input type="number" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Purchase Price (₹)</label>
                <input type="number" value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: Number(e.target.value) })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Selling Price (₹)</label>
                <input type="number" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: Number(e.target.value) })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
              </div>
              {!editingId && (
                <div>
                  <label className="mb-1 block text-xs font-bold">Initial Stock Qty</label>
                  <input type="number" value={form.stock_qty} onChange={(e) => setForm({ ...form, stock_qty: Number(e.target.value) })} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
                </div>
              )}
              <div className="sm:col-span-2 flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold text-[#545454]">Cancel</button>
                <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">Save Product</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#EBEBEB] bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-[#242424]">{detailData.item.name}</h2>
            <p className="text-xs text-[#545454]">SKU: {detailData.item.sku} · Barcode: {detailData.item.barcode}</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
                  <tr>
                    <th className="px-3 py-2 font-bold">Item Code</th>
                    <th className="px-3 py-2 font-bold">Barcode</th>
                    <th className="px-3 py-2 font-bold">Color / Size</th>
                    <th className="px-3 py-2 font-bold">MRP</th>
                    <th className="px-3 py-2 font-bold">Selling</th>
                    <th className="px-3 py-2 font-bold">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {detailData.variants.map((v) => (
                    <tr key={v.id}>
                      <td className="px-3 py-2 font-bold text-[#057A70]">{v.item_code}</td>
                      <td className="px-3 py-2 font-mono">{v.barcode}</td>
                      <td className="px-3 py-2">{v.color_name || '—'} / {v.size_name || '—'}</td>
                      <td className="px-3 py-2">{formatCurrency(v.mrp)}</td>
                      <td className="px-3 py-2 font-bold">{formatCurrency(v.selling_price)}</td>
                      <td className="px-3 py-2 font-extrabold">{v.stock_qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => setDetailData(null)} className="rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const StockVerificationPage: React.FC = () => {
  const { showToast } = useToast();
  const [list, setList] = useState<any[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<number>(0);
  const [physicalQty, setPhysicalQty] = useState<number>(0);
  const [notes, setNotes] = useState('');

  const load = async () => {
    const [svRes, varRes]: any[] = await Promise.all([
      apiRequest('/inventory/stock-verifications'),
      apiRequest('/inventory/variants/search'),
    ]);
    setList(svRes.items || []);
    setVariants(varRes.items || []);
    if (varRes.items?.[0]) {
      setSelectedVariantId(varRes.items[0].id);
      setPhysicalQty(varRes.items[0].stock_qty);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = variants.find((x) => x.id === selectedVariantId);
    if (!v) return;
    try {
      await apiRequest('/inventory/stock-verifications', {
        method: 'POST',
        body: JSON.stringify({
          notes,
          items: [{ variant_id: v.id, system_qty: v.stock_qty, physical_qty: physicalQty }],
        }),
      });
      showToast('Stock verification recorded and stock adjusted');
      setNotes('');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Verification failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">Stock Verification</h1>
        <p className="text-xs font-semibold text-[#545454]">Audit physical stock against system quantities</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EBEBEB] bg-white p-4 sm:grid-cols-4 items-end">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold">Select Product Variant</label>
          <select
            value={selectedVariantId}
            onChange={(e) => {
              const id = Number(e.target.value);
              setSelectedVariantId(id);
              const found = variants.find((x) => x.id === id);
              if (found) setPhysicalQty(found.stock_qty);
            }}
            className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.product_name} ({v.item_code}) · System: {v.stock_qty}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold">Physical Count</label>
          <input
            type="number"
            value={physicalQty}
            onChange={(e) => setPhysicalQty(Number(e.target.value))}
            className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold"
          />
        </div>
        <button type="submit" className="rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
          Verify & Adjust
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Verification No</th>
              <th className="px-4 py-3 font-extrabold">Date</th>
              <th className="px-4 py-3 font-extrabold">Branch</th>
              <th className="px-4 py-3 font-extrabold">Items</th>
              <th className="px-4 py-3 font-extrabold">Variance Qty</th>
              <th className="px-4 py-3 font-extrabold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {list.map((sv) => (
              <tr key={sv.id}>
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{sv.verification_no}</td>
                <td className="px-4 py-3">{sv.verification_date}</td>
                <td className="px-4 py-3">{sv.branch_name || '—'}</td>
                <td className="px-4 py-3">{sv.total_items}</td>
                <td className="px-4 py-3 font-bold">{sv.variance_qty}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-[#EBF7F4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#057A70]">{sv.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
