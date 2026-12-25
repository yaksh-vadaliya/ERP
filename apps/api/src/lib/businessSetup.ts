import { randomUUID } from 'node:crypto';
import { DocumentType, type Prisma } from '@prisma/client';
import { DEFAULT_STAFF_PERMISSIONS, SUPER_ADMIN_ROLE } from '@erp/shared';

/** Everything a business starts with. Each one gets its own copy, so changes stay its own. */
const ROLES = [
  { name: SUPER_ADMIN_ROLE, description: 'The owner. Full access, and the only role that can manage owners' },
  { name: 'ADMIN', description: 'Full access, except that only an owner can manage owners' },
  { name: 'STAFF', description: 'Operational staff access based on assigned permissions' },
];
const PREFIXES: Record<DocumentType, string> = {
  INVOICE: 'INV-',
  PURCHASE_ORDER: 'PO-',
  GOODS_RECEIPT: 'GRN-',
  CREDIT_NOTE: 'CN-',
  RECEIPT: 'RCP-',
  PAYMENT: 'PAY-',
  EXPENSE: 'EXP-',
  CUSTOMER: 'CUS-',
  SUPPLIER: 'SUP-',
};
const TAX_RATES = [
  { name: 'GST 0% (Exempt)', ratePercent: 0 },
  { name: 'GST 5%', ratePercent: 5 },
  { name: 'GST 12%', ratePercent: 12 },
  { name: 'GST 18%', ratePercent: 18 },
  { name: 'GST 28%', ratePercent: 28 },
];
const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];
const CATEGORIES = ['General', 'Hardware', 'Consumables', 'Electronics', 'Services'];
const UNITS = [
  { name: 'Pieces', symbol: 'pcs' },
  { name: 'Kilograms', symbol: 'kg' },
  { name: 'Litres', symbol: 'L' },
  { name: 'Boxes', symbol: 'box' },
  { name: 'Services', symbol: 'srv' },
];
const EXPENSE_CATEGORIES = ['Rent', 'Utilities', 'Salaries & Wages', 'Transport & Freight', 'Office Supplies', 'Maintenance', 'Miscellaneous'];

type Profile = Omit<Prisma.BusinessSettingsUncheckedCreateInput, 'id' | 'users'>;

/**
 * Creates a business with its roles, numbering and lists. Call it inside that business (see
 * lib/tenant.ts) and in a transaction, so a failure leaves nothing half made.
 */
export async function createBusiness(tx: Prisma.TransactionClient, profile: Profile, invoicePrefix = PREFIXES.INVOICE) {
  const permissions = await tx.permission.findMany();
  if (permissions.length === 0) throw new Error('The permission list is empty. Run the seed first.');

  const roles = ROLES.map((role) => ({ ...role, id: randomUUID(), isSystem: true }));
  const staffKeys = new Set<string>(DEFAULT_STAFF_PERMISSIONS);
  const business = await tx.businessSettings.create({ data: { defaultReorderLevel: 5, ...profile } });
  await tx.role.createMany({ data: roles });
  await tx.rolePermission.createMany({
    data: roles.flatMap((role) =>
      permissions.filter((p) => role.name !== 'STAFF' || staffKeys.has(p.key)).map((p) => ({ roleId: role.id, permissionId: p.id }))
    ),
  });
  await tx.numberSequence.createMany({
    data: Object.values(DocumentType).map((docType) => ({ docType, prefix: docType === 'INVOICE' ? invoicePrefix : PREFIXES[docType], nextNumber: 1, padding: 4 })),
  });
  await tx.taxRate.createMany({ data: TAX_RATES.map((rate) => ({ ...rate, isDefault: rate.ratePercent === (profile.gstRegistered === false ? 0 : 18) })) });
  await tx.paymentMethod.createMany({ data: PAYMENT_METHODS.map((name) => ({ name, isSystem: true })) });
  await tx.category.createMany({ data: CATEGORIES.map((name) => ({ name })) });
  await tx.unitOfMeasure.createMany({ data: UNITS });
  await tx.expenseCategory.createMany({ data: EXPENSE_CATEGORIES.map((name) => ({ name })) });

  return { business, ownerRoleId: roles[0]!.id };
}
