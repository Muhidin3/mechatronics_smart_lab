import { router, useLocalSearchParams } from 'expo-router';
import { searchTerms } from '@/lib/search';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';

import { api } from '@/api';
import { LoanCard } from '@/components/LoanCard';
import { QueryStatus } from '@/components/QueryStatus';
import { EmptyState, Loading, Screen, Segmented, TextField } from '@/components/ui';
import { qk } from '@/lib/query';
import { space } from '@/theme';

export default function LoansScreen() {
  const { filter: scope } = useLocalSearchParams<{ filter?: string }>();
  const overdueOnly = scope === 'overdue';
  const loans = useQuery({ queryKey: qk.loans(overdueOnly), queryFn: () => api.listLoans({ overdueOnly }) });

  const [search, setSearch] = useState('');
  const match = searchTerms(search);
  const results = loans.data?.filter((loan) => match(
    loan.student.fullName, loan.student.fileNumber,
    ...loan.lines.flatMap((line) => [line.name, line.assetTag]),
  ));

  return (
    <Screen padded={false}>
      <View style={{ padding: space.lg, paddingBottom: space.sm }}>
        <Segmented
          value={overdueOnly ? 'overdue' : 'all'}
          onChange={(filter) => router.setParams({ filter })}
          options={[{ value: 'all', label: 'All open' }, { value: 'overdue', label: 'Overdue' }]}
        />
      </View>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>
        <TextField search label="Find a loan" placeholder="Student, ID, item or asset tag"
          value={search} onChangeText={setSearch} />
        <QueryStatus query={loans} />
      </View>
      {loans.isPending && !loans.error ? (
        <Loading />
      ) : (
        <FlatList
          keyboardShouldPersistTaps="handled"
          data={results ?? []}
          keyExtractor={(l) => l.id}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          refreshControl={<RefreshControl refreshing={loans.isRefetching} onRefresh={() => void loans.refetch()} />}
          ListEmptyComponent={
            loans.data ? <EmptyState title={search.trim() ? 'No matching loans' : overdueOnly ? 'No overdue loans' : 'No open loans'} /> : undefined
          }
          renderItem={({ item }) => <LoanCard loan={item} showStudent />}
        />
      )}
    </Screen>
  );
}
