import { searchTerms } from '@/lib/search';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';

import { api, errorMessage } from '@/api';
import { Badge, Banner, Button, Card, EmptyState, Loading, Row, Screen, Stepper, Text, TextField } from '@/components/ui';
import { sortByRecent, useCart } from '@/features/checkout/cart-store';
import { qk } from '@/lib/query';
import { space } from '@/theme';

/** Picker for small, unlabelled items (LEDs, jumper wires...) that are lent by quantity. */
export default function SmallItemsPicker() {
  const [search, setSearch] = useState('');
  const bulk = useCart((s) => s.bulk);
  const setBulkQty = useCart((s) => s.setBulkQty);
  const recent = useCart((s) => s.recentSmall);

  // Same cached catalog as the Items tab; filtered on the phone so typing does not reload the list.
  const types = useQuery({ queryKey: qk.itemTypes(), queryFn: () => api.listItemTypes({}) });
  const shown = useMemo(() => {
    const matches = searchTerms(search);
    const small = (types.data ?? []).filter((t) => !t.tracked && matches(t.name, t.category));
    return sortByRecent(small, recent);
  }, [types.data, search, recent]);

  const qtyOf = (id: string) => bulk.find((b) => b.itemTypeId === id)?.qty ?? 0;

  return (
    <Screen padded={false}>
      <View style={{ padding: space.lg, paddingBottom: 0 }}>
        <TextField search label="Search" placeholder="LED, jumper, resistor…" value={search} onChangeText={setSearch} autoCorrect={false} />
      </View>
      {types.isPending && !types.error ? (
        <Loading />
      ) : !types.data ? (
        <View style={{ padding: space.lg, gap: space.sm }}>
          <Banner tone="danger" title={errorMessage(types.error)} />
          <Button title="Try again" variant="secondary" onPress={() => void types.refetch()} />
        </View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: space.lg, gap: space.sm }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<EmptyState title="No small items found" />}
          renderItem={({ item: t }) => (
            <Card style={{ paddingVertical: space.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: space.xs }}>
                  <Text>{t.name}</Text>
                  {recent.includes(t.id) ? <Badge label="Recent" tone="info" /> : null}
                  <Text variant="small">
                    {t.availableQty} in stock · {t.category}
                  </Text>
                </View>
                <Stepper item={t.name} value={qtyOf(t.id)} max={t.availableQty} onChange={(q) => setBulkQty(t, q)} />
              </Row>
            </Card>
          )}
        />
      )}
      <View style={{ padding: space.lg }}>
        <Button title="Done" onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
