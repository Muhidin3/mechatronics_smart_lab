import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { CreateBorrowRequestInput, ItemType } from '@/api/types';

export type RequestLine = { itemTypeId: string; name: string; category: string; qty: number };

type RequestState = {
  lines: RequestLine[];
  /** Sent with POST /me/borrow-requests so Retry never creates a second request. New key per change. */
  idempotencyKey: string;
  /** Adds the item with quantity 1, or removes it if it is already selected. */
  toggle: (type: Pick<ItemType, 'id' | 'name' | 'category'>) => void;
  setQty: (itemTypeId: string, qty: number) => void;
  remove: (itemTypeId: string) => void;
  reset: () => void;
};

/** The student's selection before it is sent. Persisted so it survives an app restart. */
export const useRequestBasket = create<RequestState>()(
  persist(
    (set) => ({
      lines: [],
      idempotencyKey: randomUUID(),
      toggle: (type) =>
        set((s) => ({
          lines: s.lines.some((l) => l.itemTypeId === type.id)
            ? s.lines.filter((l) => l.itemTypeId !== type.id)
            : [...s.lines, { itemTypeId: type.id, name: type.name, category: type.category, qty: 1 }],
          idempotencyKey: randomUUID(),
        })),
      setQty: (itemTypeId, qty) =>
        set((s) => ({
          lines: s.lines.map((l) => (l.itemTypeId === itemTypeId ? { ...l, qty: Math.max(1, qty) } : l)),
          idempotencyKey: randomUUID(),
        })),
      remove: (itemTypeId) =>
        set((s) => ({ lines: s.lines.filter((l) => l.itemTypeId !== itemTypeId), idempotencyKey: randomUUID() })),
      reset: () => set({ lines: [], idempotencyKey: randomUUID() }),
    }),
    { name: 'smartlab.request-basket', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/**
 * Request body with each quantity capped to what is available now (`available` maps item type
 * id to its available count; missing ids are left as they are).
 */
export function buildRequestInput(lines: RequestLine[], available: Map<string, number>): CreateBorrowRequestInput {
  return {
    lines: lines.map((l) => ({ itemTypeId: l.itemTypeId, qty: Math.min(l.qty, available.get(l.itemTypeId) ?? l.qty) })),
  };
}
