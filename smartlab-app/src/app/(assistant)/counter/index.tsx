import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { api } from '@/api';
import { Banner, Button, Card, Screen, Text } from '@/components/ui';
import { cartLineCount, useCart } from '@/features/checkout/cart-store';
import { qk } from '@/lib/query';
import { space } from '@/theme';

function Action({ title, subtitle, onPress }: { title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <Card>
        <Text variant="heading">{title}</Text>
        <Text variant="muted">{subtitle}</Text>
      </Card>
    </Pressable>
  );
}

export default function CounterHome() {
  const cart = useCart();
  const overdue = useQuery({ queryKey: qk.loans(true), queryFn: () => api.listLoans({ overdueOnly: true }) });
  const requests = useQuery({
    queryKey: qk.requests,
    queryFn: () => api.listBorrowRequests({ status: 'PENDING' }),
    refetchInterval: 30_000,
  });
  const pendingCount = requests.data?.length ?? 0;
  const unfinished = cart.student && cartLineCount(cart) > 0;

  return (
    <Screen scroll>
      {unfinished ? (
        <Banner tone="warning" title={`Unfinished checkout for ${cart.student!.fullName}`}>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
            <Button title="Continue" onPress={() => router.push('/counter/cart')} style={{ flex: 1 }} />
            <Button title="Discard" variant="secondary" onPress={cart.reset} style={{ flex: 1 }} />
          </View>
        </Banner>
      ) : null}

      {pendingCount > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/requests')}>
          <Banner tone="info" title={`${pendingCount} pending request${pendingCount === 1 ? '' : 's'}`}>
            <Text variant="small">Students asked for items in the app. Tap to see them.</Text>
          </Banner>
        </Pressable>
      ) : null}

      <Action title="Checkout" subtitle="Scan the student's ID card, then the items" onPress={() => router.push('/counter/checkout')} />
      <Action title="Return" subtitle="Scan the student's ID card, then the returned items" onPress={() => router.push('/counter/return')} />
      <Action title="Register student" subtitle="Link a new AAU ID card to a student and email" onPress={() => router.push('/counter/register')} />

      {overdue.data && overdue.data.length > 0 ? (
        <Pressable onPress={() => router.navigate('/loans')}>
          <Banner tone="danger" title={`${overdue.data.length} overdue loan${overdue.data.length === 1 ? '' : 's'}`}>
            <Text variant="small">Tap to see who has them.</Text>
          </Banner>
        </Pressable>
      ) : null}
    </Screen>
  );
}
