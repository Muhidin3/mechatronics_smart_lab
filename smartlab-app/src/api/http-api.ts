import { z } from 'zod';

import { sessionStore } from '@/features/auth/session-store';

import { SmartLabApi } from './api';
import { ApiError, ApiErrorCode } from './errors';
import {
  BorrowRequestSchema,
  ItemSchema,
  ItemTypeDetailSchema,
  ItemTypeSchema,
  LoanSchema,
  ReturnResultSchema,
  SessionSchema,
  StaffBorrowRequestSchema,
  StudentLookupSchema,
  StudentSchema,
} from './types';

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | undefined>;
  idempotencyKey?: string;
  auth?: boolean;
};

const TIMEOUT_MS = 15_000;

export function createHttpApi(baseUrl: string): SmartLabApi {
  const root = baseUrl.replace(/\/+$/, '') + '/api/v1';
  let refreshing: Promise<boolean> | null = null;

  async function rawFetch(path: string, opts: RequestOptions, accessToken?: string) {
    const qs = opts.query
      ? '?' +
        Object.entries(opts.query)
          .filter(([, v]) => v !== undefined && v !== '')
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v!)}`)
          .join('&')
      : '';
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      return await fetch(root + path + qs, {
        method: opts.method ?? 'GET',
        headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: controller.signal,
      });
    } catch {
      throw new ApiError('NETWORK_ERROR', 'Network request failed');
    } finally {
      clearTimeout(timer);
    }
  }

  async function refreshTokens(): Promise<boolean> {
    const current = sessionStore.get();
    if (!current) return false;
    const res = await rawFetch('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: current.refreshToken },
    });
    if (!res.ok) return false;
    const parsed = SessionSchema.safeParse(await res.json());
    if (!parsed.success) return false;
    await sessionStore.set(parsed.data);
    return true;
  }

  async function request<T>(path: string, schema: z.ZodType<T>, opts: RequestOptions = {}): Promise<T> {
    const auth = opts.auth ?? true;
    let res = await rawFetch(path, opts, auth ? sessionStore.get()?.accessToken : undefined);

    if (res.status === 401 && auth) {
      // Only one refresh at a time, even if several requests fail together.
      refreshing ??= refreshTokens().finally(() => (refreshing = null));
      if (await refreshing) {
        res = await rawFetch(path, opts, sessionStore.get()?.accessToken);
      } else {
        await sessionStore.clear('Your session has expired. Please sign in again.');
        throw new ApiError('UNAUTHORIZED', 'Session expired', undefined, 401);
      }
    }

    const text = await res.text();
    const json = text ? safeJson(text) : undefined;

    if (!res.ok) {
      const body = (json ?? {}) as { code?: ApiErrorCode; message?: string; details?: Record<string, unknown> };
      const fallback: ApiErrorCode =
        res.status === 401 ? 'UNAUTHORIZED' : res.status === 403 ? 'FORBIDDEN' : 'UNKNOWN';
      throw new ApiError(body.code ?? fallback, body.message ?? res.statusText, body.details, res.status);
    }

    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      console.warn(`Unexpected response shape from ${path}`, parsed.error.issues);
      throw new ApiError('UNKNOWN', 'Unexpected response from server');
    }
    return parsed.data;
  }

  const empty = z.unknown().transform(() => undefined);

  return {
    loginStaff: (email, password) =>
      request('/auth/login', SessionSchema, { method: 'POST', body: { email, password }, auth: false }),
    requestStudentCode: (email) =>
      request('/auth/student/request-code', empty, { method: 'POST', body: { email }, auth: false }),
    verifyStudentCode: (email, code) =>
      request('/auth/student/verify-code', SessionSchema, {
        method: 'POST',
        body: { email, code },
        auth: false,
      }),

    getStudentByFile: (fileNumber) =>
      request(`/students/by-file/${encodeURIComponent(fileNumber)}`, StudentLookupSchema),
    registerStudent: (input) => request('/students', StudentSchema, { method: 'POST', body: input }),
    getItemByTag: (tag) => request(`/items/by-tag/${encodeURIComponent(tag)}`, ItemSchema),
    createLoan: (input, idempotencyKey) =>
      request('/loans', LoanSchema, { method: 'POST', body: input, idempotencyKey }),
    returnItems: (loanId, input, idempotencyKey) =>
      request(`/loans/${encodeURIComponent(loanId)}/returns`, ReturnResultSchema, {
        method: 'POST',
        body: input,
        idempotencyKey,
      }),
    listLoans: ({ overdueOnly }) =>
      request('/loans', z.array(LoanSchema), {
        query: { status: 'OPEN', overdue: overdueOnly ? 'true' : undefined },
      }),

    listBorrowRequests: ({ status }) =>
      request('/borrow-requests', z.array(StaffBorrowRequestSchema), { query: { status } }),
    declineBorrowRequest: (id, note) =>
      request(`/borrow-requests/${encodeURIComponent(id)}/decline`, StaffBorrowRequestSchema, {
        method: 'POST',
        body: { note: note?.trim() || undefined },
      }),

    logScanEvents: (events) => request('/scan-events', empty, { method: 'POST', body: { events } }),

    listItemTypes: ({ search, category }) =>
      request('/item-types', z.array(ItemTypeSchema), { query: { search, category } }),
    getItemType: (id) => request(`/item-types/${encodeURIComponent(id)}`, ItemTypeDetailSchema),

    myLoans: () => request('/me/loans', z.array(LoanSchema)),
    myBorrowRequests: () => request('/me/borrow-requests', z.array(BorrowRequestSchema)),
    createBorrowRequest: (input, idempotencyKey) =>
      request('/me/borrow-requests', BorrowRequestSchema, { method: 'POST', body: input, idempotencyKey }),
    cancelBorrowRequest: (id) =>
      request(`/me/borrow-requests/${encodeURIComponent(id)}/cancel`, BorrowRequestSchema, { method: 'POST' }),
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
