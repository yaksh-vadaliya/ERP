import { z } from 'zod';
import { PERMISSIONS } from '../permissions.js';

const permissionValues = Object.values(PERMISSIONS) as [string, ...string[]];

export const passwordPolicySchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be at most 128 characters long')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/\d/, 'Password must contain at least one number')
  .regex(/[\W_]/, 'Password must contain at least one special character');

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const firebaseSignInSchema = z.object({
  idToken: z.string().min(1).max(8192),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
});

export const passwordResetConfirmSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  newPassword: passwordPolicySchema,
});

export const signUpRequestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
});

export const signUpConfirmSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  fullName: z.string().trim().min(2, 'Enter your name').max(100),
  password: passwordPolicySchema,
});

export const createUserSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  password: passwordPolicySchema,
  roleId: z.string().uuid('Valid role is required'),
  isActive: z.boolean().optional().default(true),
});

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  roleId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
  password: passwordPolicySchema.optional(),
});

export const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Role name must be at least 2 characters')
    .max(40)
    .regex(/^[A-Z0-9_ -]+$/i, 'Role name may only contain letters, numbers, spaces, hyphens, and underscores'),
  description: z.string().trim().max(200).optional().default(''),
  permissions: z.array(z.enum(permissionValues)).max(permissionValues.length).min(1, 'Select at least one permission'),
});

export const updateRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_ -]+$/i)
    .optional(),
  description: z.string().trim().max(200).optional(),
  permissions: z.array(z.enum(permissionValues)).max(permissionValues.length).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type PasswordResetRequestInput = z.infer<typeof passwordResetRequestSchema>;
export type PasswordResetConfirmInput = z.infer<typeof passwordResetConfirmSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
