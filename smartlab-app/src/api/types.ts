import { z } from 'zod';

/**
 * Data shapes shared with the server (see SmartLab_Mobile_App_Architecture.md, sections 8 and 9).
 * Keep these in sync with the Node.js API; ideally move them to a shared package later.
 */

export const RoleSchema = z.enum(['ASSISTANT', 'STUDENT']);
export type Role = z.infer<typeof RoleSchema>;

export const UserSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  role: RoleSchema,
});
export type User = z.infer<typeof UserSchema>;

export const SessionSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: UserSchema,
});
export type Session = z.infer<typeof SessionSchema>;

export const StudentSchema = z.object({
  id: z.string(),
  fileNumber: z.string(),
  idNumber: z.string(),
  fullName: z.string(),
  email: z.string(),
});
export type Student = z.infer<typeof StudentSchema>;

export const ItemTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  /** true = every unit has its own QR label; false = tracked by quantity only. */
  tracked: z.boolean(),
  availableQty: z.number().int(),
  totalQty: z.number().int(),
});
export type ItemType = z.infer<typeof ItemTypeSchema>;

export const ItemStatusSchema = z.enum(['AVAILABLE', 'ON_LOAN', 'DAMAGED', 'RETIRED']);
export type ItemStatus = z.infer<typeof ItemStatusSchema>;

export const ItemSchema = z.object({
  id: z.string(),
  assetTag: z.string(),
  itemTypeId: z.string(),
  typeName: z.string(),
  status: ItemStatusSchema,
});
export type Item = z.infer<typeof ItemSchema>;

export const ConditionSchema = z.enum(['GOOD', 'DAMAGED']);
export type Condition = z.infer<typeof ConditionSchema>;

export const LoanLineSchema = z.object({
  id: z.string(),
  itemTypeId: z.string(),
  name: z.string(),
  /** Set for labelled (tracked) items only. */
  itemId: z.string().nullable(),
  assetTag: z.string().nullable(),
  qty: z.number().int(),
  returnedQty: z.number().int(),
  condition: ConditionSchema.nullable(),
  /** What the lab assistant wrote about damage on return, if anything. */
  note: z.string().nullable().optional(),
});
export type LoanLine = z.infer<typeof LoanLineSchema>;

export const LoanSchema = z.object({
  id: z.string(),
  student: StudentSchema,
  createdAt: z.string(),
  dueAt: z.string(),
  closedAt: z.string().nullable(),
  status: z.enum(['OPEN', 'CLOSED']),
  lines: z.array(LoanLineSchema),
});
export type Loan = z.infer<typeof LoanSchema>;

/** One labelled unit of an item type, as shown on the item detail screen. */
export const ItemUnitSchema = z.object({
  id: z.string(),
  assetTag: z.string(),
  status: ItemStatusSchema,
});
export type ItemUnit = z.infer<typeof ItemUnitSchema>;

/** Who currently has some of this item type. The server must send an empty list to students. */
export const HolderSchema = z.object({
  loanId: z.string(),
  fullName: z.string(),
  fileNumber: z.string(),
  /** Set for labelled items; null for small items lent by quantity. */
  assetTag: z.string().nullable(),
  qty: z.number().int(),
  dueAt: z.string(),
});
export type Holder = z.infer<typeof HolderSchema>;

export const ItemTypeDetailSchema = ItemTypeSchema.extend({
  units: z.array(ItemUnitSchema),
  holders: z.array(HolderSchema),
});
export type ItemTypeDetail = z.infer<typeof ItemTypeDetailSchema>;

export const StudentLookupSchema = z.object({
  student: StudentSchema,
  openLoan: LoanSchema.nullable(),
  canBorrow: z.boolean(),
});
export type StudentLookup = z.infer<typeof StudentLookupSchema>;

export const ReturnResultSchema = z.object({
  loan: LoanSchema,
  closed: z.boolean(),
});
export type ReturnResult = z.infer<typeof ReturnResultSchema>;

// ---- Request bodies ----

export type RegisterStudentInput = {
  fileNumber: string;
  idNumber: string;
  fullName: string;
  email: string;
};

export type CheckoutLineInput = { itemId: string } | { itemTypeId: string; qty: number };

export type CreateLoanInput = {
  studentId: string;
  dueAt: string;
  lines: CheckoutLineInput[];
  /** When the ID card was scanned; lets the server measure checkout time (≤ 60 s target). */
  checkoutStartedAt: string;
};

export type ReturnLineInput = {
  lineId: string;
  returnedQty: number;
  condition: Condition;
  /** Optional description of the damage. */
  note?: string;
};

export type ReturnInput = { lines: ReturnLineInput[] };

/**
 * One QR scan, for measuring the >= 90% scan success target during the pilot.
 * `source: 'manual'` means the code had to be typed because the camera could not read it.
 */
export type ScanEvent = {
  at: string;
  screen: ScanScreen;
  source: 'camera' | 'manual';
  kind: 'student' | 'item' | 'unknown';
};
export type ScanScreen = 'checkout-student' | 'checkout-item' | 'return-student' | 'return-item' | 'register';

/** Small helper used by screens. */
export function isOverdue(loan: Pick<Loan, 'dueAt' | 'status'>, now = new Date()): boolean {
  return loan.status === 'OPEN' && new Date(loan.dueAt).getTime() < now.getTime();
}

export function outstandingQty(line: LoanLine): number {
  return line.qty - line.returnedQty;
}


const required = z.string().trim().min(1);
export const NoteSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), text: required.max(6000) }),
  z.object({ kind: z.literal('pdf'), name: required, base64: z.string().max(2796204).startsWith('JVBERi0').regex(/^[A-Za-z0-9+/]+={0,2}$/) }),
]);
export type ConceptNote = z.infer<typeof NoteSchema>;
const unique = (values: string[]) => new Set(values.map(v => v.toLowerCase())).size === values.length;
export const ProjectInputSchema = z.object({
  title: required.max(120),
  members: z.array(required.max(100)).min(1).refine(unique),
  note: NoteSchema,
  items: z.array(z.object({ itemTypeId: required, qty: z.number().int().positive() })).min(1)
    .refine(items => unique(items.map(i => i.itemTypeId))),
});
export type ProjectInput = z.infer<typeof ProjectInputSchema>;
export const DecisionSchema = z.object({
  status: z.enum(['APPROVED', 'DECLINED']),
  feedback: z.string().trim().max(500),
});
export type Decision = z.infer<typeof DecisionSchema>;
export const ProjectSchema = ProjectInputSchema.omit({ note: true }).extend({
  id: required, student: StudentSchema, createdAt: required,
  note: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('text'), text: required }),
    z.object({ kind: z.literal('pdf'), name: required }),
  ]),
  items: z.array(z.object({ itemTypeId: required, name: required, qty: z.number().int().positive() })),
  status: z.enum(['PENDING', 'APPROVED', 'DECLINED']),
  feedback: z.string(),
});
export type Project = z.infer<typeof ProjectSchema>;
