import { ApiError } from '@/api/errors';
import { createMockApi, seedDb } from '@/api/mock-api';
import type { Role, Student } from '@/api/types';
import { lastUpdatedLabel } from '@/components/QueryStatus';
import { IDLE_LIMIT_MS, isIdleExpired } from '@/features/auth/idle';
import { useSessionStore } from '@/features/auth/session-store';
import { sortByRecent, useCart } from '@/features/checkout/cart-store';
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
