import { useState } from 'react';
import { ActionRow } from '@/components/Brand';
import { OverdueRow } from '@/components/OverdueRow';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { api } from '@/api';
import { Banner, Button, Screen, Text } from '@/components/ui';
import { cartLineCount, useCart } from '@/features/checkout/cart-store';
import { qk } from '@/lib/query';
import { space } from '@/theme';

export default function CounterHome() {
  const [discarding, setDiscarding] = useState(false);
  const cart = useCart();
  const overdue = useQuery({ queryKey: qk.loans(true), queryFn: () => api.listLoans({ overdueOnly: true }) });
  const unfinished = cart.student && cartLineCount(cart) > 0;

  return (
    <Screen scroll>
      <OverdueRow count={overdue.data?.length} failed={!!overdue.error}
        onPress={() => router.navigate({ pathname: '/loans', params: { filter: 'overdue' } })} />
      <Text variant="heading">Equipment lending</Text>
      {unfinished ? (
        <Banner tone="warning" title={`Unfinished checkout for ${cart.student!.fullName}`}>
          {discarding && <Text>Remove all items from this checkout?</Text>}
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
            <Button title={discarding ? 'Keep cart' : 'Continue'}
              onPress={() => discarding ? setDiscarding(false) : router.push('/counter/cart')} style={{ flex: 1 }} />
            <Button title={discarding ? 'Discard cart' : 'Discard'} variant={discarding ? 'danger' : 'secondary'}
              onPress={() => {
                if (discarding) cart.reset();
                setDiscarding(!discarding);
              }} style={{ flex: 1 }} />
          </View>
        </Banner>
      ) : null}

      {!unfinished && <ActionRow primary icon="scan-outline"
        title="Checkout"
        subtitle="Scan a student ID and issue equipment"
        onPress={() => router.push('/counter/checkout')}
      />}
      <ActionRow icon="return-down-back-outline" title="Return" subtitle="Check equipment back in" onPress={() => router.push('/counter/return')} />
      <Text variant="heading">Students and projects</Text>
      <ActionRow icon="person-add-outline"
        title="Register student"
        subtitle="Link an AAU ID to a student account"
        onPress={() => router.push('/counter/register')}
      />

      <ActionRow icon="documents-outline" title="Review requests" subtitle="Check teams and equipment lists"
        onPress={() => router.navigate('/reviews')} />
    </Screen>
  );
}
