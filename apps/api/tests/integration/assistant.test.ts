import 'dotenv/config';
import { PERMISSIONS, type PermissionKey } from '@erp/shared';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';

describe.skipIf(!process.env.DATABASE_URL)('Assistant', () => {
  let answer: typeof import('../../src/lib/assistant.js').answerQuestion;
  let app: ReturnType<typeof import('../../src/app.js').createApp>;
  const all = new Set<PermissionKey>(Object.values(PERMISSIONS));

  beforeAll(async () => {
    app = (await import('../../src/app.js')).createApp();
    const [{ answerQuestion }, { inBusiness }] = await Promise.all([import('../../src/lib/assistant.js'), import('../../src/lib/tenant.js')]);
    answer = (question, permissions) => inBusiness('default', () => answerQuestion(question, permissions));
  });

  it('requires a signed-in user', async () => {
    await request(app).post('/api/v1/assistant/ask').send({ question: 'Sales this month' }).expect(401);
  });

  it('matches data and how-to questions', async () => {
    expect((await answer('Sales this month', all)).answer).toMatch(/^Sales this month: ₹/);
    expect((await answer('how much did we spend today?', all)).answer).toMatch(/^Expenses today: ₹/);
    expect((await answer('How do I create an invoice?', all)).link?.href).toBe('/sales');
    expect((await answer('tell me a joke', all)).suggestions?.length).toBeGreaterThan(0);
  });

  it('does not reveal data the role cannot see', async () => {
    const none = new Set<PermissionKey>();
    for (const q of ['Who owes me money?', 'Sales this month', 'What is low in stock?', 'what do we owe suppliers']) {
      const reply = await answer(q, none);
      expect(reply.answer).toMatch(/does not have access/);
      expect(reply.items).toBeUndefined();
    }
  });
});
