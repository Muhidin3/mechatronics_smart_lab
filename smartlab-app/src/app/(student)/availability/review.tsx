import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, errorMessage, isApiError } from '@/api';
import { useRequestBlock } from '@/components/BorrowRequestCard';
import { QueryStatus } from '@/components/QueryStatus';
import { Banner, Button, Card, EmptyState, Row, Stepper, Text } from '@/components/ui';
import { buildRequestInput, useRequestBasket } from '@/features/request/request-store';
import { feedback } from '@/lib/feedback';
import { qk, queryClient } from '@/lib/query';
import { space, useColors } from '@/theme';

/** Review the selected items, set quantities, then send them as one request. */
export default function ReviewRequestScreen() {
  const c = useColors();
  const lines = useRequestBasket((s) => s.lines);
  const idempotencyKey = useRequestBasket((s) => s.idempotencyKey);
  const setQty = useRequestBasket((s) => s.setQty);
  const remove = useRequestBasket((s) => s.remove);
  const reset = useRequestBasket((s) => s.reset);
  const block = useRequestBlock();

  // Live stock, so quantities are capped at what the lab has now.
  const types = useQuery({ queryKey: qk.itemTypes(), queryFn: () => api.listItemTypes({}) });
  const available = useMemo(() => new Map((types.data ?? []).map((t) => [t.id, t.availableQty])), [types.data]);
  const input = buildRequestInput(lines, available);
  const soldOut = lines.filter((l) => available.get(l.itemTypeId) === 0);
  const pieces = input.lines.reduce((sum, l) => sum + l.qty, 0);

  const send = useMutation({
    mutationFn: () => api.createBorrowRequest(input, idempotencyKey),
    onSuccess: async () => {
      feedback.success();
      reset();
      await queryClient.invalidateQueries({ queryKey: qk.myRequests });
      router.dismissAll();
      router.navigate('/my-items');
    },
    onError: () => {
      feedback.error();
      // Someone else may have taken the last ones; show fresh counts.
      void types.refetch();
    },
  });

  if (lines.length === 0) {
    return (
      <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
        <EmptyState title="Nothing selected" hint="Tap + Add next to the items you need." />
        <View style={{ paddingHorizontal: space.lg }}>
          <Button title="Browse items" variant="secondary" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
        <QueryStatus query={types} />
        {block.reason ? (
          <Banner tone="warning" title="You cannot send a request now">
            <Text variant="small">{block.reason}</Text>
          </Banner>
        ) : null}

        {lines.map((l) => {
          const avail = available.get(l.itemTypeId);
          const max = Math.max(1, avail ?? l.qty);
          return (
            <Card key={l.itemTypeId} style={{ paddingVertical: space.md }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Text>{l.name}</Text>
                  <Text variant="small">
                    {l.category}
                    {avail === undefined ? '' : ` · ${avail} available`}
                  </Text>
                </View>
                <Button title="Remove" variant="ghost" onPress={() => remove(l.itemTypeId)} style={{ minHeight: 32, paddingHorizontal: space.sm }} />
              </Row>
              {avail === 0 ? (
                <Text variant="small" style={{ color: c.danger }}>
                  None available any more. Remove it to send the rest.
                </Text>
              ) : (
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="muted">Quantity</Text>
                  <Stepper value={Math.min(l.qty, max)} min={1} max={max} onChange={(q) => setQty(l.itemTypeId, q)} />
                </Row>
              )}
            </Card>
          );
        })}

        <Card>
          <Text variant="heading">Summary</Text>
          <Text variant="muted">
            {lines.length} {lines.length === 1 ? 'item' : 'items'} · {pieces} {pieces === 1 ? 'piece' : 'pieces'} in total
          </Text>
          <Text variant="small">
            A request does not hold the items for you. Show your ID card at the lab counter and the lab assistant hands
            them out and sets the due time.
          </Text>
        </Card>

        {send.error ? (
          <Banner tone="danger" title="Could not send request">
            <Text variant="small">
              {isApiError(send.error, 'STUDENT_HAS_OPEN_LOAN')
                ? 'Return the items you have borrowed before requesting more.'
                : errorMessage(send.error)}
            </Text>
          </Banner>
        ) : null}

        <Button
          title="Request"
          loading={send.isPending}
          disabled={!!block.reason || block.loading || soldOut.length > 0 || !types.data}
          onPress={() => send.mutate()}
        />
        <Button title="Add more items" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}
