import { ApiError } from '@/api/errors';
import { createMockApi, seedDb } from '@/api/mock-api';
import type { Role, Student } from '@/api/types';
import { lastUpdatedLabel } from '@/components/QueryStatus';
import { IDLE_LIMIT_MS, isIdleExpired } from '@/features/auth/idle';
import { useSessionStore } from '@/features/auth/session-store';
import { qtyInCart, sortByRecent, useCart } from '@/features/checkout/cart-store';
import { buildRequestInput, useRequestBasket } from '@/features/request/request-store';
import { toReturnInput } from '@/features/return/return-draft';
import { flushScanLog, logScan, pendingScanCount } from '@/lib/scan-log';

const NOW = new Date('2026-12-10T09:00:00+03:00');

function setup(role: Role) {
  const db = seedDb(NOW);
  const api = createMockApi({ db, latencyMs: 0, now: () => NOW, getUserId: () => 'stu-1', getRole: () => role });
  return { db, api };
}

describe('item type detail', () => {
  it('shows staff who holds a unit', async () => {
    const { api } = setup('ASSISTANT');
    const t = await api.getItemType('arduino-uno');
    expect(t.availableQty).toBe(4);
    expect(t.units).toHaveLength(5);
    expect(t.units.find((u) => u.assetTag === 'ARD-0001')?.status).toBe('ON_LOAN');
    expect(t.holders).toEqual([
      expect.objectContaining({ fullName: 'Hana Tesfaye', assetTag: 'ARD-0001', qty: 1 }),
    ]);
  });

  it('lists small item holders by quantity', async () => {
    const { api } = setup('ASSISTANT');
    const t = await api.getItemType('led-5mm-red');
    expect(t.units).toHaveLength(0);
    expect(t.holders).toEqual([expect.objectContaining({ assetTag: null, qty: 5 })]);
  });

  it('never shows holders to students', async () => {
    const { api } = setup('STUDENT');
    const t = await api.getItemType('arduino-uno');
    expect(t.holders).toEqual([]);
    expect(t.units).toHaveLength(5);
  });

  it('rejects unknown ids', async () => {
    const { api } = setup('ASSISTANT');
    await expect(api.getItemType('nope')).rejects.toBeInstanceOf(ApiError);
  });
});

describe('damage notes on return', () => {
  it('stores the note for damaged items only', async () => {
    const { api } = setup('ASSISTANT');
    const res = await api.returnItems(
      'loan-1',
      {
        lines: [
          { lineId: 'line-1', returnedQty: 1, condition: 'DAMAGED', note: '  bent pins ' },
          { lineId: 'line-2', returnedQty: 5, condition: 'GOOD', note: 'ignored' },
        ],
      },
      'r1',
    );
    expect(res.closed).toBe(true);
    expect(res.loan.lines.find((l) => l.id === 'line-1')?.note).toBe('bent pins');
    expect(res.loan.lines.find((l) => l.id === 'line-2')?.note ?? null).toBeNull();
  });

  it('only sends a note for damaged lines', () => {
    expect(
      toReturnInput({
        a: { qty: 1, condition: 'DAMAGED', note: ' cracked ' },
        b: { qty: 1, condition: 'GOOD', note: 'should not be sent' },
        c: { qty: 1, condition: 'DAMAGED', note: '   ' },
      }).lines,
    ).toEqual([
      { lineId: 'a', returnedQty: 1, condition: 'DAMAGED', note: 'cracked' },
      { lineId: 'b', returnedQty: 1, condition: 'GOOD' },
      { lineId: 'c', returnedQty: 1, condition: 'DAMAGED' },
    ]);
  });
});

describe('cart extras', () => {
  const student: Student = { id: 's1', fileNumber: 'UGR/1/15', idNumber: 'UGR/1/15', fullName: 'Test', email: 't@aau.edu.et' };

  beforeEach(() => useCart.setState({ recentSmall: [] }));

  it('remembers recently lent small items across checkouts', () => {
    const cart = useCart.getState();
    cart.start(student);
    cart.setBulkQty({ id: 'led', name: 'LED', availableQty: 10 }, 2);
    useCart.getState().rememberRecentSmall();
    useCart.getState().reset();
    useCart.getState().start(student);
    useCart.getState().setBulkQty({ id: 'wire', name: 'Wire', availableQty: 10 }, 1);
    useCart.getState().rememberRecentSmall();
    expect(useCart.getState().recentSmall).toEqual(['wire', 'led']);

    const sorted = sortByRecent([{ id: 'btn' }, { id: 'led' }, { id: 'res' }, { id: 'wire' }], useCart.getState().recentSmall);
    expect(sorted.map((t) => t.id)).toEqual(['wire', 'led', 'btn', 'res']);
  });

  it('uses a new idempotency key when the list changes, and keeps it for a plain retry', () => {
    useCart.getState().start(student);
    const k0 = useCart.getState().idempotencyKey;
    useCart.getState().setBulkQty({ id: 'led', name: 'LED', availableQty: 10 }, 2);
    const k1 = useCart.getState().idempotencyKey;
    expect(k1).not.toBe(k0);
    // Reading the cart again (as a Retry does) does not change the key.
    expect(useCart.getState().idempotencyKey).toBe(k1);
  });
});

