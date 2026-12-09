import { Item, Loan, Student } from '@/api/types';
import { buildLoanInput, cartLineCount, useCart } from '@/features/checkout/cart-store';
import { draftSummary, initDraft, markScanned, toReturnInput } from '@/features/return/return-draft';

const student: Student = { id: 's1', fileNumber: 'UGR/1/15', idNumber: 'UGR/1/15', fullName: 'Test', email: 't@aau.edu.et' };
const item = (n: number): Item => ({ id: `i${n}`, assetTag: `ARD-000${n}`, itemTypeId: 'arduino', typeName: 'Arduino', status: 'AVAILABLE' });

describe('checkout cart', () => {
  beforeEach(() => useCart.getState().reset());

  it('ignores duplicate scans and clamps small item quantities to stock', () => {
    const cart = useCart.getState();
    cart.start(student);
    expect(cart.addItem(item(1))).toBe('added');
    expect(useCart.getState().addItem(item(1))).toBe('duplicate');
    useCart.getState().setBulkQty({ id: 'led', name: 'LED', availableQty: 8 }, 20);
    expect(useCart.getState().bulk[0].qty).toBe(8);
    useCart.getState().setBulkQty({ id: 'led', name: 'LED', availableQty: 8 }, 0);
    expect(useCart.getState().bulk).toHaveLength(0);
    expect(cartLineCount(useCart.getState())).toBe(1);
  });

  it('builds the POST /loans body', () => {
    useCart.getState().start(student);
    useCart.getState().addItem(item(2));
    useCart.getState().setBulkQty({ id: 'led', name: 'LED', availableQty: 50 }, 5);
    const due = new Date('2026-12-11T14:00:00Z');
    const body = buildLoanInput(useCart.getState(), due);
    expect(body.studentId).toBe('s1');
    expect(body.dueAt).toBe(due.toISOString());
    expect(body.lines).toEqual([{ itemId: 'i2' }, { itemTypeId: 'led', qty: 5 }]);
  });

  it('uses a new idempotency key for each checkout', () => {
    useCart.getState().start(student);
    const k1 = useCart.getState().idempotencyKey;
    useCart.getState().reset();
    useCart.getState().start(student);
    expect(useCart.getState().idempotencyKey).not.toBe(k1);
  });
});

describe('return draft', () => {
  const loan: Loan = {
    id: 'l1',
    student,
    createdAt: '2026-12-01T00:00:00Z',
    dueAt: '2026-12-02T00:00:00Z',
    closedAt: null,
    status: 'OPEN',
    lines: [
      { id: 'a', itemTypeId: 'arduino', name: 'Arduino', itemId: 'i1', assetTag: 'ARD-0001', qty: 1, returnedQty: 0, condition: null },
      { id: 'b', itemTypeId: 'led', name: 'LED', itemId: null, assetTag: null, qty: 10, returnedQty: 4, condition: null },
      { id: 'c', itemTypeId: 'arduino', name: 'Arduino', itemId: 'i9', assetTag: 'ARD-0009', qty: 1, returnedQty: 1, condition: 'GOOD' },
    ],
  };

  it('starts with labelled items unticked and small items at the outstanding qty', () => {
    const d = initDraft(loan);
    expect(d).toEqual({ a: { qty: 0, condition: 'GOOD' }, b: { qty: 6, condition: 'GOOD' } });
    expect(draftSummary(loan, d)).toEqual({ returning: 6, stillOut: 1 });
  });

  it('ticks items by scan and rejects foreign or already-returned labels', () => {
    let d = initDraft(loan);
    const r1 = markScanned(loan, d, 'ARD-0001');
    expect(r1.result).toBe('marked');
    d = r1.draft;
    expect(markScanned(loan, d, 'ARD-0001').result).toBe('already');
    expect(markScanned(loan, d, 'ARD-0009').result).toBe('not-in-loan');
    expect(markScanned(loan, d, 'ESP32-0001').result).toBe('not-in-loan');
    expect(toReturnInput(d).lines).toEqual([
      { lineId: 'a', returnedQty: 1, condition: 'GOOD' },
      { lineId: 'b', returnedQty: 6, condition: 'GOOD' },
    ]);
  });
});
