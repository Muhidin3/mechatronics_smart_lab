import { searchTerms } from '@/lib/search';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { api, ItemType } from '@/api';
import { QueryStatus } from '@/components/QueryStatus';
import { Button, Card, Chip, EmptyState, Loading, Row, Screen, Text, TextField } from '@/components/ui';
import { qk } from '@/lib/query';
import { space, useColors } from '@/theme';

function Availability({ type: t }: { type: ItemType }) {
  const c = useColors();
  const none = t.availableQty === 0;
  const low = t.tracked ? t.availableQty <= 1 : t.availableQty < Math.max(5, t.totalQty * 0.1);
  const color = none ? c.danger : low ? c.warning : undefined;
  return (
    <View style={{ alignItems: 'flex-end', gap: space.xs }}>
      <Text style={[{ fontWeight: '500', fontVariant: ['tabular-nums'] }, color ? { color } : null]}>
        {t.availableQty} of {t.totalQty}
      </Text>
      <Text variant="small" style={color ? { color } : null}>{none ? 'none left' : low ? 'low stock' : 'available'}</Text>
    </View>
  );
}

/**
 * Searchable list of item types with live availability. Used by the Items tab and student Availability tab.
 * `detailPath` is the route of the detail screen in the current tab.
 */
export function CatalogList({ detailPath }: { detailPath: '/items/[id]' | '/availability/[id]' }) {
  const c = useColors();
  const [search, setSearch] = useState('');
  const [inStock, setInStock] = useState(false);
  const [category, setCategory] = useState<string | undefined>();

  // Fetch everything once and filter on the phone: the lab catalog is small.
  const types = useQuery({ queryKey: qk.itemTypes(), queryFn: () => api.listItemTypes({}) });

  const categories = useMemo(
    () => Array.from(new Set((types.data ?? []).map((t) => t.category))).sort(),
    [types.data],
  );
  const shown = useMemo(() => {
    const matches = searchTerms(search);
    return (types.data ?? []).filter(
      (t) => matches(t.name, t.category) && (!inStock || t.availableQty > 0) && (!category || t.category === category),
    );
  }, [types.data, search, category, inStock]);

  return (
    <Screen padded={false}>
      <View style={{ padding: space.lg, paddingBottom: space.sm, gap: space.sm }}>
        <TextField
          search
          label="Find equipment"
          placeholder="Name or category"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          <Chip label="All" selected={!category} onPress={() => setCategory(undefined)} />
          {categories.map((cat) => (
            <Chip key={cat} label={cat} selected={category === cat} onPress={() => setCategory(cat)} />
          ))}
        </ScrollView>
        {types.data && (
          <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Text variant="small" accessibilityLiveRegion="polite">
              {shown.length} of {types.data.length} types
            </Text>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: inStock }}
              onPress={() => setInStock(!inStock)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Ionicons name={inStock ? 'checkbox' : 'square-outline'} size={20} color={inStock ? c.primary : c.textMuted} />
              <Text style={{ fontWeight: '500' }}>In stock only</Text>
            </Pressable>
          </Row>
        )}
        <QueryStatus query={types} />
      </View>
      {types.isPending && !types.error ? (
        <Loading />
      ) : types.data ? (
        <FlatList
          data={shown}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: space.lg, paddingTop: space.sm, gap: space.sm }}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={types.isRefetching} onRefresh={() => void types.refetch()} />
          }
          ListEmptyComponent={types.data.length ? (
            <Card>
              <EmptyState title="No matching equipment" hint="Try another name or remove filters" />
              <Button title="Reset search and filters" variant="secondary" onPress={() => {
                setSearch('');
                setCategory(undefined);
                setInStock(false);
              }} />
            </Card>
          ) : <EmptyState title="No equipment listed yet" />}
          renderItem={({ item: t }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t.name}, ${t.availableQty} available`}
              onPress={() => router.push({ pathname: detailPath, params: { id: t.id } })}
              style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
            >
              <Card style={{ paddingVertical: space.md }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1, gap: space.xs }}>
                    <Text style={{ fontWeight: '500' }}>{t.name}</Text>
                    <Text variant="small">
                      {t.category}{t.tracked ? '' : ' · lent by quantity'}
                    </Text>
                  </View>
                  <Availability type={t} />
                  <Ionicons name="chevron-forward" color={c.textMuted} size={20} />
                </Row>
              </Card>
            </Pressable>
          )}
        />
      ) : (
        <View style={{ padding: space.lg }}>
          <Button title="Try again" variant="secondary" onPress={() => void types.refetch()} />
        </View>
      )}
    </Screen>
  );
}
