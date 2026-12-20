import {
  Project, ProjectInput, Decision, ConceptNote,
  CreateLoanInput,
  Item,
  ItemType,
  ItemTypeDetail,
  Loan,
  RegisterStudentInput,
  ReturnInput,
  ReturnResult,
  ScanEvent,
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
  /** Best effort; only used to measure scan success during the pilot. */
  logScanEvents(events: ScanEvent[]): Promise<void>;

  listProjects(): Promise<Project[]>;
  submitProject(input: ProjectInput, key: string): Promise<Project>;
  reviewProject(id: string, decision: Decision): Promise<Project>;
  getNote(id: string): Promise<ConceptNote>;

  // Shared
  listItemTypes(filter: { search?: string; category?: string }): Promise<ItemType[]>;
  /** One item type with its labelled units. `holders` is only filled in for staff. */
  getItemType(id: string): Promise<ItemTypeDetail>;

  // Student
  myLoans(): Promise<Loan[]>;
}
