import 'dotenv/config';
import { SUPER_ADMIN_ROLE } from '@erp/shared';
import { recordAuditEvent } from '../src/lib/audit.js';
import { prisma } from '../src/lib/prisma.js';
import { SUPER_ADMIN_DESCRIPTION, ensureFullAccessRole } from './roles.js';

/**
 * Makes an existing user a super admin. Needed for the first one, because in the app only
 * a super admin can create another.
 *   npm run make-super-admin --workspace=@erp/api -- person@example.com
 */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Give the email address of an existing user');
  const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
  if (!user) throw new Error(`No user has the email ${email}. Add them under Users & Roles first.`);
  if (!user.isActive) throw new Error(`${email} is deactivated`);

  const role = await ensureFullAccessRole(prisma, SUPER_ADMIN_ROLE, SUPER_ADMIN_DESCRIPTION);
  if (user.roleId !== role.id) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { roleId: role.id } });
      await recordAuditEvent(
        {
          action: 'USER_UPDATED',
          entityType: 'User',
          entityId: user.id,
          metadata: { previousRole: user.role.name, roleName: SUPER_ADMIN_ROLE, via: 'make-super-admin' },
        },
        tx
      );
    });
  }
  console.log(`${email} is a ${SUPER_ADMIN_ROLE} (was ${user.role.name}).`);
}

main()
  .catch((err: Error) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
