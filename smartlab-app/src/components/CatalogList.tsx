import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ReactNode, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { api, ItemType } from '@/api';
import { QueryStatus } from '@/components/QueryStatus';
import { Badge, Card, EmptyState, Loading, Row, Screen, Text, TextField } from '@/components/ui';
import { qk } from '@/lib/query';
import { radius, space, useColors } from '@/theme';

export function availabilityBadge(t: ItemType) {
  if (t.availableQty === 0) return <Badge label="None available" tone="danger" />;
  const low = t.tracked ? t.availableQty <= 1 : t.availableQty < Math.max(5, t.totalQty * 0.1);
  return <Badge label={`${t.availableQty} available`} tone={low ? 'warning' : 'success'} />;
}

/**
 * Searchable list of item types with live availability. Used by the Items tab and student Availability tab.
 * `detailPath` is the route of the detail screen in the current tab.
 * `accessory` renders a control at the end of each row; `header` and `footer` sit above and below the list.
 */
export function CatalogList({
  detailPath,
  accessory,
  header,
  footer,
}: {
  detailPath: '/items/[id]' | '/availability/[id]';
  accessory?: (type: ItemType) => ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
}) {
  const c = useColors();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | undefined>();

  // Fetch everything once and filter on the phone: the lab catalog is small.
  const types = useQuery({ queryKey: qk.itemTypes(), queryFn: () => api.listItemTypes({}) });

  const categories = useMemo(
    () => Array.from(new Set((types.data ?? []).map((t) => t.category))).sort(),
    [types.data],
  );
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (types.data ?? []).filter(
      (t) => (!q || t.name.toLowerCase().includes(q)) && (!category || t.category === category),
    );
  }, [types.data, search, category]);

  const chip = (label: string, value: string | undefined) => {
    const selected = category === value;
    return (
      <Pressable
        key={label}
        onPress={() => setCategory(value)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        style={{
          paddingHorizontal: space.md,
          paddingVertical: space.xs + 2,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: selected ? c.primary : c.border,
          backgroundColor: selected ? c.primary : c.surface,
        }}>
        <Text style={{ color: selected ? c.primaryText : c.text, fontWeight: '600' }}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <Screen padded={false}>
      <View style={{ padding: space.lg, paddingBottom: space.sm, gap: space.sm }}>
        <TextField label="Search" placeholder="Arduino, sensor, LED…" value={search} onChangeText={setSearch} autoCorrect={false} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {chip('All', undefined)}
          {categories.map((cat) => chip(cat, cat))}
        </ScrollView>
        <QueryStatus query={types} />
        {header}
      </View>
      {types.isPending && !types.error ? (
        <Loading />
      ) : types.data ? (
        <FlatList
          data={shown}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: space.lg, paddingTop: space.sm, gap: space.sm }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={types.isRefetching} onRefresh={() => void types.refetch()} />}
          ListEmptyComponent={<EmptyState title="Nothing matches" hint="Try another search or category." />}
          renderItem={({ item: t }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t.name}, ${t.availableQty} available`}
              onPress={() => router.push({ pathname: detailPath, params: { id: t.id } })}
              style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
              <Card style={{ paddingVertical: space.md }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text>{t.name}</Text>
                    <Text variant="small">
                      {t.category} · {t.totalQty} total{t.tracked ? '' : ' · lent by quantity'}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: space.xs }}>
                    {availabilityBadge(t)}
                    {accessory?.(t)}
                  </View>
                </Row>
              </Card>
            </Pressable>
          )}
        />
      ) : (
        <View style={{ padding: space.lg }}>
          <Text variant="muted" style={{ textAlign: 'center' }} onPress={() => void types.refetch()}>
            Tap to try again
          </Text>
        </View>
      )}
      {footer}
    </Screen>
  );
}
