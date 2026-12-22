import { z } from 'zod';
import { flag, id, isoDate, num, text } from './base';

/** CrmProduct */
export const productSchema = z.looseObject({
  id,
  name: z.string(),
  sku: z.string(),
  barcode: text,
  brand_id: z.number().nullish(),
  brand_name: text,
  category_id: z.number().nullish(),
  category_name: text,
  mrp: num,
  purchase_price: num,
  selling_price: num,
  commission_percent: num,
  total_stock: num,
  variant_count: num,
  active: flag,
});
export type Product = z.infer<typeof productSchema>;

/** CrmVariant */
export const variantSchema = z.looseObject({
  id,
  product_id: id,
  product_name: z.string(),
  item_code: z.string(),
  barcode: z.string(),
  color_name: text,
  size_name: text,
  branch_name: text,
  mrp: num,
  purchase_price: num,
  selling_price: num,
  stock_qty: num,
  tax_rate: num,
  commission_percent: num,
  active: flag,
});
export type Variant = z.infer<typeof variantSchema>;

export const productDetailSchema = z.looseObject({
  item: productSchema,
  variants: z.array(variantSchema).nullish().transform((v) => v ?? []),
});
export type ProductDetail = z.infer<typeof productDetailSchema>;

/** A select left on its empty option means "none", not id 0. */
const optionalId = z.preprocess((v) => (v === '' || v === undefined || v === 0 ? null : v), z.coerce.number().int().nullable());

/** Fields the product form edits. */
export const productInputSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required'),
  sku: z.string().trim().min(1, 'SKU is required'),
  barcode: z.string().trim().min(1, 'Barcode is required'),
  brand_id: optionalId,
  brand_name: text,
  department_id: optionalId,
  category_id: optionalId,
  category_name: text,
  tax_group_id: optionalId,
  hsn_code: text,
  mrp: z.coerce.number().min(0, 'MRP cannot be negative'),
  purchase_price: z.coerce.number().min(0, 'Purchase price cannot be negative'),
  selling_price: z.coerce.number().min(0, 'Selling price cannot be negative'),
  stock_qty: z.coerce.number().int().min(0, 'Stock cannot be negative').optional(),
  commission_percent: z.coerce.number().min(0).max(100).optional(),
  description: text,
  active: flag.optional(),
});
export type ProductInput = z.input<typeof productInputSchema>;

/** Stored as a CrmMasterRecord whose details may still be nested in `data`. */
export const stockVerificationSchema = z
  .looseObject({ id, code: text, data: z.record(z.string(), z.unknown()).nullish() })
  .transform(({ data, ...row }) => ({ ...row, ...(data ?? {}) }) as Record<string, any> & { id: number });

/** CrmBarcodeScan rows that matched nothing, or a manually logged request. */
export const notFoundEntrySchema = z
  .looseObject({
    id,
    barcode: text,
    product_name: text,
    qty_requested: z.number().nullish(),
    reported_by: text,
    scanned_by: text,
    status: text,
  })
  .transform((r) => ({
    ...r,
    qty_requested: r.qty_requested ?? 1,
    reported_by: r.reported_by ?? r.scanned_by ?? '',
    status: r.status ?? 'OPEN',
  }));

/** CrmStockTransfer */
export const stockTransferSchema = z
  .looseObject({
    id,
    transfer_no: z.string(),
    transfer_date: text,
    from_branch_name: text,
    to_branch_name: text,
    source_branch_name: text,
    dest_branch_name: text,
    total_qty: num,
    status: z.string(),
  })
  .transform((t) => ({
    ...t,
    source_branch_name: t.source_branch_name ?? t.from_branch_name ?? '',
    dest_branch_name: t.dest_branch_name ?? t.to_branch_name ?? '',
  }));
export type StockTransfer = z.infer<typeof stockTransferSchema>;

/** CrmStockRequest */
export const stockRequestSchema = z
  .looseObject({
    id,
    request_no: z.string(),
    request_date: text,
    createdAt: text,
    branch_name: text,
    source_branch_name: text,
    dest_branch_name: text,
    requested_qty: num,
    total_qty: z.number().nullish(),
    status: z.string(),
  })
  .transform((r) => ({
    ...r,
    request_date: r.request_date ?? isoDate(r.createdAt),
    source_branch_name: r.source_branch_name ?? '—',
    dest_branch_name: r.dest_branch_name ?? r.branch_name ?? '',
    total_qty: r.total_qty ?? r.requested_qty,
  }));
export type StockRequest = z.infer<typeof stockRequestSchema>;

/** CrmStockMovement */
export const stockMovementSchema = z
  .looseObject({
    id,
    type: text,
    movement_type: text,
    reference: text,
    ref_no: text,
    product_name: text,
    item_code: text,
    qty_change: num,
    balance_after: z.number().nullish(),
  })
  .transform((m) => ({
    ...m,
    movement_type: m.movement_type ?? m.type ?? '',
    ref_no: m.ref_no ?? m.reference ?? '',
  }));
export type StockMovement = z.infer<typeof stockMovementSchema>;
