import type { PrismaClient } from '@prisma/client';

/** Creates a system role if needed and makes sure it has every permission. */
export async function ensureFullAccessRole(client: PrismaClient, name: string, description: string) {
  const role = await client.role.upsert({
    where: { name },
    update: { description, isSystem: true },
    create: { name, description, isSystem: true },
  });
  const [all, granted] = await Promise.all([
    client.permission.findMany(),
    client.rolePermission.findMany({ where: { roleId: role.id } }),
  ]);
  const has = new Set(granted.map((rp) => rp.permissionId));
  const missing = all.filter((p) => !has.has(p.id));
  if (missing.length > 0) {
    await client.rolePermission.createMany({ data: missing.map((p) => ({ roleId: role.id, permissionId: p.id })) });
  }
  return role;
}

export const SUPER_ADMIN_DESCRIPTION = 'Full access, and the only role that can manage super admins';
