import { sessionStore } from '@/features/auth/session-store';

import { SmartLabApi } from './api';
import { ApiError } from './errors';
import { BorrowRequest, Holder, StaffBorrowRequest, Item, ItemType, Loan, LoanLine, Role, ScanEvent, Session, Student } from './types';

/**
 * In-memory stand-in for the SmartLab server, so the app can be built and demoed before the
 * Node.js API exists. It applies the same rules the real server must apply (lending block,
 * stock checks, idempotent writes). Data resets when the app reloads.
 *
 * Demo accounts:
 *   Lab assistant: assistant@aau.edu.et / smartlab
 *   Students:      any seeded student email, code 123456
 */

export const MOCK_STAFF = { email: 'assistant@aau.edu.et', password: 'smartlab' };
export const MOCK_STUDENT_CODE = '123456';
export const UNIVERSITY_EMAIL_DOMAIN = 'aau.edu.et';

type ItemTypeRow = Omit<ItemType, 'availableQty' | 'totalQty'> & { stockQty: number };
type ItemRow = Omit<Item, 'typeName'>;
type LoanRow = Omit<Loan, 'student'> & { studentId: string };
type BorrowRequestRow = BorrowRequest & { studentId: string };

type Db = {
  students: Student[];
  itemTypes: ItemTypeRow[];
  items: ItemRow[];
  loans: LoanRow[];
  borrowRequests: BorrowRequestRow[];
  idempotency: Map<string, unknown>;
  scanEvents: ScanEvent[];
  seq: number;
};

function hoursFrom(now: Date, h: number) {
  return new Date(now.getTime() + h * 3_600_000).toISOString();
}

