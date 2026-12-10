import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { api } from '@/api';
import { Badge, Button, Card, Row, Text } from '@/components/ui';
import { qtyInCart, useCart } from '@/features/checkout/cart-store';
import { feedback } from '@/lib/feedback';
import { qk } from '@/lib/query';
import { space } from '@/theme';

/**
 * On the checkout screen: what the student asked for in the app, ticked off as items go into
 * the cart. Small items can be added from here; labelled items still have to be scanned.
 */
export function RequestChecklist() {
  const request = useCart((s) => s.request);
  const items = useCart((s) => s.items);
  const bulk = useCart((s) => s.bulk);
  const setBulkQty = useCart((s) => s.setBulkQty);
  const types = useQuery({ queryKey: qk.itemTypes(), queryFn: () => api.listItemTypes({}) });

  if (!request) return null;
  const typeById = new Map((types.data ?? []).map((t) => [t.id, t]));
  const done = request.lines.every((l) => qtyInCart({ items, bulk }, l.itemTypeId) >= l.qty);

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="heading">Requested in the app</Text>
        <Badge label={done ? 'All in cart' : 'To hand out'} tone={done ? 'success' : 'warning'} />
      </Row>
      <Text variant="small">You can still change what you hand out.</Text>
      <View style={{ gap: space.sm, marginTop: space.xs }}>
        {request.lines.map((l) => {
          const type = typeById.get(l.itemTypeId);
          const inCart = qtyInCart({ items, bulk }, l.itemTypeId);
          const complete = inCart >= l.qty;
          const canAdd = !complete && type && !type.tracked && type.availableQty > 0;
          return (
            <Row key={l.itemTypeId} style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text>
                  {complete ? '✓ ' : ''}
                  {l.name} × {l.qty}
                </Text>
                <Text variant="small">
                  {complete
                    ? 'In cart'
                    : type?.tracked
                      ? `Scan ${l.qty - inCart} label${l.qty - inCart === 1 ? '' : 's'}`
                      : type && type.availableQty === 0
                        ? 'None in stock'
                        : `${inCart} in cart`}
                </Text>
              </View>
              {canAdd ? (
                <Button
                  title={`Add ${Math.min(l.qty, type.availableQty)}`}
                  variant="secondary"
                  style={{ minHeight: 36, paddingHorizontal: space.md }}
                  onPress={() => {
                    feedback.tap();
                    setBulkQty(type, Math.min(l.qty, type.availableQty));
                  }}
                />
              ) : null}
            </Row>
          );
        })}
      </View>
    </Card>
  );
}
