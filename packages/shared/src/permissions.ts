export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard:view',
  CUSTOMERS_VIEW: 'customers:view',
  CUSTOMERS_MANAGE: 'customers:manage',
  SUPPLIERS_VIEW: 'suppliers:view',
  SUPPLIERS_MANAGE: 'suppliers:manage',
  PRODUCTS_VIEW: 'products:view',
  PRODUCTS_MANAGE: 'products:manage',
  INVENTORY_ADJUST: 'inventory:adjust',
  PURCHASES_VIEW: 'purchases:view',
  PURCHASES_MANAGE: 'purchases:manage',
  PURCHASES_RECEIVE: 'purchases:receive',
  PURCHASES_CANCEL: 'purchases:cancel',
  SALES_VIEW: 'sales:view',
  SALES_MANAGE: 'sales:manage',
  SALES_FINALIZE: 'sales:finalize',
  SALES_CANCEL: 'sales:cancel',
  SALES_CREDIT_NOTE: 'sales:credit_note',
  PAYMENTS_VIEW: 'payments:view',
  PAYMENTS_MANAGE: 'payments:manage',
  PAYMENTS_REVERSE: 'payments:reverse',
  EXPENSES_VIEW: 'expenses:view',
  EXPENSES_MANAGE: 'expenses:manage',
  EXPENSES_POST: 'expenses:post',
  REPORTS_VIEW: 'reports:view',
  REPORTS_EXPORT: 'reports:export',
  SETTINGS_MANAGE: 'settings:manage',
  USERS_MANAGE: 'users:manage',
  AUDIT_VIEW: 'audit:view',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface PermissionDefinition {
  key: PermissionKey;
  module: string;
  description: string;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  { key: PERMISSIONS.DASHBOARD_VIEW, module: 'Dashboard', description: 'View dashboard KPIs and alerts' },
  { key: PERMISSIONS.CUSTOMERS_VIEW, module: 'Customers', description: 'View customers and ledgers' },
  { key: PERMISSIONS.CUSTOMERS_MANAGE, module: 'Customers', description: 'Create, edit, and archive customers' },
  { key: PERMISSIONS.SUPPLIERS_VIEW, module: 'Suppliers', description: 'View suppliers and ledgers' },
  { key: PERMISSIONS.SUPPLIERS_MANAGE, module: 'Suppliers', description: 'Create, edit, and archive suppliers' },
  { key: PERMISSIONS.PRODUCTS_VIEW, module: 'Products & Inventory', description: 'View products, stock levels, and movement history' },
  { key: PERMISSIONS.PRODUCTS_MANAGE, module: 'Products & Inventory', description: 'Create, edit, and archive products' },
  { key: PERMISSIONS.INVENTORY_ADJUST, module: 'Products & Inventory', description: 'Post manual stock adjustments and corrections' },
  { key: PERMISSIONS.PURCHASES_VIEW, module: 'Purchases', description: 'View purchase orders and goods receipts' },
  { key: PERMISSIONS.PURCHASES_MANAGE, module: 'Purchases', description: 'Create and edit draft/ordered purchase orders' },
  { key: PERMISSIONS.PURCHASES_RECEIVE, module: 'Purchases', description: 'Confirm goods receipts and update stock' },
  { key: PERMISSIONS.PURCHASES_CANCEL, module: 'Purchases', description: 'Cancel eligible purchase orders' },
  { key: PERMISSIONS.SALES_VIEW, module: 'Sales & Invoicing', description: 'View sales invoices, PDFs, and credit notes' },
  { key: PERMISSIONS.SALES_MANAGE, module: 'Sales & Invoicing', description: 'Create and edit draft sales invoices' },
  { key: PERMISSIONS.SALES_FINALIZE, module: 'Sales & Invoicing', description: 'Finalize invoices and deduct stock' },
  { key: PERMISSIONS.SALES_CANCEL, module: 'Sales & Invoicing', description: 'Cancel finalized invoices' },
  { key: PERMISSIONS.SALES_CREDIT_NOTE, module: 'Sales & Invoicing', description: 'Issue credit notes and returns' },
  { key: PERMISSIONS.PAYMENTS_VIEW, module: 'Payments', description: 'View customer receipts and supplier payments' },
  { key: PERMISSIONS.PAYMENTS_MANAGE, module: 'Payments', description: 'Record and allocate receipts/payments' },
  { key: PERMISSIONS.PAYMENTS_REVERSE, module: 'Payments', description: 'Reverse posted receipts and payments' },
  { key: PERMISSIONS.EXPENSES_VIEW, module: 'Expenses', description: 'View expenses' },
  { key: PERMISSIONS.EXPENSES_MANAGE, module: 'Expenses', description: 'Create and edit draft expenses' },
  { key: PERMISSIONS.EXPENSES_POST, module: 'Expenses', description: 'Post and cancel expense entries' },
  { key: PERMISSIONS.REPORTS_VIEW, module: 'Reports', description: 'View operational reports' },
  { key: PERMISSIONS.REPORTS_EXPORT, module: 'Reports', description: 'Export reports to CSV' },
  { key: PERMISSIONS.SETTINGS_MANAGE, module: 'Administration', description: 'Configure business profile, tax rates, and sequences' },
  { key: PERMISSIONS.USERS_MANAGE, module: 'Administration', description: 'Manage users, roles, and permissions' },
  { key: PERMISSIONS.AUDIT_VIEW, module: 'Administration', description: 'View audit trail and activity logs' },
];

export const DEFAULT_STAFF_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.CUSTOMERS_VIEW,
  PERMISSIONS.CUSTOMERS_MANAGE,
  PERMISSIONS.SUPPLIERS_VIEW,
  PERMISSIONS.PRODUCTS_VIEW,
  PERMISSIONS.PURCHASES_VIEW,
  PERMISSIONS.PURCHASES_MANAGE,
  PERMISSIONS.PURCHASES_RECEIVE,
  PERMISSIONS.SALES_VIEW,
  PERMISSIONS.SALES_MANAGE,
  PERMISSIONS.SALES_FINALIZE,
  PERMISSIONS.PAYMENTS_VIEW,
  PERMISSIONS.PAYMENTS_MANAGE,
  PERMISSIONS.EXPENSES_VIEW,
  PERMISSIONS.EXPENSES_MANAGE,
  PERMISSIONS.REPORTS_VIEW,
];

export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';

/** These roles always keep every permission. */
/** What people see for a role. The person who sets up a business is its owner. */
export const roleLabel = (roleName: string): string => (roleName === SUPER_ADMIN_ROLE ? 'OWNER' : roleName);

export const isFullAccessRole = (roleName: string): boolean => roleName === 'ADMIN' || roleName === SUPER_ADMIN_ROLE;

/** People can only manage users at or below their own level, and only give out roles up to it. */
export function roleLevel(roleName: string): number {
  if (roleName === SUPER_ADMIN_ROLE) return 2;
  return roleName === 'ADMIN' ? 1 : 0;
}
