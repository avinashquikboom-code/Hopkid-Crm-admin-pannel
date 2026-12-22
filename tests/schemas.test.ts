import { describe, expect, it } from 'vitest';
import {
  invoiceLineSchema,
  listOf,
  notFoundEntrySchema,
  paymentSchema,
  productInputSchema,
  roleSchema,
  stockTransferSchema,
  variantSchema,
  voucherSchema,
} from '@/schemas';

const variant = {
  id: 1,
  product_id: 2,
  product_name: 'Romper',
  item_code: 'HK-1-STD',
  barcode: '890',
  mrp: '999.50',
  selling_price: 899,
  stock_qty: null,
};

describe('response schemas', () => {
  it('reads decimals sent as strings and nulls as 0', () => {
    const v = variantSchema.parse(variant);
    expect(v.mrp).toBe(999.5);
    expect(v.stock_qty).toBe(0);
  });

  it('keeps columns it does not know', () => {
    expect(variantSchema.parse({ ...variant, season: 'SS27' })).toMatchObject({ season: 'SS27' });
  });

  it('treats a missing item list as empty', () => {
    expect(listOf(variantSchema).parse({}).items).toEqual([]);
  });

  it('maps table column names to the names the screens use', () => {
    expect(
      stockTransferSchema.parse({ id: 1, transfer_no: 'T1', from_branch_name: 'A', to_branch_name: 'B', status: 'COMPLETED' })
    ).toMatchObject({ source_branch_name: 'A', dest_branch_name: 'B' });
    expect(paymentSchema.parse({ id: 1, payment_no: 'P1', payment_date: '2026-12-01', amount: 5 })).toMatchObject({
      txn_no: 'P1',
      txn_date: '2026-12-01',
    });
    expect(voucherSchema.parse({ id: 1, code: 'V', style_name: 'Birthday', active: 0 })).toMatchObject({
      title: 'Birthday',
      status: 'EXPIRED',
    });
    expect(notFoundEntrySchema.parse({ id: 1, barcode: '1', scanned_by: 'admin' })).toMatchObject({
      reported_by: 'admin',
      status: 'OPEN',
    });
  });

  it('derives a line total from quantity, rate and discounts', () => {
    expect(invoiceLineSchema.parse({ qty: 2, unit_cost: 100, discount_percent: 10 }).net_amount).toBeCloseTo(180);
  });

  it('reads role permissions as an object keyed by module', () => {
    const role = roleSchema.parse({ id: 1, name: 'Cashier', permissions: { pos: { canView: true } } });
    expect(role.permissions.pos).toEqual({ canView: true, canCreate: false, canEdit: false, canDelete: false });
  });
});

describe('product form', () => {
  it('sends no id for a select left empty', () => {
    const input = { name: 'A', sku: 'A', barcode: '1', mrp: 1, purchase_price: 1, selling_price: 1, tax_group_id: '', brand_id: '4' };
    expect(productInputSchema.parse(input)).toMatchObject({ tax_group_id: null, category_id: null, brand_id: 4 });
  });

  it('rejects a product without a name', () => {
    const result = productInputSchema.safeParse({ name: ' ', sku: 'A', barcode: '1', mrp: 1, purchase_price: 1, selling_price: 1 });
    expect(result.error?.issues[0].message).toBe('Product name is required');
  });
});