describe('idle sign-out rule', () => {
  it('expires only after 30 minutes without activity', () => {
    const t = NOW.getTime();
    expect(isIdleExpired(null, t)).toBe(false);
    expect(isIdleExpired(t - IDLE_LIMIT_MS + 1000, t)).toBe(false);
    expect(isIdleExpired(t - IDLE_LIMIT_MS - 1000, t)).toBe(true);
  });
});

describe('last updated label', () => {
  it('shows time only for today', () => {
    const d = new Date(NOW.getTime() - 60_000);
    expect(lastUpdatedLabel(d.getTime(), NOW)).toMatch(/^\d{2}:\d{2}$/);
    expect(lastUpdatedLabel(NOW.getTime() - 3 * 86_400_000, NOW)).toMatch(/^\d{1,2} \w{3}, \d{2}:\d{2}$/);
  });
});

describe('scan log', () => {
  afterEach(() => useSessionStore.setState({ session: null }));

  it('keeps events when sending fails and sends them later', async () => {
    // Not signed in: the (mock) server refuses, so the events must stay queued.
    logScan('checkout-item', 'camera', 'item');
    logScan('checkout-item', 'manual', 'item');
    await flushScanLog();
    expect(pendingScanCount()).toBe(2);

    useSessionStore.setState({
      session: { accessToken: 'a', refreshToken: 'r', user: { id: 'staff-1', fullName: 'LA', email: 'x@aau.edu.et', role: 'ASSISTANT' } },
    });
    await flushScanLog();
    expect(pendingScanCount()).toBe(0);
  });
});

