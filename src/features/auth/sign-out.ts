import { useCart } from '@/features/checkout/cart-store';
import { queryClient } from '@/lib/query';
import { flushScanLog } from '@/lib/scan-log';

import { useSessionStore } from './session-store';

/** Signs out and forgets everything tied to the user (cart, cached data). */
export async function signOut(reason?: string) {
  // Try to send pending scan logs while the token is still valid, but never hold up sign-out.
  await Promise.race([flushScanLog().catch(() => {}), new Promise((r) => setTimeout(r, 2000))]);
  useCart.getState().reset();
  queryClient.clear();
  await useSessionStore.getState().clear(reason);
}
