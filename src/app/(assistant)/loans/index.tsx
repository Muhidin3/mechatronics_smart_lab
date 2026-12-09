import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import { api } from '@/api';
import { LoanCard } from '@/components/LoanCard';
import { QueryStatus } from '@/components/QueryStatus';
import { EmptyState, Loading, Screen, Text } from '@/components/ui';
import { qk } from '@/lib/query';
import { radius, space, useColors } from '@/theme';

export default function LoansScreen() {
  const c = useColors();
  const [overdueOnly, setOverdueOnly] = useState(false);
  const loans = useQuery({ queryKey: qk.loans(overdueOnly), queryFn: () => api.listLoans({ overdueOnly }) });

  const filter = (value: boolean, label: string) => (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: overdueOnly === value }}
      onPress={() => setOverdueOnly(value)}
      style={{
        flex: 1,
        alignItems: 'center',
        paddingVertical: space.sm,
        borderRadius: radius.md,
        backgroundColor: overdueOnly === value ? c.surface : 'transparent',
      }}>
      <Text style={{ fontWeight: overdueOnly === value ? '700' : '400' }}>{label}</Text>
    </Pressable>
  );

  return (
    <Screen padded={false}>
      <View style={{ flexDirection: 'row', margin: space.lg, marginBottom: 0, padding: space.xs, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
        {filter(false, 'All open')}
        {filter(true, 'Overdue')}
      </View>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>
        <QueryStatus query={loans} />
      </View>
      {loans.isPending && !loans.error ? (
        <Loading />
      ) : (
        <FlatList
          data={loans.data ?? []}
          keyExtractor={(l) => l.id}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          refreshControl={<RefreshControl refreshing={loans.isRefetching} onRefresh={() => void loans.refetch()} />}
          ListEmptyComponent={
            loans.data ? <EmptyState title={overdueOnly ? 'No overdue loans' : 'No open loans'} /> : undefined
          }
          renderItem={({ item }) => <LoanCard loan={item} showStudent />}
        />
      )}
    </Screen>
  );
}
