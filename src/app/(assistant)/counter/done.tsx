import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { Banner, Button, Screen, Text } from '@/components/ui';
import { useCart } from '@/features/checkout/cart-store';
import { formatDue } from '@/lib/dates';

type Params = { kind: 'checkout' | 'return'; name: string; lines?: string; due?: string; closed?: string };

export default function DoneScreen() {
  const p = useLocalSearchParams<Params>();

  useEffect(() => {
    if (p.kind === 'checkout') useCart.getState().reset();
  }, [p.kind]);

  const title =
    p.kind === 'checkout'
      ? `Checked out ${p.lines} item${p.lines === '1' ? '' : 's'} to ${p.name}`
      : p.closed === 'true'
        ? `All items returned by ${p.name}`
        : `Return recorded for ${p.name}`;

  return (
    <Screen>
      <Banner tone={p.kind === 'return' && p.closed !== 'true' ? 'warning' : 'success'} title={title}>
        {p.kind === 'checkout' && p.due ? <Text>Due {formatDue(p.due)}</Text> : null}
        {p.kind === 'return' && p.closed !== 'true' ? (
          <Text>Some items are still out, so the student cannot borrow yet.</Text>
        ) : null}
        <Text variant="small">A confirmation email is sent to the student.</Text>
      </Banner>
      <Button title="Next student" onPress={() => router.dismissTo('/counter')} />
    </Screen>
  );
}
