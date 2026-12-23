import 'dotenv/config';
import argon2 from 'argon2';
import { DocumentType, type PrismaClient } from '@prisma/client';
import { DEFAULT_STAFF_PERMISSIONS, PERMISSION_CATALOG } from '@erp/shared';
import { prisma } from '../src/lib/prisma.js';

export async function seedDatabase(client: PrismaClient = prisma) {
  // 1. Upsert all canonical permissions
  for (const def of PERMISSION_CATALOG) {
    await client.permission.upsert({
      where: { key: def.key },
      update: { module: def.module, description: def.description },
      create: { key: def.key, module: def.module, description: def.description },
    });
  }

  const allPermissions = await client.permission.findMany();
  const permissionByKey = new Map(allPermissions.map((p) => [p.key, p.id]));

  // 2. Upsert ADMIN and STAFF roles
  const adminRole = await client.role.upsert({
    where: { name: 'ADMIN' },
    update: { description: 'Full unrestricted system administrator access', isSystem: true },
    create: { name: 'ADMIN', description: 'Full unrestricted system administrator access', isSystem: true },
  });

  const staffRole = await client.role.upsert({
    where: { name: 'STAFF' },
    update: { description: 'Operational staff access based on assigned permissions', isSystem: true },
    create: { name: 'STAFF', description: 'Operational staff access based on assigned permissions', isSystem: true },
  });

  // Ensure ADMIN always has every permission
  const adminHas = new Set(
    (await client.rolePermission.findMany({ where: { roleId: adminRole.id } })).map((rp) => rp.permissionId)
  );
  const missing = allPermissions.filter((p) => !adminHas.has(p.id));
  if (missing.length > 0) {
    await client.rolePermission.createMany({
      data: missing.map((p) => ({ roleId: adminRole.id, permissionId: p.id })),
    });
  }

  // Seed STAFF defaults only if it currently has no permissions assigned
  const existingStaffPermCount = await client.rolePermission.count({ where: { roleId: staffRole.id } });
  if (existingStaffPermCount === 0) {
    const staffIds = DEFAULT_STAFF_PERMISSIONS.map((k) => permissionByKey.get(k)).filter(
      (id): id is string => Boolean(id)
    );
    await client.rolePermission.createMany({
      data: staffIds.map((permissionId) => ({ roleId: staffRole.id, permissionId })),
    });
  }

  // 3. Seed default BusinessSettings
  await client.businessSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      businessName: 'My Small Business',
      currencyCode: 'INR',
      timezone: 'Asia/Kolkata',
      defaultReorderLevel: 5,
      invoiceFooter: 'Thank you for your business.',
    },
  });

  // 4. Seed NumberSequences
  const defaultSequences: Array<{ docType: DocumentType; prefix: string }> = [
    { docType: DocumentType.INVOICE, prefix: 'INV-' },
    { docType: DocumentType.PURCHASE_ORDER, prefix: 'PO-' },
    { docType: DocumentType.GOODS_RECEIPT, prefix: 'GRN-' },
    { docType: DocumentType.CREDIT_NOTE, prefix: 'CN-' },
    { docType: DocumentType.RECEIPT, prefix: 'RCP-' },
    { docType: DocumentType.PAYMENT, prefix: 'PAY-' },
    { docType: DocumentType.EXPENSE, prefix: 'EXP-' },
    { docType: DocumentType.CUSTOMER, prefix: 'CUS-' },
    { docType: DocumentType.SUPPLIER, prefix: 'SUP-' },
  ];

  for (const seq of defaultSequences) {
    await client.numberSequence.upsert({
      where: { docType: seq.docType },
      update: {},
      create: { docType: seq.docType, prefix: seq.prefix, nextNumber: 1, padding: 4 },
    });
  }

  // 4b. Seed default TaxRates, PaymentMethods, Categories, Units, ExpenseCategories
  const defaultTaxRates = [
    { name: 'GST 0% (Exempt)', ratePercent: 0, isDefault: false },
    { name: 'GST 5%', ratePercent: 5, isDefault: false },
    { name: 'GST 12%', ratePercent: 12, isDefault: false },
    { name: 'GST 18%', ratePercent: 18, isDefault: true },
    { name: 'GST 28%', ratePercent: 28, isDefault: false },
  ];
  for (const tr of defaultTaxRates) {
    await client.taxRate.upsert({
      where: { name: tr.name },
      update: {},
      create: tr,
    });
  }

  const defaultPaymentMethods = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];
  for (const name of defaultPaymentMethods) {
    await client.paymentMethod.upsert({
      where: { name },
      update: {},
      create: { name, isSystem: true },
    });
  }

  const defaultCategories = ['General', 'Hardware', 'Consumables', 'Electronics', 'Services'];
  for (const name of defaultCategories) {
    await client.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  const defaultUnits = [
    { name: 'Pieces', symbol: 'pcs' },
    { name: 'Kilograms', symbol: 'kg' },
    { name: 'Litres', symbol: 'L' },
    { name: 'Boxes', symbol: 'box' },
    { name: 'Services', symbol: 'srv' },
  ];
  for (const u of defaultUnits) {
    await client.unitOfMeasure.upsert({
      where: { symbol: u.symbol },
      update: {},
      create: u,
    });
  }

  const defaultExpenseCategories = [
    'Rent',
    'Utilities',
    'Salaries & Wages',
    'Transport & Freight',
    'Office Supplies',
    'Maintenance',
    'Miscellaneous',
  ];
  for (const name of defaultExpenseCategories) {
    await client.expenseCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 5. Seed initial Admin and Staff users
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@erp.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
  const staffEmail = (process.env.SEED_STAFF_EMAIL || 'staff@erp.local').toLowerCase();
  const staffPassword = process.env.SEED_STAFF_PASSWORD || 'Staff@12345';

  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && !process.env.SEED_ADMIN_PASSWORD && !(await client.user.findUnique({ where: { email: adminEmail } }))) {
    throw new Error('Set SEED_ADMIN_PASSWORD before seeding a production database');
  }

  const existingAdmin = await client.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });
    await client.user.create({
      data: {
        email: adminEmail,
        fullName: 'System Administrator',
        passwordHash,
        roleId: adminRole.id,
        isActive: true,
      },
    });
  }

  const existingStaff = await client.user.findUnique({ where: { email: staffEmail } });
  // In production the sample staff account is created only when a password is supplied.
  if (!existingStaff && (!isProduction || process.env.SEED_STAFF_PASSWORD)) {
    const passwordHash = await argon2.hash(staffPassword, { type: argon2.argon2id });
    await client.user.create({
      data: {
        email: staffEmail,
        fullName: 'Operations Staff',
        passwordHash,
        roleId: staffRole.id,
        isActive: true,
      },
    });
  }
}

const isDirectRun = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectRun) {
  seedDatabase()
    .then(() => {
      console.log('Database seeded successfully.');
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
