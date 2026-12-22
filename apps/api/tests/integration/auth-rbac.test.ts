import 'dotenv/config';
import request from 'supertest';
import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PERMISSIONS } from '@erp/shared';

const runDbTests = Boolean(process.env.DATABASE_URL);

describe.skipIf(!runDbTests)('M1 Auth, RBAC & Audit Integration Tests', () => {
  let app: Express;
  let prismaClient: typeof import('../../src/lib/prisma.js').prisma | undefined;
  let hashOpaqueTokenFn: typeof import('../../src/lib/tokens.js').hashOpaqueToken;

  beforeAll(async () => {
    if (!runDbTests) return;
    const [{ createApp }, { prisma }, { hashOpaqueToken }, { seedDatabase }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../src/lib/tokens.js'),
      import('../../prisma/seed.js'),
    ]);
    app = createApp();
    prismaClient = prisma;
    hashOpaqueTokenFn = hashOpaqueToken;
    await seedDatabase(prisma);
  });

  afterAll(async () => {
    if (prismaClient) {
      await prismaClient.$disconnect();
    }
  });

  it('returns healthy status from /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });

  it('enforces Admin vs Staff permissions and logs audit events', async () => {

    const staffAgent = request.agent(app);
    const staffLogin = await staffAgent
      .post('/api/v1/auth/login')
      .send({ email: process.env.SEED_STAFF_EMAIL || 'staff@erp.local', password: process.env.SEED_STAFF_PASSWORD || 'Staff@12345' });
    expect(staffLogin.status).toBe(200);
    expect(staffLogin.body.data.roleName).toBe('STAFF');

    // Staff blocked from user management and audit logs
    const staffUsersRes = await staffAgent.get('/api/v1/users');
    expect(staffUsersRes.status).toBe(403);
    const staffAuditRes = await staffAgent.get('/api/v1/audit-logs');
    expect(staffAuditRes.status).toBe(403);

    // Admin allowed
    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent
      .post('/api/v1/auth/login')
      .send({ email: process.env.SEED_ADMIN_EMAIL || 'admin@erp.local', password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345' });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.data.permissions).toContain(PERMISSIONS.USERS_MANAGE);

    const adminUsersRes = await adminAgent.get('/api/v1/users');
    expect(adminUsersRes.status).toBe(200);

    const adminAuditRes = await adminAgent.get('/api/v1/audit-logs');
    expect(adminAuditRes.status).toBe(200);
    expect(adminAuditRes.body.data.length).toBeGreaterThan(0);

    // Logout revokes session
    const logoutRes = await staffAgent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);
    const afterLogoutMe = await staffAgent.get('/api/v1/auth/me');
    expect(afterLogoutMe.status).toBe(401);
  });

  it('rejects expired sessions cleanly', async () => {

    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/v1/auth/login')
      .send({ email: process.env.SEED_ADMIN_EMAIL || 'admin@erp.local', password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345' });
    expect(loginRes.status).toBe(200);

    const setCookies = loginRes.headers['set-cookie'] as string[];
    const cookiePair = setCookies[0].split(';')[0];
    const rawToken = decodeURIComponent(cookiePair.split('=')[1]);
    const tokenHash = hashOpaqueTokenFn(rawToken);

    await prismaClient!.session.update({
      where: { tokenHash },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const expiredRes = await agent.get('/api/v1/auth/me');
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('completes password reset flow and invalidates active sessions', async () => {

    const staffEmail = process.env.SEED_STAFF_EMAIL || 'staff@erp.local';
    const origPassword = process.env.SEED_STAFF_PASSWORD || 'Staff@12345';
    const tempPassword = 'TempReset@999';

    const staffAgent = request.agent(app);
    const loginBefore = await staffAgent.post('/api/v1/auth/login').send({ email: staffEmail, password: origPassword });
    expect(loginBefore.status).toBe(200);

    const resetReq = await request(app).post('/api/v1/auth/password-reset/request').send({ email: staffEmail });
    expect(resetReq.status).toBe(200);
    expect(resetReq.body.data.devResetToken).toBeTruthy();

    const confirmRes = await request(app)
      .post('/api/v1/auth/password-reset/confirm')
      .send({ token: resetReq.body.data.devResetToken, newPassword: tempPassword });
    expect(confirmRes.status).toBe(200);

    // Previous session must be invalidated
    const oldSessionRes = await staffAgent.get('/api/v1/auth/me');
    expect(oldSessionRes.status).toBe(401);

    // New password works, then restore original password for repeatability
    const loginAfter = await request(app).post('/api/v1/auth/login').send({ email: staffEmail, password: tempPassword });
    expect(loginAfter.status).toBe(200);

    const restoreReq = await request(app).post('/api/v1/auth/password-reset/request').send({ email: staffEmail });
    await request(app)
      .post('/api/v1/auth/password-reset/confirm')
      .send({ token: restoreReq.body.data.devResetToken, newPassword: origPassword });
  });
});
