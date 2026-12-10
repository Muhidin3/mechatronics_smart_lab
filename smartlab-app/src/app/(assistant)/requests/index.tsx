import { useMutation, useQuery } from '@tanstack/react-query';
import { formatDistanceStrict } from 'date-fns';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';

import { api, errorMessage, ItemType, StaffBorrowRequest } from '@/api';
import { QueryStatus } from '@/components/QueryStatus';
import { Badge, Banner, Button, Card, EmptyState, Loading, Row, Screen, Text, TextField } from '@/components/ui';
import { feedback } from '@/lib/feedback';
import { qk, queryClient } from '@/lib/query';
import { space } from '@/theme';

/** Students' pending requests, oldest first. They are handed out at the counter by scanning the ID card. */
export default function RequestsScreen() {
  const requests = useQuery({
    queryKey: qk.requests,
    queryFn: () => api.listBorrowRequests({ status: 'PENDING' }),
    // New requests arrive while the assistant is at the counter.
    refetchInterval: 30_000,
  });
  const types = useQuery({ queryKey: qk.itemTypes(), queryFn: () => api.listItemTypes({}) });
  const typeById = new Map((types.data ?? []).map((t) => [t.id, t]));

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>
        <QueryStatus query={requests} />
      </View>
      {requests.isPending && !requests.error ? (
        <Loading />
      ) : (
        <FlatList
          data={requests.data ?? []}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          refreshControl={
            <RefreshControl
              refreshing={requests.isRefetching}
              onRefresh={() => void Promise.all([requests.refetch(), types.refetch()])}
            />
          }
          ListHeaderComponent={
            requests.data && requests.data.length > 0 ? (
              <Text variant="small">When the student comes to the counter, scan their ID card at Checkout to hand it out.</Text>
            ) : undefined
          }
          ListEmptyComponent={
            requests.data ? <EmptyState title="No pending requests" hint="Requests students send from the app show up here." /> : undefined
          }
          renderItem={({ item }) => <RequestCard request={item} typeById={typeById} />}
        />
      )}
    </Screen>
  );
}

function RequestCard({ request: r, typeById }: { request: StaffBorrowRequest; typeById: Map<string, ItemType> }) {
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState('');
  const decline = useMutation({
    mutationFn: () => api.declineBorrowRequest(r.id, note),
    onSuccess: () => {
      feedback.success();
      return queryClient.invalidateQueries({ queryKey: qk.requests });
    },
    onError: () => feedback.error(),
  });

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Text variant="heading">{r.student.fullName}</Text>
          <Text variant="small">
            {r.student.fileNumber} · {formatDistanceStrict(new Date(r.createdAt), new Date(), { addSuffix: true })}
          </Text>
        </View>
        <Badge label="Pending" tone="warning" />
      </Row>

      <View style={{ gap: space.xs, marginTop: space.xs }}>
        {r.lines.map((l) => {
          const avail = typeById.get(l.itemTypeId)?.availableQty;
          const short = avail !== undefined && avail < l.qty;
          return (
            <Row key={l.itemTypeId} style={{ justifyContent: 'space-between' }}>
              <Text style={{ flex: 1 }}>
                {l.name} × {l.qty}
              </Text>
              {avail === undefined ? null : (
                <Badge label={short ? `Only ${avail} left` : `${avail} available`} tone={short ? 'danger' : 'success'} />
              )}
            </Row>
          );
        })}
      </View>

      {decline.error ? <Banner tone="danger" title={errorMessage(decline.error)} /> : null}

      {declining ? (
        <View style={{ gap: space.sm, marginTop: space.xs }}>
          <TextField
            label="Reason for the student (optional)"
            placeholder="e.g. Not for course use"
            value={note}
            onChangeText={setNote}
            maxLength={300}
          />
          <Row>
            <Button title="Keep" variant="secondary" onPress={() => setDeclining(false)} style={{ flex: 1 }} />
            <Button
              title="Decline request"
              variant="danger"
              loading={decline.isPending}
              onPress={() => decline.mutate()}
              style={{ flex: 1 }}
            />
          </Row>
        </View>
      ) : (
        <Row style={{ marginTop: space.xs }}>
          <Button title="Decline" variant="secondary" onPress={() => setDeclining(true)} style={{ flex: 1 }} />
          <Button title="Go to checkout" onPress={() => router.navigate('/counter/checkout')} style={{ flex: 1 }} />
        </Row>
      )}
    </Card>
  );
}
