import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const PROJECT = 'khatavo-test';
const signer = await generateKeyPair('RS256');
const stranger = await generateKeyPair('RS256');
const publicKey = { ...(await exportJWK(signer.publicKey)), kid: 'k1', alg: 'RS256' };

// Stand in for Google's public keys, so tests can sign their own tokens.
vi.mock('jose', async (original) => ({
  ...(await original<typeof import('jose')>()),
  createRemoteJWKSet: () => (...args: Parameters<ReturnType<typeof createLocalJWKSet>>) =>
    createLocalJWKSet({ keys: [publicKey] })(...args),
}));

describe.skipIf(!process.env.DATABASE_URL)('Google sign-in', () => {
  let app: Awaited<ReturnType<typeof import('../../src/app.js').createApp>>;
  let prisma: typeof import('../../src/lib/prisma.js').prisma;
  const email = `google-${randomUUID()}@example.com`;
  const inactiveEmail = `off-${randomUUID()}@example.com`;

  beforeAll(async () => {
    process.env.FIREBASE_PROJECT_ID = PROJECT;
    process.env.FIREBASE_API_KEY = 'web-key';
    const [{ createApp }, db, { seedDatabase }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
    ]);
    prisma = db.prismaFor('default');
    await seedDatabase();
    app = createApp();
    const role = await prisma.role.findFirstOrThrow({ where: { name: 'STAFF' } });
    const base = { passwordHash: 'unused', fullName: 'Google User', roleId: role.id };
    await prisma.user.create({ data: { ...base, email } });
    await prisma.user.create({ data: { ...base, email: inactiveEmail, isActive: false } });
  });

  afterAll(() => prisma?.$disconnect());

  type Options = { claims?: Record<string, unknown>; aud?: string; iss?: string; exp?: number; key?: CryptoKey };
  const token = ({ claims, aud = PROJECT, iss = `https://securetoken.google.com/${PROJECT}`, exp, key }: Options = {}) => {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({
      email,
      email_verified: true,
      auth_time: now,
      firebase: { sign_in_provider: 'google.com' },
      ...claims,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setSubject('firebase-uid')
      .setAudience(aud)
      .setIssuer(iss)
      .setIssuedAt(now)
      .setExpirationTime(exp ?? now + 3600)
      .sign(key ?? signer.privateKey);
  };
  const signIn = (idToken: string) => request(app).post('/api/v1/auth/google').send({ idToken });

  it('signs in an existing user with their own role and a working session', async () => {
    const res = await signIn(await token({ claims: { email: email.toUpperCase() } }));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ email, roleName: 'STAFF' });
    const cookie = res.headers['set-cookie']![0]!;
    expect(cookie).toContain('HttpOnly');
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookie.split(';')[0]!);
    expect(me.body.data.email).toBe(email);
  });

  it('gives a new person an account without a business, once', async () => {
    const claims = { email: `new-${randomUUID()}@example.com`, name: 'Asha Patel' };
    const both = await Promise.all([signIn(await token({ claims })), signIn(await token({ claims }))]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(both[0]!.body.data).toMatchObject({ fullName: 'Asha Patel', business: null, permissions: [] });
    expect(both[1]!.body.data.id).toBe(both[0]!.body.data.id);
  });

  it('does not let in people who were deactivated', async () => {
    expect((await signIn(await token({ claims: { email: inactiveEmail } }))).status).toBe(401);
  });

  it.each<[string, Options]>([
    ['signed by someone else', { key: stranger.privateKey }],
    ['made for another project', { aud: 'other' }],
    ['from another issuer', { iss: 'https://securetoken.google.com/other' }],
    ['that has expired', { exp: Math.floor(Date.now() / 1000) - 60 }],
    ['with an unverified email', { claims: { email_verified: false } }],
    ['from a Firebase password account', { claims: { firebase: { sign_in_provider: 'password' } } }],
    ['from an old sign-in', { claims: { auth_time: Math.floor(Date.now() / 1000) - 3600 } }],
  ])('rejects a token %s', async (_name, options) => {
    const res = await signIn(await token(options));
    expect(res.status).toBe(401);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('rejects text that is not a token, and an unsigned token', async () => {
    expect((await signIn('hello')).status).toBe(401);
    const [, payload] = (await token()).split('.');
    const header = Buffer.from('{"alg":"none"}').toString('base64url');
    expect((await signIn(`${header}.${payload}.`)).status).toBe(401);
  });

  it('gives the sign-in page only public settings', async () => {
    const res = await request(app).get('/api/v1/auth/providers');
    expect(res.body.data.google).toEqual({
      projectId: PROJECT,
      apiKey: 'web-key',
      authDomain: `${PROJECT}.firebaseapp.com`,
    });
  });
});
