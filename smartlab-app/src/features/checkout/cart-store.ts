import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { BorrowRequest, CreateLoanInput, Item, ItemType, Student } from '@/api/types';

export type BulkLine = { itemTypeId: string; name: string; qty: number; availableQty: number };

type CartState = {
  student: Student | null;
  /** When the ID card was scanned (for the 60-second checkout target). */
  startedAt: string | null;
  /** What the student asked for in the app, if they have a pending request. Shown as a checklist. */
  request: BorrowRequest | null;
  items: Item[];
  bulk: BulkLine[];
  /**
   * Sent with POST /loans. Created once per checkout so that pressing Retry after a network
   * failure can never create a second loan.
   */
  idempotencyKey: string;
  /** Small item type ids, most recently lent first. Kept across checkouts to speed up the picker. */
  recentSmall: string[];

  start: (student: Student, request?: BorrowRequest | null) => void;
  /** Call after a successful checkout. */
  rememberRecentSmall: () => void;
  addItem: (item: Item) => 'added' | 'duplicate';
  removeItem: (itemId: string) => void;
  setBulkQty: (type: Pick<ItemType, 'id' | 'name' | 'availableQty'>, qty: number) => void;
  reset: () => void;
};

const MAX_RECENT = 6;

const empty = () => ({
  student: null,
  startedAt: null,
  request: null as BorrowRequest | null,
  items: [] as Item[],
  bulk: [] as BulkLine[],
  idempotencyKey: randomUUID(),
});

/** Persisted, so a dropped connection or app restart does not lose the scanned items. */
export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      ...empty(),
      recentSmall: [],

      // `empty()` leaves `recentSmall` alone, so it survives reset and new checkouts.
      start: (student, request = null) =>
        set({ ...empty(), student, request, startedAt: new Date().toISOString() }),

      rememberRecentSmall: () =>
        set((s) => {
          const used = s.bulk.map((b) => b.itemTypeId);
          return { recentSmall: [...used, ...s.recentSmall.filter((id) => !used.includes(id))].slice(0, MAX_RECENT) };
        }),

      addItem: (item) => {
        if (get().items.some((i) => i.id === item.id)) return 'duplicate';
        // A different list is a different request, so it gets a new idempotency key. Retrying the
        // same list keeps the key. (A real duplicate is still impossible: one open loan per student.)
        set((s) => ({ items: [...s.items, item], idempotencyKey: randomUUID() }));
        return 'added';
      },

      removeItem: (itemId) =>
        set((s) => ({ items: s.items.filter((i) => i.id !== itemId), idempotencyKey: randomUUID() })),

      setBulkQty: (type, qty) =>
        set((s) => {
          const clamped = Math.max(0, Math.min(qty, type.availableQty));
          const others = s.bulk.filter((b) => b.itemTypeId !== type.id);
          if (clamped === 0) return { bulk: others, idempotencyKey: randomUUID() };
          const existing = s.bulk.find((b) => b.itemTypeId === type.id);
          const line: BulkLine = { itemTypeId: type.id, name: type.name, qty: clamped, availableQty: type.availableQty };
          // Keep the original position of an existing line so the list does not jump around.
          return {
            bulk: existing ? s.bulk.map((b) => (b.itemTypeId === type.id ? line : b)) : [...s.bulk, line],
            idempotencyKey: randomUUID(),
          };
        }),

      reset: () => set(empty()),
    }),
    {
      name: 'smartlab.checkout-cart',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ student, startedAt, request, items, bulk, idempotencyKey, recentSmall }) => ({
        student,
        startedAt,
        request,
        items,
        bulk,
        idempotencyKey,
        recentSmall,
      }),
    },
  ),
);

/** Recently lent small items first (most recent first), then the rest in their original order. */
export function sortByRecent<T extends { id: string }>(types: T[], recent: string[]): T[] {
  const rank = (id: string) => {
    const i = recent.indexOf(id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return types
    .map((t, i) => ({ t, i }))
    .sort((a, b) => rank(a.t.id) - rank(b.t.id) || a.i - b.i)
    .map(({ t }) => t);
}

export function cartLineCount(s: Pick<CartState, 'items' | 'bulk'>): number {
  return s.items.length + s.bulk.length;
}

export function buildLoanInput(
  s: Pick<CartState, 'student' | 'startedAt' | 'items' | 'bulk'>,
  dueAt: Date,
): CreateLoanInput {
  if (!s.student) throw new Error('No student in cart');
  return {
    studentId: s.student.id,
    dueAt: dueAt.toISOString(),
    checkoutStartedAt: s.startedAt ?? new Date().toISOString(),
    lines: [
      ...s.items.map((i) => ({ itemId: i.id })),
      ...s.bulk.map((b) => ({ itemTypeId: b.itemTypeId, qty: b.qty })),
    ],
  };
}

/** How many of a requested item type are in the cart (scanned units or small-item quantity). */
export function qtyInCart(s: Pick<CartState, 'items' | 'bulk'>, itemTypeId: string): number {
  return (
    s.items.filter((i) => i.itemTypeId === itemTypeId).length +
    (s.bulk.find((b) => b.itemTypeId === itemTypeId)?.qty ?? 0)
  );
}
