import type { PermissionKey } from '../permissions.js';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  roleId: string;
  roleName: string;
  permissions: PermissionKey[];
  /** Null until the person has set up a business. */
  business: { id: string; name: string; gstRegistered: boolean } | null;
  sessionExpiresAt: string;
}

export interface AssistantReply {
  answer: string;
  items?: Array<{ label: string; value: string }>;
  link?: { href: string; label: string };
  suggestions?: string[];
}
