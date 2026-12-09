import { useMutation } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { api, errorMessage, isApiError } from '@/api';
import { Banner, Button, Card, Row, Screen, Text } from '@/components/ui';
import { buildLoanInput, cartLineCount, useCart } from '@/features/checkout/cart-store';
import { duePresets, formatDue } from '@/lib/dates';
import { feedback } from '@/lib/feedback';
import { invalidateLending } from '@/lib/query';
import { radius, space, useColors } from '@/theme';

export default function ConfirmCheckout() {
  const c = useColors();
  const cart = useCart();
  const [presets] = useState(() => duePresets());
  const [dueId, setDueId] = useState(presets[0].id);
  const due = presets.find((p) => p.id === dueId)!.date;

  const submit = useMutation({
    // The idempotency key stays the same for retries, so the server never creates two loans.
    mutationFn: () => api.createLoan(buildLoanInput(cart, due), cart.idempotencyKey),
    onSuccess: (loan) => {
      feedback.success();
      useCart.getState().rememberRecentSmall();
      invalidateLending();
      // The cart is cleared on the Done screen; clearing it here would redirect this screen mid-transition.
      router.replace({
        pathname: '/counter/done',
        params: { kind: 'checkout', name: loan.student.fullName, lines: String(loan.lines.length), due: loan.dueAt },
      });
    },
    onError: () => feedback.error(),
  });

  if (!cart.student || cartLineCount(cart) === 0) return <Redirect href="/counter/cart" />;

  // An item became unavailable between scanning and confirming: go back and fix the list.
  const stale = isApiError(submit.error, 'ITEM_NOT_AVAILABLE') || isApiError(submit.error, 'INSUFFICIENT_STOCK');

  return (
    <Screen scroll>
      <Card>
        <Text variant="small">Borrower</Text>
        <Text variant="heading">{cart.student.fullName}</Text>
        <Text variant="muted">{cart.student.email}</Text>
      </Card>

      <Card>
        <Text variant="heading">Items</Text>
        {cart.items.map((i) => (
          <Text key={i.id}>
            {i.typeName} · {i.assetTag}
          </Text>
        ))}
        {cart.bulk.map((b) => (
          <Text key={b.itemTypeId}>
            {b.name} × {b.qty}
          </Text>
        ))}
      </Card>

      <Text variant="heading">Due</Text>
      <Row style={{ flexWrap: 'wrap' }}>
        {presets.map((p) => {
          const selected = p.id === dueId;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setDueId(p.id)}
              style={{
                paddingHorizontal: space.md,
                paddingVertical: space.sm,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: selected ? c.primary : c.border,
                backgroundColor: selected ? c.primary : c.surface,
              }}>
              <Text style={{ color: selected ? c.primaryText : c.text, fontWeight: '600' }}>{p.label}</Text>
            </Pressable>
          );
        })}
      </Row>
      <Text variant="muted">Return by {formatDue(due)}</Text>

      {submit.error ? (
        <Banner tone="danger" title={errorMessage(submit.error)}>
          {stale ? <Button title="Back to items" variant="secondary" onPress={() => router.back()} /> : null}
        </Banner>
      ) : null}

      <View style={{ gap: space.sm, marginTop: space.sm }}>
        <Button
          title={submit.error && !stale ? 'Retry' : 'Confirm checkout'}
          onPress={() => submit.mutate()}
          loading={submit.isPending}
        />
        <Button title="Back" variant="ghost" onPress={() => router.back()} disabled={submit.isPending} />
      </View>
    </Screen>
  );
}
