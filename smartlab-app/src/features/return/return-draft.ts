import type { Condition, Loan, ReturnInput } from '@/api/types';
import { outstandingQty } from '@/api/types';

export type DraftLine = { qty: number; condition: Condition; note?: string };
/** Keyed by loan line id. Only lines that still have something outstanding are included. */
export type ReturnDraft = Record<string, DraftLine>;

/**
 * Labelled items start un-ticked (they must be scanned or ticked by hand).
 * Small items start at the full outstanding quantity; the assistant lowers it if fewer came back.
 */
export function initDraft(loan: Loan): ReturnDraft {
  const draft: ReturnDraft = {};
  for (const line of loan.lines) {
    const left = outstandingQty(line);
    if (left <= 0) continue;
    draft[line.id] = { qty: line.itemId ? 0 : left, condition: 'GOOD' };
  }
  return draft;
}

export type ScanMark = 'marked' | 'already' | 'not-in-loan';

export function markScanned(loan: Loan, draft: ReturnDraft, assetTag: string): { draft: ReturnDraft; result: ScanMark } {
  const line = loan.lines.find((l) => l.assetTag === assetTag && draft[l.id] !== undefined);
  if (!line) return { draft, result: 'not-in-loan' };
  if (draft[line.id].qty > 0) return { draft, result: 'already' };
  return { draft: { ...draft, [line.id]: { ...draft[line.id], qty: 1 } }, result: 'marked' };
}

export function toReturnInput(draft: ReturnDraft): ReturnInput {
  return {
    lines: Object.entries(draft)
      .filter(([, d]) => d.qty > 0)
      .map(([lineId, d]) => {
        const note = d.condition === 'DAMAGED' ? d.note?.trim() : undefined;
        return { lineId, returnedQty: d.qty, condition: d.condition, ...(note ? { note } : {}) };
      }),
  };
}

export function draftSummary(loan: Loan, draft: ReturnDraft) {
  let returning = 0;
  let stillOut = 0;
  for (const line of loan.lines) {
    const d = draft[line.id];
    if (!d) continue;
    returning += d.qty;
    stillOut += outstandingQty(line) - d.qty;
  }
  return { returning, stillOut };
}
