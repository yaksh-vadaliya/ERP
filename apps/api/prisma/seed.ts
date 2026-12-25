import 'dotenv/config';
import { requireChosenDatabase } from './guard.js';
import { PERMISSION_CATALOG, isFullAccessRole } from '@erp/shared';
import { createBusiness } from '../src/lib/businessSetup.js';
import { hashPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';
import { asSystem, inBusiness } from '../src/lib/tenant.js';

/** The sample business. It is also the id given to everything from before there were several. */
export const FIRST_BUSINESS = 'default';

/**
 * Safe to run again. It keeps the permission list up to date, and outside production it also
 * makes a sample business with an admin and a staff account.
 */
export async function seedDatabase(): Promise<void> {
  for (const { key, module, description } of PERMISSION_CATALOG) {
    await prisma.permission.upsert({ where: { key }, update: { module, description }, create: { key, module, description } });
  }
  await asSystem(completeFullAccessRoles);

  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && !process.env.SEED_ADMIN_PASSWORD) return; // people sign up and make their own business

  if (!(await asSystem(() => prisma.businessSettings.findUnique({ where: { id: FIRST_BUSINESS } })))) {
    await inBusiness(FIRST_BUSINESS, () => prisma.$transaction((tx) => createBusiness(tx, { businessName: 'My Small Business', gstRegistered: true })));
  }

  await addUser(process.env.SEED_ADMIN_EMAIL || 'admin@erp.local', process.env.SEED_ADMIN_PASSWORD || 'Admin@12345', 'System Administrator', 'ADMIN');
  // In production the sample staff account is created only when a password is supplied.
  if (!isProduction || process.env.SEED_STAFF_PASSWORD) {
    await addUser(process.env.SEED_STAFF_EMAIL || 'staff@erp.local', process.env.SEED_STAFF_PASSWORD || 'Staff@12345', 'Operations Staff', 'STAFF');
  }
}

async function addUser(address: string, password: string, fullName: string, roleName: string): Promise<void> {
  const email = address.toLowerCase();
  if (await asSystem(() => prisma.user.findUnique({ where: { email } }))) return;
  await inBusiness(FIRST_BUSINESS, async () => {
    const role = await prisma.role.findFirstOrThrow({ where: { name: roleName } });
    await prisma.user.create({ data: { email, fullName, roleId: role.id, passwordHash: await hashPassword(password) } });
  });
}

/** Gives every business's full-access roles any permission added since they were created. */
async function completeFullAccessRoles(): Promise<void> {
  const [permissions, roles] = await Promise.all([
    prisma.permission.findMany(),
    prisma.role.findMany({ where: { isSystem: true }, include: { permissions: true } }),
  ]);
  const missing = roles
    .filter((role) => isFullAccessRole(role.name))
    .flatMap((role) => {
      const has = new Set(role.permissions.map((rp) => rp.permissionId));
      return permissions.filter((p) => !has.has(p.id)).map((p) => ({ businessId: role.businessId, roleId: role.id, permissionId: p.id }));
    });
  if (missing.length > 0) await prisma.rolePermission.createMany({ data: missing });
}

const isDirectRun = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectRun) {
  requireChosenDatabase();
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
