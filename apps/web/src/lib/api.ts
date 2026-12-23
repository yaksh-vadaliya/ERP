import type { ApiErrorBody, ApiSuccess } from '@erp/shared';

const API_BASE_URL = (import.meta.env.PUBLIC_API_URL as string | undefined) || 'http://localhost:4000/api/v1';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** For a form with mistakes, says what they are instead of only that there are some. */
function explain(error: ApiErrorBody['error'] | null): string | undefined {
  if (error?.code !== 'VALIDATION_ERROR' || !Array.isArray(error.details)) return error?.message;
  const messages = (error.details as Array<{ message?: string }>).map((d) => d.message).filter(Boolean);
  return messages.length > 0 ? [...new Set(messages)].slice(0, 3).join('. ') : error.message;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<ApiSuccess<T>> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await response.text();
  const json = text ? (JSON.parse(text) as ApiSuccess<T> | ApiErrorBody) : null;

  if (!response.ok) {
    const errBody = json && 'error' in json ? json.error : null;
    throw new ApiClientError(
      response.status,
      errBody?.code || 'REQUEST_FAILED',
      explain(errBody) || `Request failed (${response.status})`,
      errBody?.details
    );
  }

  return (json as ApiSuccess<T>) ?? ({ data: undefined as T } as ApiSuccess<T>);
}

/** Loads every page of a paginated list, for dropdowns that must offer all records. */
export async function apiFetchAll<T>(path: string): Promise<ApiSuccess<T[]>> {
  const separator = path.includes('?') ? '&' : '?';
  const data: T[] = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page += 1) {
    const res = await apiFetch<T[]>(`${path}${separator}limit=100&page=${page}`);
    data.push(...res.data);
    totalPages = res.meta?.totalPages ?? 1;
  }
  return { data };
}
