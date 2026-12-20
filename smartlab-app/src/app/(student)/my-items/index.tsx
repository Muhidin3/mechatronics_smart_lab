import { router } from 'expo-router';
import { ActionRow } from '@/components/Brand';
import { useQuery } from '@tanstack/react-query';
import { RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, isOverdue } from '@/api';
import { LoanCard } from '@/components/LoanCard';
import { QueryStatus } from '@/components/QueryStatus';
import { Banner, Button, Card, EmptyState, Loading, Text } from '@/components/ui';
import { qk } from '@/lib/query';
import { space, useColors } from '@/theme';

export default function MyItemsScreen() {
  const c = useColors();
  const loans = useQuery({ queryKey: qk.myLoans, queryFn: () => api.myLoans() });

  if (loans.isPending && !loans.error) return <Loading />;

  const current = loans.data?.find((l) => l.status === 'OPEN');
  const history = loans.data?.filter((l) => l.status === 'CLOSED') ?? [];

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg, width: '100%', maxWidth: 680, alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={loans.isRefetching} onRefresh={() => void loans.refetch()} />}>
        <QueryStatus query={loans} />

        {current ? (
          <>
            {isOverdue(current) ? (
              <Banner tone="danger" title="Your items are overdue">
                <Text variant="small">Please return them to the lab. You cannot borrow again until you do.</Text>
              </Banner>
            ) : null}
            <Text variant="heading">Borrowed now</Text>
            <LoanCard loan={current} />
          </>
        ) : loans.data ? (
          <Card>
            <EmptyState title="No active loans" hint="Find equipment for your next lab session" />
            <Button title="Browse equipment" onPress={() => router.navigate('/availability')} />
          </Card>
        ) : null}

        <ActionRow title="Lab requests" icon="documents-outline" subtitle="Start or track a project request"
          onPress={() => router.navigate('/requests')} />
        {history.length > 0 ? (
          <>
            <Text variant="heading" style={{ marginTop: space.md }}>
              History
            </Text>
            {history.map((l) => (
              <LoanCard key={l.id} loan={l} />
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
