import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, errorMessage, isOverdue } from '@/api';
import { requestStatusBadge, useCancelBorrowRequest } from '@/components/BorrowRequestCard';
import { LoanCard } from '@/components/LoanCard';
import { QueryStatus } from '@/components/QueryStatus';
import { Badge, Banner, Button, Card, EmptyState, Loading, Row, Text } from '@/components/ui';
import { formatDateTime } from '@/lib/dates';
import { qk } from '@/lib/query';
import { space, useColors } from '@/theme';

export default function MyItemsScreen() {
  const c = useColors();
  const loans = useQuery({ queryKey: qk.myLoans, queryFn: () => api.myLoans() });
  const requests = useQuery({ queryKey: qk.myRequests, queryFn: () => api.myBorrowRequests() });
  const cancel = useCancelBorrowRequest();

  if (loans.isPending && !loans.error) return <Loading />;

  const current = loans.data?.find((l) => l.status === 'OPEN');
  const history = loans.data?.filter((l) => l.status === 'CLOSED') ?? [];
  // Pending requests first, then the five most recent others.
  const pending = requests.data?.filter((r) => r.status === 'PENDING') ?? [];
  const pastRequests = (requests.data?.filter((r) => r.status !== 'PENDING') ?? []).slice(0, 5);
  const shownRequests = [...pending, ...pastRequests];
  const refreshing = loans.isRefetching || requests.isRefetching;

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.md }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void Promise.all([loans.refetch(), requests.refetch()])}
          />
        }>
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
          <>
            <EmptyState title="You have nothing borrowed" hint="Pick what you need, then collect it at the lab counter." />
            <Button title="Request to borrow" onPress={() => router.navigate('/availability')} />
          </>
        ) : null}

        {shownRequests.length > 0 ? (
          <>
            <Text variant="heading" style={{ marginTop: space.md }}>
              Requests
            </Text>
            {pending.length > 0 ? (
              <Text variant="small">Show your ID card at the lab counter to pick up your pending request.</Text>
            ) : null}
            {cancel.error ? (
              <Banner tone="danger" title="Could not cancel">
                <Text variant="small">{errorMessage(cancel.error)}</Text>
              </Banner>
            ) : null}
            {shownRequests.map((r) => (
              <Card key={r.id} style={{ paddingVertical: space.md }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="small" style={{ flex: 1 }}>
                    Requested {formatDateTime(r.createdAt)}
                  </Text>
                  <Badge label={requestStatusBadge[r.status].label} tone={requestStatusBadge[r.status].tone} />
                </Row>
                <View style={{ gap: space.xs }}>
                  {r.lines.map((l) => (
                    <Row key={l.itemTypeId} style={{ justifyContent: 'space-between' }}>
                      <Text style={{ flex: 1 }}>{l.name}</Text>
                      <Text variant="muted">× {l.qty}</Text>
                    </Row>
                  ))}
                </View>
                {r.status === 'DECLINED' && r.note ? <Text variant="small">Lab: {r.note}</Text> : null}
                {r.status === 'PENDING' ? (
                  <Button
                    title="Cancel request"
                    variant="ghost"
                    loading={cancel.isPending && cancel.variables === r.id}
                    disabled={cancel.isPending}
                    onPress={() => cancel.mutate(r.id)}
                  />
                ) : null}
              </Card>
            ))}
          </>
        ) : null}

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
