import './guard.js'; // first, before anything connects
import { SUPER_ADMIN_ROLE } from '@erp/shared';
import { recordAuditEvent } from '../src/lib/audit.js';
import { prisma } from '../src/lib/prisma.js';
import { asSystem } from '../src/lib/tenant.js';

/**
 * Makes an existing user an owner (SUPER_ADMIN) of the business they belong to. People who set
 * up a business are its owner already, so this is only for repairs.
 *   npm run make-super-admin --workspace=@erp/api -- person@example.com
 */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Give the email address of an existing user');
  const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
  if (!user) throw new Error(`No user has the email ${email}. They need to sign up first.`);
  if (!user.isActive) throw new Error(`${email} is deactivated`);

  if (!user.businessId) throw new Error(`${email} has not set up a business yet`);
  const role = await prisma.role.findFirstOrThrow({ where: { name: SUPER_ADMIN_ROLE, businessId: user.businessId } });
  if (user.roleId !== role.id) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { roleId: role.id } });
      await recordAuditEvent(
        {
          businessId: user.businessId,
          action: 'USER_UPDATED',
          entityType: 'User',
          entityId: user.id,
          metadata: { previousRole: user.role?.name, roleName: SUPER_ADMIN_ROLE, via: 'make-super-admin' },
        },
        tx
      );
    });
  }
  console.log(`${email} is a ${SUPER_ADMIN_ROLE} (was ${user.role?.name}).`);
}

asSystem(main)
  .catch((err: Error) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
