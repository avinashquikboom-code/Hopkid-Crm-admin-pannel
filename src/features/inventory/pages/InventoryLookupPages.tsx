import React from 'react';
import { CrudModulePage } from '@/shared/components/CrudModulePage';
import { MASTER_COLLECTIONS, masterEndpoint, notFoundEntrySchema } from '@/schemas';

export const BrandsPage: React.FC = () => (
  <CrudModulePage
    title="Brand"
    subtitle="Manage Hopkid in-house and partner apparel brands"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.brands)}
    permissionModule="inventory"
    columns={[
      { key: 'code', label: 'Code' },
      { key: 'name', label: 'Brand Name' },
      { key: 'description', label: 'Description' },
    ]}
    fields={[
      { key: 'name', label: 'Brand Name', required: true },
      { key: 'code', label: 'Brand Code' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ]}
  />
);

export const DepartmentsPage: React.FC = () => (
  <CrudModulePage
    title="Department"
    subtitle="Organize inventory by Boys, Girls, Infant & Accessories"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.departments)}
    permissionModule="inventory"
    columns={[
      { key: 'code', label: 'Code' },
      { key: 'name', label: 'Department Name' },
      { key: 'description', label: 'Description' },
    ]}
    fields={[
      { key: 'name', label: 'Department Name', required: true },
      { key: 'code', label: 'Code' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ]}
  />
);

export const ColorsPage: React.FC = () => (
  <CrudModulePage
    title="Color"
    subtitle="Manage product color swatches and codes"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.colors)}
    permissionModule="inventory"
    columns={[
      {
        key: 'hex_code',
        label: 'Swatch',
        render: (r) => (
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-5 w-5 rounded-md border border-[#EBEBEB]"
              style={{ backgroundColor: r.hex_code }}
            />
            <span className="font-mono text-[11px]">{r.hex_code}</span>
          </div>
        ),
      },
      { key: 'name', label: 'Color Name' },
      { key: 'code', label: 'Short Code' },
    ]}
    fields={[
      { key: 'name', label: 'Color Name', required: true },
      { key: 'hex_code', label: 'Color Hex', type: 'color', required: true, defaultValue: '#3BA38B' },
      { key: 'code', label: 'Short Code' },
    ]}
  />
);

export const SizeGroupsPage: React.FC = () => (
  <CrudModulePage
    title="Size Group"
    subtitle="Group sizes by Kids Age or Infant Months"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.sizeGroups)}
    permissionModule="inventory"
    columns={[
      { key: 'name', label: 'Size Group' },
      { key: 'description', label: 'Description' },
    ]}
    fields={[
      { key: 'name', label: 'Size Group Name', required: true },
      { key: 'description', label: 'Description', type: 'textarea' },
    ]}
  />
);

export const SizesPage: React.FC = () => (
  <CrudModulePage
    title="Size"
    subtitle="Manage garment sizes and sort order"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.sizes)}
    permissionModule="inventory"
    columns={[
      { key: 'name', label: 'Size' },
      { key: 'code', label: 'Code' },
      { key: 'sort_order', label: 'Sort Order' },
    ]}
    fields={[
      { key: 'name', label: 'Size Name', required: true },
      { key: 'code', label: 'Size Code' },
      { key: 'sort_order', label: 'Sort Order', type: 'number', defaultValue: 1 },
    ]}
  />
);

export const CategoriesPage: React.FC = () => (
  <CrudModulePage
    title="Category"
    subtitle="Manage apparel categories"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.categories)}
    permissionModule="inventory"
    columns={[
      { key: 'code', label: 'Code' },
      { key: 'name', label: 'Category Name' },
      { key: 'description', label: 'Description' },
    ]}
    fields={[
      { key: 'name', label: 'Category Name', required: true },
      { key: 'code', label: 'Code' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ]}
  />
);

export const SubCategoriesPage: React.FC = () => (
  <CrudModulePage
    title="Sub Category"
    subtitle="Manage subcategories and default commission percentages"
    endpoint={masterEndpoint(MASTER_COLLECTIONS.subCategories)}
    permissionModule="inventory"
    columns={[
      { key: 'code', label: 'Code' },
      { key: 'name', label: 'Sub Category Name' },
      { key: 'commission_percent', label: 'Commission %', render: (r) => `${r.commission_percent}%` },
    ]}
    fields={[
      { key: 'name', label: 'Sub Category Name', required: true },
      { key: 'code', label: 'Code' },
      { key: 'commission_percent', label: 'Commission %', type: 'number', defaultValue: 2.5 },
    ]}
  />
);

export const NotFoundRegisterPage: React.FC = () => (
  <CrudModulePage
    title="Not Found Register"
    subtitle="Log customer requests for out-of-stock or uncatalogued items"
    endpoint="/inventory/not-found-register"
    schema={notFoundEntrySchema}
    permissionModule="inventory"
    hasActiveFilter={false}
    columns={[
      { key: 'barcode', label: 'Barcode' },
      { key: 'product_name', label: 'Requested Product' },
      { key: 'qty_requested', label: 'Qty' },
      { key: 'reported_by', label: 'Reported By' },
      { key: 'status', label: 'Status' },
    ]}
    fields={[
      { key: 'product_name', label: 'Product Name', required: true },
      { key: 'barcode', label: 'Barcode (if scanned)' },
      { key: 'qty_requested', label: 'Qty Requested', type: 'number', defaultValue: 1 },
      { key: 'reported_by', label: 'Reported By' },
      { key: 'status', label: 'Status', type: 'select', options: [{ label: 'OPEN', value: 'OPEN' }, { label: 'ORDERED', value: 'ORDERED' }, { label: 'RESOLVED', value: 'RESOLVED' }], defaultValue: 'OPEN' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ]}
  />
);
