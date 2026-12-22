import { describe, expect, it } from 'vitest';
import { loginSchema, passwordPolicySchema, createRoleSchema, PERMISSIONS } from '@erp/shared';
import { hashPassword, verifyPassword } from '../../src/lib/password.js';
import { generateOpaqueToken, hashOpaqueToken } from '../../src/lib/tokens.js';

describe('M1 Security & Validation Unit Tests', () => {
  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('StrongPass!123');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'StrongPass!123')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPass!123')).toBe(false);
  });

  it('generates opaque tokens and deterministic SHA-256 hashes', () => {
    const tokenA = generateOpaqueToken(32);
    const tokenB = generateOpaqueToken(32);
    expect(tokenA).toHaveLength(64);
    expect(tokenA).not.toBe(tokenB);
    expect(hashOpaqueToken(tokenA)).toBe(hashOpaqueToken(tokenA));
    expect(hashOpaqueToken(tokenA)).not.toBe(tokenA);
  });

  it('enforces password complexity and email normalization', () => {
    expect(passwordPolicySchema.safeParse('weak').success).toBe(false);
    expect(passwordPolicySchema.safeParse('NoSpecial123').success).toBe(false);
    expect(passwordPolicySchema.safeParse('Valid@Pass1').success).toBe(true);

    const parsed = loginSchema.parse({ email: '  Admin@ERP.Local ', password: 'x' });
    expect(parsed.email).toBe('admin@erp.local');
  });

  it('validates role permissions against canonical permission catalog', () => {
    const valid = createRoleSchema.safeParse({
      name: 'CASHIER',
      description: 'Counter sales',
      permissions: [PERMISSIONS.SALES_VIEW, PERMISSIONS.SALES_MANAGE],
    });
    expect(valid.success).toBe(true);

    const invalid = createRoleSchema.safeParse({
      name: 'CASHIER',
      permissions: ['nonexistent:perm'],
    });
    expect(invalid.success).toBe(false);
  });
});
