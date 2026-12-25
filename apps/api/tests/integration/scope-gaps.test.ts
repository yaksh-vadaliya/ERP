import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** The smallest mail server that lets nodemailer deliver, so no real email is sent. */
function fakeMailServer(received: string[]): Server {
  return createServer((socket) => {
    let inData = false;
    let mail = '';
    socket.write('220 test\r\n');
    socket.on('data', (chunk) => {
      const text = chunk.toString();
      if (inData) {
        mail += text;
        if (mail.endsWith('\r\n.\r\n')) {
          received.push(mail.replace(/=\r\n/g, '').replace(/=3D/g, '='));
          [inData, mail] = [false, ''];
          socket.write('250 ok\r\n');
        }
      } else if (/^DATA/i.test(text)) {
        inData = true;
        socket.write('354 go\r\n');
      } else if (/^QUIT/i.test(text)) socket.end('221 bye\r\n');
      else socket.write('250 ok\r\n');
    });
  });
}

describe.skipIf(!process.env.DATABASE_URL)('Scope: lists, reset email and sign-in limits', () => {
  let admin: ReturnType<typeof request.agent>;
  let app: Awaited<ReturnType<typeof import('../../src/app.js').createApp>>;
  let prisma: typeof import('../../src/lib/prisma.js').prisma;
  const received: string[] = [];
  const mailServer = fakeMailServer(received);
  const run = `S${Date.now()}`;
  const password = `Aa1!${randomUUID()}`;
  const email = `reset-${randomUUID()}@example.com`;

  beforeAll(async () => {
    await new Promise<void>((resolve) => mailServer.listen(0, '127.0.0.1', resolve));
    Object.assign(process.env, {
      MAIL_HOST: '127.0.0.1',
      MAIL_PORT: String((mailServer.address() as { port: number }).port),
    });
    const [{ createApp }, db, { seedDatabase }, { hashPassword }] = await Promise.all([
      import('../../src/app.js'),
      import('../../src/lib/prisma.js'),
      import('../../prisma/seed.js'),
      import('../../src/lib/password.js'),
    ]);
    prisma = db.prismaFor('default');
    await seedDatabase();
    app = createApp();
    const role = await prisma.role.findFirstOrThrow({ where: { name: 'ADMIN' } });
    await prisma.user.create({ data: { email, fullName: 'Reset Me', roleId: role.id, passwordHash: await hashPassword(password) } });
    admin = request.agent(app);
    await admin.post('/api/v1/auth/login').send({ email, password }).expect(200);
  });

  afterAll(async () => {
    mailServer.close();
    await prisma?.$disconnect();
  });

  it('sorts lists in both directions, and ignores fields that are not offered', async () => {
    for (const [name, openingBalance] of [['B', 5], ['A', 100.5], ['C', 20]] as const) {
      await admin.post('/api/v1/customers').send({ name: `${run} ${name}`, openingBalance }).expect(201);
    }
    const names = async (sort: string) =>
      (await admin.get(`/api/v1/customers?search=${run}&sort=${sort}`).expect(200)).body.data.map((c: { name: string }) => c.name.slice(-1)).join('');
    expect(await names('name')).toBe('ABC');
    expect(await names('-name')).toBe('CBA');
    expect(await names('openingBalance')).toBe('BCA');
    expect(await names('passwordHash')).toBe('ABC');
    expect(await names('constructor')).toBe('ABC');
  });

  it.each([
    '/products?sort=category', '/products?sort=-currentStock', '/sales/invoices?sort=customer', '/sales/invoices?sort=-total',
    '/purchases/orders?sort=supplier&status=ORDERED', '/purchases/orders?sort=-date', '/expenses?sort=category', '/expenses?sort=-amount&from=2026-01-01&to=2026-12-31',
  ])('sorts %s', async (path) => {
    await admin.get(`/api/v1${path}`).expect(200);
  });

  const ask = (address: string) => request(app).post('/api/v1/auth/password-reset/request').send({ email: address });
  const confirm = (body: object) => request(app).post('/api/v1/auth/password-reset/confirm').send(body);
  const codeFor = async (address: string) => {
    const before = received.length;
    await ask(address).expect(200);
    await expect.poll(() => received.length, { timeout: 15_000 }).toBe(before + 1);
    expect(received.at(-1)).toContain(`To: ${address}`);
    return received.at(-1)!.match(/reset code is (\d{6})/)![1]!;
  };
  const person = async () => {
    const role = await prisma.role.findFirstOrThrow({ where: { name: 'STAFF' } });
    return prisma.user.create({ data: { email: `code-${randomUUID()}@example.com`, fullName: 'Code', roleId: role.id, passwordHash: 'x' } });
  };
  const newPassword = `Bb2@${randomUUID()}`;

  it('emails a code that sets a new password once and signs out other sessions', async () => {
    const code = await codeFor(email);
    await admin.get('/api/v1/auth/me').expect(200);
    await confirm({ email, code, newPassword }).expect(200);
    await admin.get('/api/v1/auth/me').expect(401);
    await request(app).post('/api/v1/auth/login').send({ email, password: newPassword }).expect(200);
    await confirm({ email, code, newPassword }).expect(400);
  });

  it('answers the same for an unknown address and sends nothing', async () => {
    const before = received.length;
    const address = 'nobody@example.com';
    expect((await ask(address).expect(200)).body.data.message).toContain(`If ${address} has an account`);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    expect(received.length).toBe(before);
    expect((await confirm({ email: address, code: '123456', newPassword })).body.error.code).toBe('INVALID_RESET_CODE');
  });

  it('stops working after five wrong tries, even when they arrive together', async () => {
    const { email: address } = await person();
    const code = await codeFor(address);
    const wrong = code === '000000' ? '000001' : '000000';
    await Promise.all(Array.from({ length: 5 }, () => confirm({ email: address, code: wrong, newPassword }).expect(400)));
    await confirm({ email: address, code, newPassword }).expect(400);
  });

  it('accepts only the newest code, for its own account, before it expires', async () => {
    const [one, two] = [await person(), await person()];
    const old = await codeFor(one.email);
    const fresh = await codeFor(one.email);
    if (old !== fresh) await confirm({ email: one.email, code: old, newPassword }).expect(400);
    await confirm({ email: two.email, code: fresh, newPassword }).expect(400);
    await prisma.passwordResetToken.updateMany({ where: { userId: one.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await confirm({ email: one.email, code: fresh, newPassword }).expect(400);
  });

  it('sends at most five codes an hour to one account', async () => {
    const user = await person();
    await prisma.passwordResetToken.createMany({
      data: Array.from({ length: 5 }, () => ({ userId: user.id, tokenHash: randomUUID(), expiresAt: new Date() })),
    });
    const before = received.length;
    await ask(user.email).expect(200);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    expect(received.length).toBe(before);
  });

  it('stops password guessing for that account without blocking others', async () => {
    const target = `guess-${randomUUID()}@example.com`;
    const attempt = () => request(app).post('/api/v1/auth/login').send({ email: target, password: 'wrong' });
    for (let i = 0; i < 10; i += 1) expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_ATTEMPTS');
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'other@example.com', password: 'wrong' })).status).toBe(401);
  });

  const askSignUp = (address: string) => request(app).post('/api/v1/auth/sign-up/request').send({ email: address });
  const signUp = (body: object) => request(app).post('/api/v1/auth/sign-up/confirm').send({ fullName: 'New Owner', password: newPassword, ...body });
  const mailFor = async (address: string) => {
    const before = received.length;
    await askSignUp(address).expect(200);
    await expect.poll(() => received.length, { timeout: 15_000 }).toBe(before + 1);
    expect(received.at(-1)).toContain(`To: ${address}`);
    return received.at(-1)!;
  };
  const codeIn = (mail: string) => mail.match(/sign-up code is (\d{6})/)![1]!;

  it('makes an account only for someone who can read the email, and only once per code', async () => {
    const address = `new-${randomUUID()}@example.com`;
    const old = codeIn(await mailFor(address));
    const code = codeIn(await mailFor(address));
    if (old !== code) await signUp({ email: address, code: old }).expect(400);
    await signUp({ email: `other-${address}`, code }).expect(400);
    await signUp({ email: address, code, password: 'weak' }).expect(400);
    const results = await Promise.all([signUp({ email: address, code }), signUp({ email: address, code })]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
    const made = results.find((r) => r.status === 201)!;
    expect(made.body.data).toMatchObject({ email: address, business: null, permissions: [] });
    expect(made.headers['set-cookie']![0]).toContain('HttpOnly');
  });

  it('stops sign-up codes after five wrong tries, and when they expire', async () => {
    const address = `tries-${randomUUID()}@example.com`;
    const code = codeIn(await mailFor(address));
    const wrong = code === '000000' ? '000001' : '000000';
    await Promise.all(Array.from({ length: 5 }, () => signUp({ email: address, code: wrong }).expect(400)));
    await signUp({ email: address, code }).expect(400);
    const late = `late-${randomUUID()}@example.com`;
    const lateCode = codeIn(await mailFor(late));
    await prisma.signUpCode.updateMany({ where: { email: late }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await signUp({ email: late, code: lateCode }).expect(400);
  });

  it('tells only the inbox when an address already has an account', async () => {
    const free = await askSignUp(`free-${randomUUID()}@example.com`);
    await expect.poll(() => received.at(-1), { timeout: 15_000 }).toContain('free-');
    const mail = await mailFor(email);
    expect(mail).toContain('already has an account');
    expect(mail).not.toMatch(/code is \d{6}/);
    expect(Object.keys(free.body.data)).toEqual(['message']);
  });
});
