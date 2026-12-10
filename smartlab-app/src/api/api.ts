import {
  BorrowRequest,
  CreateBorrowRequestInput,
  CreateLoanInput,
  Item,
  ItemType,
  ItemTypeDetail,
  Loan,
  RegisterStudentInput,
  ReturnInput,
  ReturnResult,
  ScanEvent,
  StaffBorrowRequest,
  Session,
  Student,
  StudentLookup,
} from './types';

/**
 * Everything the app can ask the server. Two implementations:
 * - `httpApi` talks to the real Node.js server (api/http-api.ts)
 * - `mockApi` runs in memory on the phone, for development before the server exists (api/mock-api.ts)
 */
export interface SmartLabApi {
  // Auth
  loginStaff(email: string, password: string): Promise<Session>;
  requestStudentCode(email: string): Promise<void>;
  verifyStudentCode(email: string, code: string): Promise<Session>;

  // Counter (lab assistant)
  getStudentByFile(fileNumber: string): Promise<StudentLookup>;
  registerStudent(input: RegisterStudentInput): Promise<Student>;
  getItemByTag(assetTag: string): Promise<Item>;
  createLoan(input: CreateLoanInput, idempotencyKey: string): Promise<Loan>;
  returnItems(loanId: string, input: ReturnInput, idempotencyKey: string): Promise<ReturnResult>;
  listLoans(filter: { overdueOnly?: boolean }): Promise<Loan[]>;
  /** Oldest first, so the queue is served in order. */
  listBorrowRequests(filter: { status?: 'PENDING' }): Promise<StaffBorrowRequest[]>;
  /** Only a PENDING request can be declined. `note` is shown to the student. */
  declineBorrowRequest(id: string, note?: string): Promise<StaffBorrowRequest>;
  /** Best effort; only used to measure scan success during the pilot. */
  logScanEvents(events: ScanEvent[]): Promise<void>;

  // Shared
  listItemTypes(filter: { search?: string; category?: string }): Promise<ItemType[]>;
  /** One item type with its labelled units. `holders` is only filled in for staff. */
  getItemType(id: string): Promise<ItemTypeDetail>;

  // Student
  myLoans(): Promise<Loan[]>;
  /** Newest first. */
  myBorrowRequests(): Promise<BorrowRequest[]>;
  createBorrowRequest(input: CreateBorrowRequestInput, idempotencyKey: string): Promise<BorrowRequest>;
  /** Only a PENDING request can be cancelled. */
  cancelBorrowRequest(id: string): Promise<BorrowRequest>;
}
