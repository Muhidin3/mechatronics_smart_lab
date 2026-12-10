import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { api, BorrowRequest, ItemType } from '@/api';
import { Button, Card, Text } from '@/components/ui';
import { useRequestBasket } from '@/features/request/request-store';
import { feedback } from '@/lib/feedback';
import { qk, queryClient } from '@/lib/query';
import { font, radius, space, useColors } from '@/theme';

export const requestStatusBadge: Record<
  BorrowRequest['status'],
  { label: string; tone: 'success' | 'warning' | 'danger' | 'info' }
> = {
  PENDING: { label: 'Pending', tone: 'warning' },
  FULFILLED: { label: 'Handed out', tone: 'success' },
  DECLINED: { label: 'Declined', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'info' },
};

export function useCancelBorrowRequest() {
  return useMutation({
    mutationFn: (id: string) => api.cancelBorrowRequest(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.myRequests }),
  });
}

/** Why the student cannot send a request right now, or null if they can. */
export function useRequestBlock(): { reason: string | null; loading: boolean } {
  const loans = useQuery({ queryKey: qk.myLoans, queryFn: () => api.myLoans() });
  const requests = useQuery({ queryKey: qk.myRequests, queryFn: () => api.myBorrowRequests() });
  let reason: string | null = null;
  if (loans.data?.some((l) => l.status === 'OPEN')) {
    reason = 'Return the items you have borrowed before requesting more.';
  } else if (requests.data?.some((r) => r.status === 'PENDING')) {
    reason = 'You already have a pending request. Pick it up at the lab counter, or cancel it in My items to make a new one.';
  }
  return { reason, loading: loans.isPending || requests.isPending };
}

/** Small Add / Added toggle for a catalog row. */
export function AddToRequestToggle({ type }: { type: ItemType }) {
  const c = useColors();
  const selected = useRequestBasket((s) => s.lines.some((l) => l.itemTypeId === type.id));
  const toggle = useRequestBasket((s) => s.toggle);
  // Nothing to add, but an item already selected can still be removed.
  if (type.availableQty === 0 && !selected) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={selected ? `Remove ${type.name} from request` : `Add ${type.name} to request`}
      accessibilityState={{ selected }}
      hitSlop={8}
      onPress={() => {
        feedback.tap();
        toggle(type);
      }}
      style={{
        paddingHorizontal: space.md,
        paddingVertical: space.xs,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: c.primary,
        backgroundColor: selected ? c.primary : 'transparent',
      }}>
      <Text style={{ color: selected ? c.primaryText : c.primary, fontWeight: '600', fontSize: font.sm }}>
        {selected ? '✓ Added' : '+ Add'}
      </Text>
    </Pressable>
  );
}

/** Bottom bar on the Availability list once something is selected. */
export function RequestBar() {
  const c = useColors();
  const count = useRequestBasket((s) => s.lines.length);
  if (count === 0) return null;
  return (
    <View style={{ padding: space.lg, paddingTop: space.sm, borderTopWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
      <Button
        title={`Review request · ${count} ${count === 1 ? 'item' : 'items'}`}
        onPress={() => router.push('/availability/review')}
      />
    </View>
  );
}

/** "Borrow" card on the student item screen: add this item to (or remove it from) the request. */
export function BorrowRequestCard({ type }: { type: ItemType }) {
  const selected = useRequestBasket((s) => s.lines.some((l) => l.itemTypeId === type.id));
  const count = useRequestBasket((s) => s.lines.length);
  const toggle = useRequestBasket((s) => s.toggle);

  return (
    <Card style={{ gap: space.md }}>
      <Text variant="heading">Borrow</Text>
      {type.availableQty === 0 && !selected ? (
        <Text variant="muted">None available right now. Check back later.</Text>
      ) : (
        <Button
          title={selected ? 'Remove from request' : 'Add to request'}
          variant={selected ? 'secondary' : 'primary'}
          onPress={() => {
            feedback.tap();
            toggle(type);
          }}
        />
      )}
      {count > 0 ? (
        <Button
          title={`Review request · ${count} ${count === 1 ? 'item' : 'items'}`}
          variant="ghost"
          onPress={() => router.push('/availability/review')}
        />
      ) : (
        <Text variant="small">Add everything you need, set quantities, then send one request.</Text>
      )}
    </Card>
  );
}
