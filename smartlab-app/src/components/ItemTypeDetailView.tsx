import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, isOverdue, ItemStatus, ItemTypeDetail, ItemUnit } from '@/api';
import { QueryStatus } from '@/components/QueryStatus';
import { Badge, Card, Loading, Row, Tag, Text } from '@/components/ui';
import { dueRelative, formatDue } from '@/lib/dates';
import { qk } from '@/lib/query';
import { mono, radius, space, useColors } from '@/theme';

const statusLabel: Record<ItemStatus, string> = {
  AVAILABLE: 'Available',
  ON_LOAN: 'On loan',
  DAMAGED: 'Damaged',
  RETIRED: 'Retired',
};

function Unit({ unit }: { unit: ItemUnit }) {
  const c = useColors();
  const look = {
    AVAILABLE: { color: c.success, background: c.surface, border: c.inputBorder, style: 'solid' as const },
    ON_LOAN: { color: c.warning, background: 'transparent', border: c.inputBorder, style: 'dashed' as const },
    DAMAGED: { color: c.danger, background: c.dangerBg, border: c.danger, style: 'solid' as const },
    RETIRED: { color: c.textMuted, background: c.surfaceAlt, border: c.surfaceAlt, style: 'solid' as const },
  }[unit.status];
  return (
    <View
      accessible
      accessibilityLabel={`${unit.assetTag}, ${statusLabel[unit.status]}`}
      style={{
        flexBasis: '45%', flexGrow: 1, gap: space.xs, padding: space.md, borderRadius: radius.sm,
        borderWidth: 1, borderStyle: look.style, borderColor: look.border, backgroundColor: look.background,
      }}
    >
      <Text style={{ fontFamily: mono }}>{unit.assetTag}</Text>
      <Text variant="small" style={{ color: look.color }}>{statusLabel[unit.status]}</Text>
    </View>
  );
}

function Stock({ type: t }: { type: ItemTypeDetail }) {
  const c = useColors();
  const showUnits = t.tracked && t.units.length > 0;
  return (
    <Card style={{ gap: space.lg }}>
      <View style={{ gap: space.xs }}>
        <Text variant="small">{t.category}</Text>
        <Text variant="title" style={{ fontVariant: ['tabular-nums'] }}>{t.availableQty} of {t.totalQty}</Text>
        <Text variant="muted">{t.tracked ? 'Available · QR tracked' : 'Available · lent by quantity'}</Text>
      </View>
      {showUnits ? (
        <View style={{ gap: space.md }}>
          <Text variant="heading">Units</Text>
          <Row style={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
            {t.units.map((unit) => <Unit key={unit.id} unit={unit} />)}
            {t.units.length % 2 === 1 ? <View style={{ flexBasis: '45%', flexGrow: 1, paddingHorizontal: space.md + 1 }} /> : null}
          </Row>
        </View>
      ) : t.totalQty > 0 ? (
        <View style={{ height: space.sm, borderRadius: space.xs, overflow: 'hidden', flexDirection: 'row', backgroundColor: c.surfaceAlt }}>
          <View style={{ flex: t.availableQty, backgroundColor: c.primary }} />
          <View style={{ flex: t.totalQty - t.availableQty }} />
        </View>
      ) : null}
    </Card>
  );
}

/**
 * One item type: counts, each labelled unit and its status, and (staff only) who holds it.
 * `showHolders` is only a display switch; the server never sends holders to students.
 */
export function ItemTypeDetailView({ id, showHolders }: { id: string | undefined; showHolders: boolean }) {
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
          <Text variant="muted">No item selected</Text>
        </View>
      ) : detail.isPending && !detail.error ? (
        <Loading />
      ) : (
        <ScrollView
          contentContainerStyle={{ width: '100%', maxWidth: 680, alignSelf: 'center', padding: space.lg, gap: space.lg }}
          refreshControl={<RefreshControl refreshing={detail.isRefetching} onRefresh={() => void detail.refetch()} />}>
          <QueryStatus query={detail} />
          {t ? (
            <>
              <Stock type={t} />

              {showHolders ? (
                <>
                  <Text variant="heading">Borrowed by</Text>
                  {t.holders.length === 0 ? <Text variant="muted">Nobody has this item right now</Text> : null}
                  {t.holders.map((h) => {
                    const overdue = isOverdue({ dueAt: h.dueAt, status: 'OPEN' });
                    return (
                      <Card key={`${h.loanId}-${h.assetTag ?? 'qty'}`} style={{ paddingVertical: space.md }}>
                        <Row style={{ justifyContent: 'space-between' }}>
                          <View style={{ flex: 1, gap: space.sm }}>
                            <Text style={{ fontWeight: '500' }}>{h.fullName}</Text>
                            <Row style={{ flexWrap: 'wrap' }}>
                              <Tag code={h.fileNumber} />
                              {h.assetTag ? <Tag code={h.assetTag} /> : <Text variant="small">× {h.qty}</Text>}
                            </Row>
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
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