describe('borrow requests', () => {
  function studentApi(userId: string, role: Role = 'STUDENT') {
    const db = seedDb(NOW);
    const api = createMockApi({ db, latencyMs: 0, now: () => NOW, getUserId: () => userId, getRole: () => role });
    return { db, api };
  }
  const req = (...lines: [string, number][]) => ({ lines: lines.map(([itemTypeId, qty]) => ({ itemTypeId, qty })) });

  it('sends several items in one request, lists and cancels it', async () => {
    const { api } = studentApi('stu-1');
    const r = await api.createBorrowRequest(req(['arduino-uno', 2], ['led-5mm-red', 10]), 'k1');
    expect(r.status).toBe('PENDING');
    expect(r.lines).toEqual([
      { itemTypeId: 'arduino-uno', name: 'Arduino Uno R3', qty: 2 },
      { itemTypeId: 'led-5mm-red', name: 'LED 5 mm red', qty: 10 },
    ]);
    expect(await api.myBorrowRequests()).toHaveLength(1);

    expect((await api.cancelBorrowRequest(r.id)).status).toBe('CANCELLED');
    await expect(api.cancelBorrowRequest(r.id)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    // After cancelling, a new request is allowed.
    await api.createBorrowRequest(req(['multimeter', 1]), 'k2');
  });

  it('is idempotent and allows one pending request at a time', async () => {
    const { api } = studentApi('stu-1');
    const a = await api.createBorrowRequest(req(['led-5mm-red', 10]), 'same');
    const b = await api.createBorrowRequest(req(['led-5mm-red', 10]), 'same');
    expect(b.id).toBe(a.id);
    await expect(api.createBorrowRequest(req(['multimeter', 1]), 'other')).rejects.toMatchObject({
      code: 'REQUEST_ALREADY_PENDING',
    });
  });

  it('applies the lending rules to every line', async () => {
    // Hana has unreturned items.
    await expect(studentApi('stu-2').api.createBorrowRequest(req(['esp32-devkit', 1]), 'k')).rejects.toMatchObject({
      code: 'STUDENT_HAS_OPEN_LOAN',
    });

    const { api, db } = studentApi('stu-1');
    // 4 of 5 Arduinos are available; a bad line rejects the whole request.
    await expect(api.createBorrowRequest(req(['multimeter', 1], ['arduino-uno', 5]), 'k1')).rejects.toMatchObject({
      code: 'INSUFFICIENT_STOCK',
    });
    await expect(api.createBorrowRequest(req(['arduino-uno', 0]), 'k2')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(api.createBorrowRequest(req(['arduino-uno', 1], ['arduino-uno', 1]), 'k3')).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    await expect(api.createBorrowRequest(req(), 'k4')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(db.borrowRequests.filter((r) => r.studentId === 'stu-1')).toHaveLength(0);
    await expect(
      studentApi('staff-1', 'ASSISTANT').api.createBorrowRequest(req(['arduino-uno', 1]), 'k5'),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('marks the request handed out when the assistant lends to the student', async () => {
    const { db, api } = studentApi('stu-1');
    await api.createBorrowRequest(req(['esp32-devkit', 1], ['multimeter', 1]), 'k');
    const staff = createMockApi({ db, latencyMs: 0, now: () => NOW, getRole: () => 'ASSISTANT' });
    await staff.createLoan(
      { studentId: 'stu-1', dueAt: '2026-12-11T17:00:00+03:00', lines: [{ itemId: 'item-ESP32-0001' }], checkoutStartedAt: NOW.toISOString() },
      'loan-k',
    );
    expect((await api.myBorrowRequests())[0].status).toBe('FULFILLED');
  });
});

describe('borrow requests for lab assistants', () => {
  function apis() {
    const db = seedDb(NOW);
    const staff = createMockApi({ db, latencyMs: 0, now: () => NOW, getRole: () => 'ASSISTANT' });
    const student = (id: string) =>
      createMockApi({ db, latencyMs: 0, now: () => NOW, getUserId: () => id, getRole: () => 'STUDENT' });
    return { db, staff, student };
  }

  it('lists pending requests oldest first, with the student', async () => {
    const { staff, student } = apis();
    await student('stu-1').createBorrowRequest({ lines: [{ itemTypeId: 'multimeter', qty: 1 }] }, 'k');
    const list = await staff.listBorrowRequests({ status: 'PENDING' });
    expect(list.map((r) => r.student.fullName)).toEqual(['Dawit Alemu', 'Abebe Kebede']);
    expect(list[1].lines).toEqual([{ itemTypeId: 'multimeter', name: 'Digital multimeter', qty: 1 }]);
  });

  it('is staff only', async () => {
    const { student } = apis();
    await expect(student('stu-1').listBorrowRequests({})).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(student('stu-3').declineBorrowRequest('req-1')).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('declines with a reason the student sees', async () => {
    const { staff, student } = apis();
    const r = await staff.declineBorrowRequest('req-1', '  Not for course use  ');
    expect(r).toMatchObject({ status: 'DECLINED', note: 'Not for course use' });
    expect((await student('stu-3').myBorrowRequests())[0]).toMatchObject({ status: 'DECLINED', note: 'Not for course use' });
    expect(await staff.listBorrowRequests({ status: 'PENDING' })).toHaveLength(0);
    await expect(staff.declineBorrowRequest('req-1')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('shows the pending request when the ID card is scanned', async () => {
    const { staff } = apis();
    const dawit = await staff.getStudentByFile('UGR/3456/14');
    expect(dawit.pendingRequest?.lines).toHaveLength(3);
    expect((await staff.getStudentByFile('UGR/1234/15')).pendingRequest).toBeNull();
  });

  it('counts requested items already in the cart', () => {
    const abebe: Student = { id: 'stu-1', fileNumber: 'UGR/1234/15', idNumber: 'UGR/1234/15', fullName: 'Abebe Kebede', email: 'abebe.kebede@aau.edu.et' };
    useCart.getState().start(abebe, null);
    useCart.getState().addItem({ id: 'item-ARD-0002', assetTag: 'ARD-0002', itemTypeId: 'arduino-uno', typeName: 'Arduino Uno R3', status: 'AVAILABLE' });
    useCart.getState().setBulkQty({ id: 'jumper-mm', name: 'Jumper wires', availableQty: 40 }, 2);
    expect(qtyInCart(useCart.getState(), 'arduino-uno')).toBe(1);
    expect(qtyInCart(useCart.getState(), 'jumper-mm')).toBe(2);
    expect(qtyInCart(useCart.getState(), 'breadboard')).toBe(0);
  });
});

describe('request basket', () => {
  beforeEach(() => useRequestBasket.getState().reset());
  const arduino = { id: 'arduino-uno', name: 'Arduino Uno R3', category: 'Microcontrollers' };
  const led = { id: 'led-5mm-red', name: 'LED 5 mm red', category: 'Components' };

  it('toggles items and sets quantities', () => {
    const b = useRequestBasket.getState;
    b().toggle(arduino);
    b().toggle(led);
    b().setQty('led-5mm-red', 20);
    b().setQty('arduino-uno', 0);
    expect(b().lines.map((l) => [l.itemTypeId, l.qty])).toEqual([['arduino-uno', 1], ['led-5mm-red', 20]]);
    b().toggle(arduino);
    expect(b().lines.map((l) => l.itemTypeId)).toEqual(['led-5mm-red']);
  });

  it('changes the idempotency key when the selection changes', () => {
    const before = useRequestBasket.getState().idempotencyKey;
    useRequestBasket.getState().toggle(led);
    expect(useRequestBasket.getState().idempotencyKey).not.toBe(before);
  });

  it('caps quantities at what is available when building the request', () => {
    const b = useRequestBasket.getState;
    b().toggle(arduino);
    b().setQty('arduino-uno', 9);
    b().toggle(led);
    expect(buildRequestInput(b().lines, new Map([['arduino-uno', 4]]))).toEqual({
      lines: [{ itemTypeId: 'arduino-uno', qty: 4 }, { itemTypeId: 'led-5mm-red', qty: 1 }],
    });
  });
});
