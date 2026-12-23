import 'dotenv/config';
import { z } from 'zod';

const optionalText = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:4321'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SESSION_SECRET: z.string().min(16, 'SESSION_SECRET must be at least 16 characters').default('dev-session-secret-change-in-production'),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(12),
  // Outgoing email for password reset codes. With Gmail, only the first two are needed.
  // Without them, an administrator resets passwords.
  MAIL_USER: optionalText,
  MAIL_PASSWORD: optionalText,
  MAIL_HOST: optionalText.transform((v) => v ?? 'smtp.gmail.com'),
  MAIL_PORT: z.coerce.number().int().positive().default(587),
  // Google sign-in through Firebase. Leave both empty to turn it off. Neither is a secret.
  FIREBASE_PROJECT_ID: optionalText,
  FIREBASE_API_KEY: optionalText,
  FIREBASE_AUTH_DOMAIN: optionalText,
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? Boolean(process.env.VERCEL) : v === 'true')),
});

export const env = envSchema.parse(process.env);

// Reset codes are protected with this secret, so a live site must have its own.
if (env.NODE_ENV === 'production' && env.SESSION_SECRET.startsWith('dev-')) {
  throw new Error('Set SESSION_SECRET to a long random value in production');
}
export const SESSION_COOKIE_NAME = 'erp_session';
