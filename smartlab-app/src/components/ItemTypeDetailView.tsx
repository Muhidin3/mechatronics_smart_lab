import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, isOverdue, ItemStatus, ItemTypeDetail } from '@/api';
import { availabilityBadge } from '@/components/CatalogList';
import { QueryStatus } from '@/components/QueryStatus';
import { Badge, Card, Loading, Row, Text } from '@/components/ui';
import { dueRelative, formatDue } from '@/lib/dates';
import { qk } from '@/lib/query';
import { space, useColors } from '@/theme';

const statusBadge: Record<ItemStatus, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' }> = {
  AVAILABLE: { label: 'Available', tone: 'success' },
  ON_LOAN: { label: 'On loan', tone: 'warning' },
  DAMAGED: { label: 'Damaged', tone: 'danger' },
  RETIRED: { label: 'Retired', tone: 'info' },
};

/**
 * One item type: counts, each labelled unit and its status, and (staff only) who holds it.
 * `showHolders` is only a display switch; the server never sends holders to students.
 * `actions` renders extra controls (such as the student's borrow request) under the summary.
 */
export function ItemTypeDetailView({
  id,
  showHolders,
  actions,
}: {
  id: string | undefined;
  showHolders: boolean;
  actions?: (type: ItemTypeDetail) => ReactNode;
}) {
  const c = useColors();
  const detail = useQuery({
    queryKey: qk.itemType(id ?? ''),
    queryFn: () => api.getItemType(id!),
    enabled: !!id,
  });
  const t = detail.data;

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: t?.name ?? 'Item' }} />
      {!id ? (
        <View style={{ padding: space.lg }}>
          <Text variant="muted">No item selected.</Text>
        </View>
      ) : detail.isPending && !detail.error ? (
        <Loading />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          refreshControl={<RefreshControl refreshing={detail.isRefetching} onRefresh={() => void detail.refetch()} />}>
          <QueryStatus query={detail} />
          {t ? (
            <>
              <Card>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="heading">{t.name}</Text>
                    <Text variant="small">{t.category}</Text>
                  </View>
                  {availabilityBadge(t)}
                </Row>
                <Text variant="muted">
                  {t.availableQty} of {t.totalQty} available
                  {t.tracked ? ' · each unit has a QR label' : ' · lent by quantity'}
                </Text>
              </Card>

              {actions?.(t)}

              {showHolders ? (
                <>
                  <Text variant="heading">Borrowed by</Text>
                  {t.holders.length === 0 ? <Text variant="muted">Nobody has this item right now.</Text> : null}
                  {t.holders.map((h) => {
                    const overdue = isOverdue({ dueAt: h.dueAt, status: 'OPEN' });
                    return (
                      <Card key={`${h.loanId}-${h.assetTag ?? 'qty'}`} style={{ paddingVertical: space.md }}>
                        <Row style={{ justifyContent: 'space-between' }}>
                          <View style={{ flex: 1 }}>
                            <Text>{h.fullName}</Text>
                            <Text variant="small">
                              {h.fileNumber} · {h.assetTag ?? `× ${h.qty}`}
                            </Text>
                          </View>
                          <Badge label={overdue ? 'Overdue' : 'On loan'} tone={overdue ? 'danger' : 'warning'} />
                        </Row>
                        <Text variant="small">
                          Due {formatDue(h.dueAt)} · {dueRelative(h.dueAt)}
                        </Text>
                      </Card>
                    );
                  })}
                </>
              ) : null}

              {t.tracked && t.units.length > 0 ? (
                <>
                  <Text variant="heading">Units</Text>
                  <Card style={{ gap: space.xs }}>
                    {t.units.map((u) => (
                      <Row key={u.id} style={{ justifyContent: 'space-between' }}>
                        <Text>{u.assetTag}</Text>
                        <Badge label={statusBadge[u.status].label} tone={statusBadge[u.status].tone} />
                      </Row>
                    ))}
                  </Card>
                </>
              ) : null}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
