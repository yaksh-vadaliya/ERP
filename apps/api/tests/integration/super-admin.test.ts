import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

describe.skipIf(!process.env.DATABASE_URL)('Super admin', () => {
  type Agent = ReturnType<typeof request.agent>;
  let prisma: typeof import('../../src/lib/prisma.js').prisma;
  let admin: Agent;
  let boss: Agent;
  let helper: Agent;
  let bossId: string;
  const roleIds: Record<string, string> = {};
  const password = `Aa1!${randomUUID()}`;
  const newEmail = () => `sa-${randomUUID()}@example.com`;

  beforeAll(async () => {
    const [{ createApp }, db, { seedDatabase }, { hashPassword }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
      import('../../src/lib/password.js'),
    ]);
    prisma = db.prismaFor('default');
    await seedDatabase();
    // Someone who may manage users but is not an admin.
    const manage = await prisma.permission.findUniqueOrThrow({ where: { key: 'users:manage' } });
    const custom = await prisma.role.create({
      data: { name: `HELPER ${randomUUID()}`, permissions: { create: [{ permissionId: manage.id }] } },
    });
    for (const r of await prisma.role.findMany({ where: { isSystem: true } })) roleIds[r.name] = r.id;
    const passwordHash = await hashPassword(password);
    const app = createApp();
    const signIn = async (roleId: string) => {
      const user = await prisma.user.create({ data: { email: newEmail(), fullName: 'Test', roleId, passwordHash } });
      const agent = request.agent(app);
      await agent.post('/api/v1/auth/login').send({ email: user.email, password }).expect(200);
      return { agent, id: user.id };
    };
    ({ agent: boss, id: bossId } = await signIn(roleIds.SUPER_ADMIN!));
    ({ agent: admin } = await signIn(roleIds.ADMIN!));
    ({ agent: helper } = await signIn(custom.id));
  });

  afterAll(() => prisma?.$disconnect());

  const create = (agent: Agent, role: string) =>
    agent.post('/api/v1/users').send({ email: newEmail(), fullName: 'New Person', password, roleId: roleIds[role] });

  it('protects super admins from other admins', async () => {
    for (const change of [{ isActive: false }, { roleId: roleIds.STAFF }, { password }, { fullName: 'Changed' }]) {
      expect((await admin.patch(`/api/v1/users/${bossId}`).send(change)).status).toBe(403);
    }
    expect((await boss.get('/api/v1/auth/me')).body.data.roleName).toBe('SUPER_ADMIN');
  });

  it('lets nobody hand out a role above their own', async () => {
    expect((await create(admin, 'SUPER_ADMIN')).status).toBe(403);
    expect((await create(helper, 'ADMIN')).status).toBe(403);
    const staff = (await create(admin, 'STAFF')).body.data;
    expect((await admin.patch(`/api/v1/users/${staff.id}`).send({ roleId: roleIds.SUPER_ADMIN })).status).toBe(403);
    expect((await helper.patch(`/api/v1/users/${staff.id}`).send({ roleId: roleIds.ADMIN })).status).toBe(403);
  });

  it('lets a super admin manage everyone, including appointing another', async () => {
    const other = await create(boss, 'ADMIN');
    expect(other.status).toBe(201);
    for (const change of [{ roleId: roleIds.SUPER_ADMIN }, { roleId: roleIds.STAFF }, { isActive: false }]) {
      expect((await boss.patch(`/api/v1/users/${other.body.data.id}`).send(change)).status).toBe(200);
    }
    expect((await boss.patch(`/api/v1/users/${bossId}`).send({ isActive: false })).status).toBe(400);
  });

  it('keeps the role itself intact and its name reserved', async () => {
    const edit = await boss.patch(`/api/v1/roles/${roleIds.SUPER_ADMIN}`).send({ permissions: [] });
    expect(edit.status).toBe(400);
    const custom = await admin.post('/api/v1/roles').send({ name: `T${Date.now()}`, permissions: ['dashboard:view'] });
    expect(custom.status).toBe(201);
    expect((await admin.patch(`/api/v1/roles/${custom.body.data.id}`).send({ name: 'super_admin' })).status).toBe(409);
  });
});
