import { useMutation } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { api, errorMessage, Loan, outstandingQty } from '@/api';
import { StudentScanResult } from '@/components/StudentScanResult';
import { Banner, Button, Card, Row, Screen, Stepper, Tag, Text, TextField } from '@/components/ui';
import { useStudentScan } from '@/features/counter/use-student-scan';
import { draftSummary, initDraft, markScanned, ReturnDraft, toReturnInput } from '@/features/return/return-draft';
import { dueRelative } from '@/lib/dates';
import { feedback } from '@/lib/feedback';
import { invalidateLending } from '@/lib/query';
import { parseManualItem, ScanResult } from '@/scanner/parse-qr';
import { ScannerView } from '@/scanner/ScannerView';
import { radius, space, useColors } from '@/theme';

export default function ReturnScreen() {
  const [loan, setLoan] = useState<Loan | null>(null);
  const [draft, setDraft] = useState<ReturnDraft>({});

  const scan = useStudentScan((lookup) => {
    if (lookup.openLoan) {
      setLoan(lookup.openLoan);
      setDraft(initDraft(lookup.openLoan));
    }
  });

  if (!loan) {
    const nothingOut = scan.state.status === 'found' && !scan.state.lookup.openLoan;
    return (
      <Screen scroll>
        <ScannerView screen="return-student" hint="Scan the student's AAU ID card" onScan={scan.onScan} paused={scan.pending} manualPlaceholder="e.g. UGR/1234/15" />
        {nothingOut && scan.state.status === 'found' ? (
          <Banner tone="info" title={`${scan.state.lookup.student.fullName} has nothing to return`} />
        ) : (
          <StudentScanResult state={scan.state} />
        )}
      </Screen>
    );
  }

  return <ReturnChecklist loan={loan} draft={draft} setDraft={setDraft} />;
}

function ReturnChecklist({
  loan,
  draft,
  setDraft,
}: {
  loan: Loan;
  draft: ReturnDraft;
  setDraft: (d: ReturnDraft) => void;
}) {
  const c = useColors();
  const [flash, setFlash] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);
  const [idempotencyKey] = useState(() => randomUUID());
  const { returning, stillOut } = draftSummary(loan, draft);

  const submit = useMutation({
    mutationFn: () => api.returnItems(loan.id, toReturnInput(draft), idempotencyKey),
    onSuccess: (res) => {
      feedback.success();
      invalidateLending();
      router.replace({
        pathname: '/counter/done',
        params: { kind: 'return', name: res.loan.student.fullName, closed: String(res.closed) },
      });
    },
    onError: () => feedback.error(),
  });

  const onScan = (r: ScanResult) => {
    if (r.kind !== 'item') {
      feedback.error();
      setFlash({ tone: 'warning', text: 'Scan the item labels now.' });
      return;
    }
    const { draft: next, result } = markScanned(loan, draft, r.assetTag);
    if (result === 'marked') {
      feedback.success();
      setDraft(next);
      setFlash({ tone: 'success', text: `${r.assetTag} returned` });
    } else {
      feedback.error();
      setFlash({ tone: 'warning', text: result === 'already' ? `${r.assetTag} is already ticked.` : `${r.assetTag} was not borrowed by this student.` });
    }
  };

  const update = (lineId: string, patch: Partial<ReturnDraft[string]>) =>
    setDraft({ ...draft, [lineId]: { ...draft[lineId], ...patch } });

  const hasTracked = loan.lines.some((l) => l.itemId && draft[l.id]);

  return (
    <Screen scroll>
      <Card>
        <Text variant="small">Returning for</Text>
        <Text variant="heading">{loan.student.fullName}</Text>
        <Row style={{ flexWrap: 'wrap' }}>
          <Tag code={loan.student.fileNumber} />
          <Text variant="small">{dueRelative(loan.dueAt)}</Text>
        </Row>
      </Card>

      {hasTracked ? (
        <ScannerView
          screen="return-item"
          hint="Scan each returned item"
          onScan={onScan}
          height={200}
          manualPlaceholder="e.g. ARD-0001"
          parseManual={(t) => {
            const tag = parseManualItem(t);
            return tag ? { kind: 'item', assetTag: tag } : { kind: 'unknown', raw: t };
          }}
        />
      ) : null}
      {flash ? <Banner tone={flash.tone} title={flash.text} /> : null}

      {loan.lines
        .filter((l) => draft[l.id])
        .map((line) => {
          const d = draft[line.id];
          const left = outstandingQty(line);
          const ticked = d.qty > 0;
          return (
            <Card key={line.id} style={{ borderColor: ticked ? c.success : c.border }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: space.xs }}>
                  <Text>{line.name}</Text>
                  {line.assetTag ? <Tag code={line.assetTag} /> : <Text variant="small">{left} outstanding</Text>}
                </View>
                {line.itemId ? (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: ticked }}
                    onPress={() => update(line.id, { qty: ticked ? 0 : 1 })}
                    style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <Ionicons name={ticked ? 'checkbox' : 'square-outline'} size={20} color={ticked ? c.success : c.textMuted} />
                    <Text variant="small" style={ticked && { color: c.success }}>{ticked ? 'Returned' : 'Label unreadable'}</Text>
                  </Pressable>
                ) : (
                  <Stepper item={line.name} value={d.qty} max={left} onChange={(q) => update(line.id, { qty: q })} />
                )}
              </Row>
              {ticked ? (
                <Row>
                  {(['GOOD', 'DAMAGED'] as const).map((cond) => {
                    const selected = d.condition === cond;
                    const tone = cond === 'GOOD' ? c.success : c.danger;
                    return (
                      <Pressable
                        key={cond}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        onPress={() => update(line.id, { condition: cond })}
                        style={{
                          flex: 1,
                          alignItems: 'center',
                          minHeight: 48,
                          justifyContent: 'center',
                          paddingVertical: space.sm,
                          borderRadius: radius.md,
                          borderWidth: 1,
                          borderColor: selected ? tone : c.border,
                          backgroundColor: selected ? tone : 'transparent',
                        }}>
                        <Text style={{ color: selected ? c.onStatus : c.text, fontWeight: '500' }}>
                          {cond === 'GOOD' ? 'Good' : 'Damaged'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </Row>
              ) : null}
              {ticked && d.condition === 'DAMAGED' ? (
                <TextField
                  label="What is damaged? (optional)"
                  placeholder="e.g. bent pins, cracked screen"
                  value={d.note ?? ''}
                  onChangeText={(t) => update(line.id, { note: t })}
                  maxLength={500}
                />
              ) : null}
            </Card>
          );
        })}

      {stillOut > 0 && returning > 0 ? (
        <Banner tone="warning" title={`${stillOut} item${stillOut === 1 ? '' : 's'} will still be out`}>
          <Text variant="small">The student stays blocked until everything is back</Text>
        </Banner>
      ) : null}
      {submit.error ? <Banner tone="danger" title={errorMessage(submit.error)} /> : null}

      <Button
        title={submit.error ? 'Retry' : `Confirm return (${returning})`}
        onPress={() => submit.mutate()}
        disabled={returning === 0}
        loading={submit.isPending}
      />
    </Screen>
  );
}
