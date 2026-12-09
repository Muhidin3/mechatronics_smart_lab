import { View } from 'react-native';

import { isOverdue, Loan, outstandingQty } from '@/api/types';
import { Badge, Card, Row, Text } from '@/components/ui';
import { dueRelative, formatDateTime, formatDue } from '@/lib/dates';
import { space } from '@/theme';

export function LoanStatusBadge({ loan }: { loan: Loan }) {
  if (loan.status === 'CLOSED') return <Badge label="Returned" tone="success" />;
  return isOverdue(loan) ? <Badge label="Overdue" tone="danger" /> : <Badge label="On loan" tone="warning" />;
}

/** One loan with its lines. `showStudent` for staff lists. */
export function LoanCard({ loan, showStudent }: { loan: Loan; showStudent?: boolean }) {
  const open = loan.status === 'OPEN';
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          {showStudent ? (
            <>
              <Text variant="heading">{loan.student.fullName}</Text>
              <Text variant="small">{loan.student.fileNumber}</Text>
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

      <View style={{ gap: space.xs, marginTop: space.xs }}>
        {loan.lines.map((l) => {
          const left = outstandingQty(l);
          return (
            <View key={l.id} style={{ gap: 2 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ flex: 1 }}>
                  {l.assetTag ? `${l.name} · ${l.assetTag}` : `${l.name} × ${l.qty}`}
                </Text>
                {open && left === 0 ? <Badge label="Returned" tone="success" /> : null}
                {open && left > 0 && left < l.qty ? <Badge label={`${left} left`} tone="warning" /> : null}
                {l.condition === 'DAMAGED' ? <Badge label="Damaged" tone="danger" /> : null}
              </Row>
              {l.note ? <Text variant="small">Damage: {l.note}</Text> : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
}
