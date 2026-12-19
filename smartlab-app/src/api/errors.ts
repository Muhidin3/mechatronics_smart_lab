export type ApiErrorCode =
  | 'STUDENT_NOT_FOUND'
  | 'STUDENT_ALREADY_REGISTERED'
  | 'STUDENT_HAS_OPEN_LOAN'
  | 'ITEM_NOT_FOUND'
  | 'ITEM_NOT_AVAILABLE'
  | 'INSUFFICIENT_STOCK'
  | 'ITEM_NOT_IN_LOAN'
  | 'REQUEST_ALREADY_PENDING'
  | 'VALIDATION_ERROR'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_CODE'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NETWORK_ERROR'
  | 'UNKNOWN';

export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message: string,
    public details?: Record<string, unknown>,
    public status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const friendly: Record<ApiErrorCode, string> = {
  STUDENT_NOT_FOUND: 'This student is not registered yet.',
  STUDENT_ALREADY_REGISTERED: 'A student with this ID card is already registered.',
  STUDENT_HAS_OPEN_LOAN: 'This student must return borrowed items before borrowing again.',
  ITEM_NOT_FOUND: 'This item label is not in the catalog.',
  ITEM_NOT_AVAILABLE: 'This item is not available (already on loan, damaged or retired).',
  INSUFFICIENT_STOCK: 'Not enough of this item in stock.',
  ITEM_NOT_IN_LOAN: 'This item was not borrowed by this student.',
  REQUEST_ALREADY_PENDING: 'You already have a pending request. Cancel it to make a new one.',
  VALIDATION_ERROR: 'Some information is missing or invalid.',
  INVALID_CREDENTIALS: 'Wrong email or password.',
  INVALID_CODE: 'That code is wrong or has expired.',
  UNAUTHORIZED: 'Your session has expired. Please sign in again.',
  FORBIDDEN: 'You do not have permission to do this.',
  NETWORK_ERROR: 'No connection to the server. Check the internet and try again.',
  UNKNOWN: 'Something went wrong. Please try again.',
};

/** Turns any thrown value into a message that can be shown to the lab assistant or student. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return friendly[err.code] ?? err.message;
  return friendly.UNKNOWN;
}

export function isApiError(err: unknown, code?: ApiErrorCode): err is ApiError {
  return err instanceof ApiError && (code === undefined || err.code === code);
}