export function seedDb(now = new Date()): Db {
  const students: Student[] = [
    { id: 'stu-1', fileNumber: 'UGR/1234/15', idNumber: 'UGR/1234/15', fullName: 'Abebe Kebede', email: 'abebe.kebede@aau.edu.et' },
    { id: 'stu-2', fileNumber: 'UGR/2345/15', idNumber: 'UGR/2345/15', fullName: 'Hana Tesfaye', email: 'hana.tesfaye@aau.edu.et' },
    { id: 'stu-3', fileNumber: 'UGR/3456/14', idNumber: 'UGR/3456/14', fullName: 'Dawit Alemu', email: 'dawit.alemu@aau.edu.et' },
  ];

  const itemTypes: ItemTypeRow[] = [
    { id: 'arduino-uno', name: 'Arduino Uno R3', category: 'Microcontrollers', tracked: true, stockQty: 0 },
    { id: 'esp32-devkit', name: 'ESP32 DevKit V1', category: 'Microcontrollers', tracked: true, stockQty: 0 },
    { id: 'hc-sr04', name: 'Ultrasonic sensor HC-SR04', category: 'Sensors', tracked: true, stockQty: 0 },
    { id: 'multimeter', name: 'Digital multimeter', category: 'Instruments', tracked: true, stockQty: 0 },
    { id: 'led-5mm-red', name: 'LED 5 mm red', category: 'Components', tracked: false, stockQty: 100 },
    { id: 'jumper-mm', name: 'Jumper wires M-M (pack of 10)', category: 'Wiring', tracked: false, stockQty: 40 },
    { id: 'res-220', name: 'Resistor 220 Ω (pack of 10)', category: 'Components', tracked: false, stockQty: 30 },
    { id: 'push-button', name: 'Push button', category: 'Components', tracked: false, stockQty: 50 },
    { id: 'breadboard', name: 'Breadboard 830 points', category: 'Wiring', tracked: false, stockQty: 15 },
  ];

  const items: ItemRow[] = [];
  const addUnits = (typeId: string, prefix: string, n: number) => {
    for (let i = 1; i <= n; i++) {
      const tag = `${prefix}-${String(i).padStart(4, '0')}`;
      items.push({ id: `item-${tag}`, assetTag: tag, itemTypeId: typeId, status: 'AVAILABLE' });
    }
  };
  addUnits('arduino-uno', 'ARD', 5);
  addUnits('esp32-devkit', 'ESP32', 4);
  addUnits('hc-sr04', 'US', 3);
  addUnits('multimeter', 'MM', 2);

  // Hana has an overdue loan, so she is blocked from borrowing.
  items.find((i) => i.assetTag === 'ARD-0001')!.status = 'ON_LOAN';
  itemTypes.find((t) => t.id === 'led-5mm-red')!.stockQty -= 5;
  const loans: LoanRow[] = [
    {
      id: 'loan-1',
      studentId: 'stu-2',
      createdAt: hoursFrom(now, -72),
      dueAt: hoursFrom(now, -20),
      closedAt: null,
      status: 'OPEN',
      lines: [
        { id: 'line-1', itemTypeId: 'arduino-uno', name: 'Arduino Uno R3', itemId: 'item-ARD-0001', assetTag: 'ARD-0001', qty: 1, returnedQty: 0, condition: null },
        { id: 'line-2', itemTypeId: 'led-5mm-red', name: 'LED 5 mm red', itemId: null, assetTag: null, qty: 5, returnedQty: 0, condition: null },
      ],
    },
  ];

    // Dawit is waiting at the counter with a request.
  const borrowRequests: BorrowRequestRow[] = [
    {
      id: 'req-1',
      studentId: 'stu-3',
      status: 'PENDING',
      createdAt: hoursFrom(now, -0.5),
      lines: [
        { itemTypeId: 'arduino-uno', name: 'Arduino Uno R3', qty: 1 },
        { itemTypeId: 'breadboard', name: 'Breadboard 830 points', qty: 1 },
        { itemTypeId: 'jumper-mm', name: 'Jumper wires M-M (pack of 10)', qty: 2 },
      ],
    },
  ];

  return { students, itemTypes, items, loans, borrowRequests, idempotency: new Map(), scanEvents: [], seq: 100 };
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export function createMockApi(options: {
  latencyMs?: number;
  db?: Db;
  now?: () => Date;
  getUserId?: () => string | undefined;
  getRole?: () => Role | undefined;
} = {}): SmartLabApi {
  const latency = options.latencyMs ?? 300;
  const now = options.now ?? (() => new Date());
  const db = options.db ?? seedDb(now());
  const getUserId = options.getUserId ?? (() => sessionStore.get()?.user.id);
  const getRole = options.getRole ?? (() => sessionStore.get()?.user.role);

  const delay = () => (latency > 0 ? new Promise((r) => setTimeout(r, latency)) : Promise.resolve());
  const nextId = (p: string) => `${p}-${++db.seq}`;

  const typeById = (id: string) => db.itemTypes.find((t) => t.id === id);
  const studentById = (id: string) => db.students.find((s) => s.id === id)!;
  const openLoanOf = (studentId: string) => db.loans.find((l) => l.studentId === studentId && l.status === 'OPEN');
  const toLoan = (row: LoanRow): Loan => {
    const { studentId, ...rest } = row;
    return clone({ ...rest, student: studentById(studentId) });
  };
  const toRequest = ({ studentId: _s, ...rest }: BorrowRequestRow): BorrowRequest => clone(rest);
  const toStaffRequest = (row: BorrowRequestRow): StaffBorrowRequest => ({
    ...toRequest(row),
    student: clone(studentById(row.studentId)),
  });
  const requireStaff = () => {
    if (getRole() !== 'ASSISTANT') throw new ApiError('FORBIDDEN', 'Staff only');
  };
  const pendingRequestOf = (studentId: string) =>
    db.borrowRequests.find((r) => r.studentId === studentId && r.status === 'PENDING');
  const currentStudentId = () => {
    const userId = getUserId();
    if (!userId || getRole() !== 'STUDENT') throw new ApiError('FORBIDDEN', 'Students only');
    return userId;
  };
  const toItem = (row: ItemRow): Item => ({ ...clone(row), typeName: typeById(row.itemTypeId)!.name });

  /** Catalog entry with live counts. */
  const summarize = (t: ItemTypeRow): ItemType => {
    if (t.tracked) {
      const units = db.items.filter((i) => i.itemTypeId === t.id && i.status !== 'RETIRED');
      return { id: t.id, name: t.name, category: t.category, tracked: true, availableQty: units.filter((i) => i.status === 'AVAILABLE').length, totalQty: units.length };
    }
    const onLoan = db.loans
      .filter((l) => l.status === 'OPEN')
      .flatMap((l) => l.lines)
      .filter((l) => l.itemTypeId === t.id)
      .reduce((sum, l) => sum + l.qty - l.returnedQty, 0);
    return { id: t.id, name: t.name, category: t.category, tracked: false, availableQty: t.stockQty, totalQty: t.stockQty + onLoan };
  };

  function session(user: Session['user']): Session {
    return { accessToken: `mock-access-${user.id}`, refreshToken: `mock-refresh-${user.id}`, user };
  }

  async function idempotent<T>(key: string, fn: () => T): Promise<T> {
    await delay();
    if (db.idempotency.has(key)) return clone(db.idempotency.get(key) as T);
    const result = fn();
    db.idempotency.set(key, clone(result));
    return result;
  }

  return {
    async loginStaff(email, password) {
      await delay();
      if (email.trim().toLowerCase() !== MOCK_STAFF.email || password !== MOCK_STAFF.password) {
        throw new ApiError('INVALID_CREDENTIALS', 'Invalid credentials');
      }
      return session({ id: 'staff-1', fullName: 'Lab Assistant', email: MOCK_STAFF.email, role: 'ASSISTANT' });
    },

    async requestStudentCode(email) {
      await delay();
      const s = db.students.find((x) => x.email === email.trim().toLowerCase());
      if (!s) throw new ApiError('STUDENT_NOT_FOUND', 'No student with that email');
    },

    async verifyStudentCode(email, code) {
      await delay();
      const s = db.students.find((x) => x.email === email.trim().toLowerCase());
      if (!s) throw new ApiError('STUDENT_NOT_FOUND', 'No student with that email');
      if (code !== MOCK_STUDENT_CODE) throw new ApiError('INVALID_CODE', 'Invalid code');
      return session({ id: s.id, fullName: s.fullName, email: s.email, role: 'STUDENT' });
    },

    async getStudentByFile(fileNumber) {
      await delay();
      const s = db.students.find((x) => x.fileNumber === fileNumber.trim());
      if (!s) throw new ApiError('STUDENT_NOT_FOUND', 'Student not found', { fileNumber });
      const open = openLoanOf(s.id);
      const pending = pendingRequestOf(s.id);
      return {
        student: clone(s),
        openLoan: open ? toLoan(open) : null,
        canBorrow: !open,
        pendingRequest: pending ? toRequest(pending) : null,
      };
    },

    async registerStudent(input) {
      await delay();
      const email = input.email.trim().toLowerCase();
      const fields = { ...input, email, fullName: input.fullName.trim(), idNumber: input.idNumber.trim() };
      if (!fields.fileNumber || !fields.fullName || !fields.idNumber) {
        throw new ApiError('VALIDATION_ERROR', 'All fields are required');
      }
      if (!email.endsWith('@' + UNIVERSITY_EMAIL_DOMAIN)) {
        throw new ApiError('VALIDATION_ERROR', `Use a university email (@${UNIVERSITY_EMAIL_DOMAIN})`, { field: 'email' });
      }
      if (db.students.some((s) => s.fileNumber === fields.fileNumber)) {
        throw new ApiError('STUDENT_ALREADY_REGISTERED', 'Already registered');
      }
      if (db.students.some((s) => s.email === email)) {
        throw new ApiError('VALIDATION_ERROR', 'Email already used by another student', { field: 'email' });
      }
      const student: Student = { id: nextId('stu'), ...fields };
      db.students.push(student);
      return clone(student);
    },

    async getItemByTag(assetTag) {
      await delay();
      const row = db.items.find((i) => i.assetTag === assetTag.trim());
      if (!row) throw new ApiError('ITEM_NOT_FOUND', 'Item not found', { assetTag });
      return toItem(row);
    },

    createLoan(input, key) {
      return idempotent(`loan:${key}`, () => {
        const student = db.students.find((s) => s.id === input.studentId);
        if (!student) throw new ApiError('STUDENT_NOT_FOUND', 'Student not found');
        // The lending rule. The real server must check this inside the same DB transaction.
        if (openLoanOf(student.id)) throw new ApiError('STUDENT_HAS_OPEN_LOAN', 'Student has unreturned items');
        if (input.lines.length === 0) throw new ApiError('VALIDATION_ERROR', 'No items in checkout');
        if (new Date(input.dueAt).getTime() <= now().getTime()) {
          throw new ApiError('VALIDATION_ERROR', 'Due time must be in the future', { field: 'dueAt' });
        }

        // Validate everything first, then apply, so a failed checkout changes nothing.
        const seenItems = new Set<string>();
        const bulkTotals = new Map<string, number>();
        for (const line of input.lines) {
          if ('itemId' in line) {
            const item = db.items.find((i) => i.id === line.itemId);
            if (!item) throw new ApiError('ITEM_NOT_FOUND', 'Item not found');
            if (item.status !== 'AVAILABLE' || seenItems.has(item.id)) {
              throw new ApiError('ITEM_NOT_AVAILABLE', 'Item not available', { assetTag: item.assetTag });
            }
            seenItems.add(item.id);
          } else {
            const type = typeById(line.itemTypeId);
            if (!type || type.tracked) throw new ApiError('VALIDATION_ERROR', 'Unknown small item type');
            if (!Number.isInteger(line.qty) || line.qty <= 0) throw new ApiError('VALIDATION_ERROR', 'Bad quantity');
            bulkTotals.set(type.id, (bulkTotals.get(type.id) ?? 0) + line.qty);
          }
        }
        for (const [typeId, qty] of bulkTotals) {
          const type = typeById(typeId)!;
          if (qty > type.stockQty) {
            throw new ApiError('INSUFFICIENT_STOCK', 'Not enough stock', { itemTypeId: typeId, available: type.stockQty });
          }
        }

        const lines: LoanLine[] = [];
        for (const itemId of seenItems) {
          const item = db.items.find((i) => i.id === itemId)!;
          item.status = 'ON_LOAN';
          const type = typeById(item.itemTypeId)!;
          lines.push({ id: nextId('line'), itemTypeId: type.id, name: type.name, itemId: item.id, assetTag: item.assetTag, qty: 1, returnedQty: 0, condition: null });
        }
        for (const [typeId, qty] of bulkTotals) {
          const type = typeById(typeId)!;
          type.stockQty -= qty;
          lines.push({ id: nextId('line'), itemTypeId: type.id, name: type.name, itemId: null, assetTag: null, qty, returnedQty: 0, condition: null });
        }

        const row: LoanRow = {
          id: nextId('loan'),
          studentId: student.id,
          createdAt: now().toISOString(),
          dueAt: input.dueAt,
          closedAt: null,
          status: 'OPEN',
          lines,
        };
        db.loans.push(row);
        // The assistant fills the request at the counter (possibly with changes), so the loan completes it.
        for (const r of db.borrowRequests) {
          if (r.studentId === student.id && r.status === 'PENDING') r.status = 'FULFILLED';
        }
        return toLoan(row);
      });
    },

    returnItems(loanId, input, key) {
      return idempotent(`return:${key}`, () => {
        const loan = db.loans.find((l) => l.id === loanId);
        if (!loan || loan.status !== 'OPEN') throw new ApiError('VALIDATION_ERROR', 'Loan is not open');
        if (input.lines.length === 0) throw new ApiError('VALIDATION_ERROR', 'Nothing to return');

        for (const r of input.lines) {
          const line = loan.lines.find((l) => l.id === r.lineId);
          if (!line) throw new ApiError('ITEM_NOT_IN_LOAN', 'Line not in this loan');
          const outstanding = line.qty - line.returnedQty;
          if (!Number.isInteger(r.returnedQty) || r.returnedQty <= 0 || r.returnedQty > outstanding) {
            throw new ApiError('VALIDATION_ERROR', 'Bad returned quantity', { lineId: line.id });
          }
        }

        for (const r of input.lines) {
          const line = loan.lines.find((l) => l.id === r.lineId)!;
          line.returnedQty += r.returnedQty;
          // Keep the worst condition seen for this line.
          line.condition = line.condition === 'DAMAGED' ? 'DAMAGED' : r.condition;
          const note = r.condition === 'DAMAGED' ? r.note?.trim().slice(0, 500) : undefined;
          if (note) line.note = line.note ? `${line.note}; ${note}` : note;
          if (line.itemId) {
            db.items.find((i) => i.id === line.itemId)!.status = r.condition === 'DAMAGED' ? 'DAMAGED' : 'AVAILABLE';
          } else if (r.condition === 'GOOD') {
            typeById(line.itemTypeId)!.stockQty += r.returnedQty;
          }
        }

        const closed = loan.lines.every((l) => l.returnedQty >= l.qty);
        if (closed) {
          loan.status = 'CLOSED';
          loan.closedAt = now().toISOString();
        }
        return { loan: toLoan(loan), closed };
      });
    },

    async listLoans({ overdueOnly }) {
      await delay();
      const t = now().getTime();
      return db.loans
        .filter((l) => l.status === 'OPEN' && (!overdueOnly || new Date(l.dueAt).getTime() < t))
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
        .map(toLoan);
    },

    async listItemTypes({ search, category }) {
      await delay();
      const q = search?.trim().toLowerCase();
      return db.itemTypes
        .filter((t) => (!q || t.name.toLowerCase().includes(q)) && (!category || t.category === category))
        .map(summarize)
        .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    },

    async getItemType(id) {
      await delay();
      const t = typeById(id);
      if (!t) throw new ApiError('ITEM_NOT_FOUND', 'Item type not found');
      const units = db.items
        .filter((i) => i.itemTypeId === t.id && i.status !== 'RETIRED')
        .map((i) => ({ id: i.id, assetTag: i.assetTag, status: i.status }))
        .sort((a, b) => a.assetTag.localeCompare(b.assetTag));
      // Who holds what is personal data: staff only.
      const holders: Holder[] =
        getRole() === 'ASSISTANT'
          ? db.loans
              .filter((l) => l.status === 'OPEN')
              .flatMap((l) =>
                l.lines
                  .filter((line) => line.itemTypeId === t.id && line.qty > line.returnedQty)
                  .map((line) => {
                    const s = studentById(l.studentId);
                    return { loanId: l.id, fullName: s.fullName, fileNumber: s.fileNumber, assetTag: line.assetTag, qty: line.qty - line.returnedQty, dueAt: l.dueAt };
                  }),
              )
              .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
          : [];
      return { ...summarize(t), units, holders };
    },

    async listBorrowRequests({ status }) {
      await delay();
      requireStaff();
      return db.borrowRequests
        .filter((r) => !status || r.status === status)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(toStaffRequest);
    },

    async declineBorrowRequest(id, note) {
      await delay();
      requireStaff();
      const row = db.borrowRequests.find((r) => r.id === id);
      if (!row) throw new ApiError('VALIDATION_ERROR', 'Request not found');
      if (row.status !== 'PENDING') throw new ApiError('VALIDATION_ERROR', 'Request is no longer pending');
      row.status = 'DECLINED';
      row.note = note?.trim().slice(0, 300) || null;
      return toStaffRequest(row);
    },

    async logScanEvents(events) {
      await delay();
      if (getRole() !== 'ASSISTANT') throw new ApiError('FORBIDDEN', 'Staff only');
      db.scanEvents.push(...clone(events));
    },

    async myLoans() {
      await delay();
      const userId = getUserId();
      if (!userId) throw new ApiError('UNAUTHORIZED', 'Not signed in');
      return db.loans
        .filter((l) => l.studentId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(toLoan);
    },

    async myBorrowRequests() {
      await delay();
      const studentId = currentStudentId();
      return db.borrowRequests
        .filter((r) => r.studentId === studentId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(toRequest);
    },

    createBorrowRequest(input, key) {
      return idempotent(`request:${key}`, () => {
        const studentId = currentStudentId();
        // Same lending rule as checkout: nothing new until everything borrowed is returned.
        if (openLoanOf(studentId)) throw new ApiError('STUDENT_HAS_OPEN_LOAN', 'Student has unreturned items');
        if (pendingRequestOf(studentId)) {
          throw new ApiError('REQUEST_ALREADY_PENDING', 'Request already pending');
        }
        if (input.lines.length === 0) throw new ApiError('VALIDATION_ERROR', 'No items in request');
        const seen = new Set<string>();
        const lines = input.lines.map((line) => {
          const type = typeById(line.itemTypeId);
          if (!type) throw new ApiError('ITEM_NOT_FOUND', 'Item type not found');
          if (seen.has(type.id)) throw new ApiError('VALIDATION_ERROR', 'Item listed twice', { itemTypeId: type.id });
          seen.add(type.id);
          if (!Number.isInteger(line.qty) || line.qty <= 0) throw new ApiError('VALIDATION_ERROR', 'Bad quantity');
          const available = summarize(type).availableQty;
          if (line.qty > available) {
            throw new ApiError('INSUFFICIENT_STOCK', 'Not enough stock', { itemTypeId: type.id, available });
          }
          return { itemTypeId: type.id, name: type.name, qty: line.qty };
        });
        const row: BorrowRequestRow = {
          id: nextId('req'),
          studentId,
          status: 'PENDING',
          createdAt: now().toISOString(),
          lines,
        };
        db.borrowRequests.push(row);
        return toRequest(row);
      });
    },

    async cancelBorrowRequest(id) {
      await delay();
      const studentId = currentStudentId();
      const row = db.borrowRequests.find((r) => r.id === id && r.studentId === studentId);
      if (!row) throw new ApiError('VALIDATION_ERROR', 'Request not found');
      if (row.status !== 'PENDING') throw new ApiError('VALIDATION_ERROR', 'Request is no longer pending');
      row.status = 'CANCELLED';
      return toRequest(row);
    },
  };
}
