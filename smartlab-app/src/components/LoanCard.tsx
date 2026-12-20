import { View } from 'react-native';

import { isOverdue, Loan, outstandingQty } from '@/api/types';
import { Badge, Card, Row, Tag, Text } from '@/components/ui';
import { dueRelative, formatDateTime, formatDue } from '@/lib/dates';
import { space, useColors } from '@/theme';

export function LoanStatusBadge({ loan }: { loan: Loan }) {
  if (loan.status === 'CLOSED') return <Badge label="Returned" tone="success" />;
  return isOverdue(loan) ? <Badge label="Overdue" tone="danger" /> : <Badge label="On loan" tone="warning" />;
}

/** One loan with its lines. `showStudent` for staff lists. */
export function LoanCard({ loan, showStudent }: { loan: Loan; showStudent?: boolean }) {
  const c = useColors();
  const open = loan.status === 'OPEN';
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: space.sm }}>
          {showStudent ? (
            <>
              <Text variant="heading">{loan.student.fullName}</Text>
              <Tag code={loan.student.fileNumber} />
            </>
          ) : (
            <Text variant="heading">Borrowed {formatDateTime(loan.createdAt)}</Text>
          )}
        </View>
        <LoanStatusBadge loan={loan} />
      </Row>

      {open ? (
        <Text variant={isOverdue(loan) ? 'body' : 'muted'}>
          Due {formatDue(loan.dueAt)} · {dueRelative(loan.dueAt)}
        </Text>
      ) : loan.closedAt ? (
        <Text variant="muted">Returned {formatDateTime(loan.closedAt)}</Text>
      ) : null}

      <View style={{ gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderColor: c.border }}>
        {loan.lines.map((l) => {
          const left = outstandingQty(l);
          return (
            <View key={l.id} style={{ gap: space.xs }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ flex: 1 }}>{l.name}</Text>
                {open && left === 0 ? <Badge label="Returned" tone="success" /> : null}
                {open && left > 0 && left < l.qty ? <Badge label={`${left} left`} tone="warning" /> : null}
                {l.condition === 'DAMAGED' ? <Badge label="Damaged" tone="danger" /> : null}
                {l.assetTag ? <Tag code={l.assetTag} /> : <Text style={{ fontVariant: ['tabular-nums'] }}>× {l.qty}</Text>}
              </Row>
              {l.note ? <Text variant="small">Damage: {l.note}</Text> : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
}
