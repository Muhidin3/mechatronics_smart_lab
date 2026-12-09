import { ApiError } from '@/api/errors';
import { createMockApi, seedDb } from '@/api/mock-api';

/**
 * These tests describe the rules from the proposal. The real Node.js server must pass the same
 * cases (see Section 6.4 "Rule enforcement" in the proposal).
 */

const NOW = new Date('2026-12-10T09:00:00+03:00');
const DUE = new Date('2026-12-11T17:00:00+03:00').toISOString();

function setup() {
  const db = seedDb(NOW);
  const api = createMockApi({ db, latencyMs: 0, now: () => NOW, getUserId: () => 'stu-1' });
  return { db, api };
}

async function code(p: Promise<unknown>) {
  try {
    await p;
    return 'OK';
  } catch (e) {
    return e instanceof ApiError ? e.code : String(e);
  }
}

describe('lending rules', () => {
  it('blocks a student who has unreturned items', async () => {
    const { api } = setup();
    const lookup = await api.getStudentByFile('UGR/2345/15');
    expect(lookup.canBorrow).toBe(false);
    expect(
      await code(
        api.createLoan(
          { studentId: 'stu-2', dueAt: DUE, checkoutStartedAt: NOW.toISOString(), lines: [{ itemId: 'item-ARD-0002' }] },
          'k1',
        ),
      ),
    ).toBe('STUDENT_HAS_OPEN_LOAN');
  });

  it('checks out labelled and small items, then blocks a second checkout', async () => {
    const { api } = setup();
    const loan = await api.createLoan(
      {
        studentId: 'stu-1',
        dueAt: DUE,
        checkoutStartedAt: NOW.toISOString(),
        lines: [{ itemId: 'item-ESP32-0001' }, { itemTypeId: 'led-5mm-red', qty: 10 }],
      },
      'k1',
    );
    expect(loan.lines).toHaveLength(2);
    expect((await api.getItemByTag('ESP32-0001')).status).toBe('ON_LOAN');
    const leds = (await api.listItemTypes({ search: 'LED' }))[0];
    expect(leds.availableQty).toBe(85); // 100 - 5 (seed loan) - 10

    expect(
      await code(
        api.createLoan(
          { studentId: 'stu-1', dueAt: DUE, checkoutStartedAt: NOW.toISOString(), lines: [{ itemId: 'item-ESP32-0002' }] },
          'k2',
        ),
      ),
    ).toBe('STUDENT_HAS_OPEN_LOAN');
  });

  it('is idempotent: a retried request does not create a second loan', async () => {
    const { api, db } = setup();
    const input = { studentId: 'stu-1', dueAt: DUE, checkoutStartedAt: NOW.toISOString(), lines: [{ itemId: 'item-MM-0001' }] };
    const a = await api.createLoan(input, 'same-key');
    const b = await api.createLoan(input, 'same-key');
    expect(b.id).toBe(a.id);
    expect(db.loans.filter((l) => l.studentId === 'stu-1')).toHaveLength(1);
  });

  it('refuses items already on loan and more stock than available, without changing anything', async () => {
    const { api } = setup();
    expect(
      await code(
        api.createLoan(
          { studentId: 'stu-1', dueAt: DUE, checkoutStartedAt: NOW.toISOString(), lines: [{ itemId: 'item-ARD-0001' }] },
          'k1',
        ),
      ),
    ).toBe('ITEM_NOT_AVAILABLE');
    expect(
      await code(
        api.createLoan(
          {
            studentId: 'stu-1',
            dueAt: DUE,
            checkoutStartedAt: NOW.toISOString(),
            lines: [{ itemId: 'item-ARD-0002' }, { itemTypeId: 'breadboard', qty: 99 }],
          },
          'k2',
        ),
      ),
    ).toBe('INSUFFICIENT_STOCK');
    // The valid Arduino in the failed checkout must still be available.
    expect((await api.getItemByTag('ARD-0002')).status).toBe('AVAILABLE');
  });

  it('partial return keeps the student blocked; full return unblocks', async () => {
    const { api } = setup();
    const first = await api.returnItems('loan-1', { lines: [{ lineId: 'line-1', returnedQty: 1, condition: 'GOOD' }] }, 'r1');
    expect(first.closed).toBe(false);
    expect((await api.getStudentByFile('UGR/2345/15')).canBorrow).toBe(false);

    const second = await api.returnItems('loan-1', { lines: [{ lineId: 'line-2', returnedQty: 5, condition: 'GOOD' }] }, 'r2');
    expect(second.closed).toBe(true);
    expect((await api.getStudentByFile('UGR/2345/15')).canBorrow).toBe(true);
    expect((await api.getItemByTag('ARD-0001')).status).toBe('AVAILABLE');
  });

  it('marks damaged items so they cannot be lent again', async () => {
    const { api } = setup();
    await api.returnItems('loan-1', { lines: [{ lineId: 'line-1', returnedQty: 1, condition: 'DAMAGED' }] }, 'r1');
    expect((await api.getItemByTag('ARD-0001')).status).toBe('DAMAGED');
  });

  it('rejects returning more than is outstanding', async () => {
    const { api } = setup();
    expect(
      await code(api.returnItems('loan-1', { lines: [{ lineId: 'line-2', returnedQty: 6, condition: 'GOOD' }] }, 'r1')),
    ).toBe('VALIDATION_ERROR');
  });

  it('registers students only with a university email and a new ID card', async () => {
    const { api } = setup();
    const base = { fileNumber: 'UGR/9999/16', idNumber: 'UGR/9999/16', fullName: 'Selam Girma' };
    expect(await code(api.registerStudent({ ...base, email: 'selam@gmail.com' }))).toBe('VALIDATION_ERROR');
    expect(await code(api.registerStudent({ ...base, email: 'selam.girma@aau.edu.et' }))).toBe('OK');
    expect(await code(api.registerStudent({ ...base, email: 'other@aau.edu.et' }))).toBe('STUDENT_ALREADY_REGISTERED');
  });

  it('lists overdue loans', async () => {
    const { api } = setup();
    const overdue = await api.listLoans({ overdueOnly: true });
    expect(overdue.map((l) => l.student.fullName)).toEqual(['Hana Tesfaye']);
  });
});
