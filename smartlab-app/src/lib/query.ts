import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/api/errors';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Do not retry "real" errors such as 404 or a blocked student; only network failures.
      retry: (count, err) => count < 2 && err instanceof ApiError && err.code === 'NETWORK_ERROR',
    },
    mutations: { retry: false },
  },
});

/** Query keys in one place so invalidation after checkout/return stays consistent. */
export const qk = {
  itemTypes: (search?: string, category?: string) => ['item-types', search ?? '', category ?? ''] as const,
  itemTypesAll: ['item-types'] as const,
  loans: (overdueOnly: boolean) => ['loans', overdueOnly] as const,
  loansAll: ['loans'] as const,
  myLoans: ['my-loans'] as const,
  myRequests: ['my-borrow-requests'] as const,
  requests: ['borrow-requests'] as const,
  itemType: (id: string) => ['item-type', id] as const,
  itemTypeAll: ['item-type'] as const,
};

/** Call after any checkout or return. */
export function invalidateLending() {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: qk.itemTypesAll }),
    queryClient.invalidateQueries({ queryKey: qk.itemTypeAll }),
    queryClient.invalidateQueries({ queryKey: qk.loansAll }),
    // A checkout completes the student's request.
    queryClient.invalidateQueries({ queryKey: qk.requests }),
  ]);
}
