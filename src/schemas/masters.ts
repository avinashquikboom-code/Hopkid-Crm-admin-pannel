import { z } from 'zod';
import { flag, id, num, text } from './base';

/** CrmMasterRecord, flattened: `data` keys are spread onto the row. */
export const masterRecordSchema = z.looseObject({
  id,
  code: text,
  name: z.string(),
  active: flag,
  /** Present on the `banks` collection. */
  current_balance: z.coerce.number().optional(),
});
export type MasterRecord = z.infer<typeof masterRecordSchema>;

/** Master collections served by `/masters/:collection`. */
export const MASTER_COLLECTIONS = {
  taxGroups: 'tax-groups',
  coupons: 'coupons',
  loyaltyRules: 'loyalty-rules',
  expenseTypes: 'expense-types',
  additionalCharges: 'additional-charges',
  banks: 'banks',
  brands: 'brands',
  departments: 'departments',
  colors: 'colors',
  sizeGroups: 'size-groups',
  sizes: 'sizes',
  categories: 'categories',
  subCategories: 'sub-categories',
  crmDiscounts: 'crm-discounts',
  voucherStyles: 'voucher-styles',
} as const;
export type MasterCollection = (typeof MASTER_COLLECTIONS)[keyof typeof MASTER_COLLECTIONS];

export const masterEndpoint = (collection: MasterCollection) => `/masters/${collection}`;

/** CrmVoucher */
export const voucherSchema = z
  .looseObject({
    id,
    code: z.string(),
    title: text,
    style_name: text,
    initial_value: num,
    balance_value: num,
    expiry_date: text,
    status: text,
    active: flag,
  })
  .transform((v) => ({
    ...v,
    title: v.title ?? v.style_name ?? '',
    status: v.status ?? (v.active ? 'ACTIVE' : 'EXPIRED'),
  }));
export type Voucher = z.infer<typeof voucherSchema>;
