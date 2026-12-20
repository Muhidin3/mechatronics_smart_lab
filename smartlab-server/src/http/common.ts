import { z } from "zod";
import { createHash } from "node:crypto";

export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const field = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((v) => !v.includes("\0"));
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const qty = z.int().positive().max(1000000);
export const date = z.iso.datetime({ offset: true });
export const staff = "ASSISTANT",
  student = "STUDENT";
export function check(
  ok: unknown,
  code = "VALIDATION_ERROR",
  status = 400,
  details?: Record<string, unknown>,
): asserts ok {
  if (!ok) throw new ApiError(code, status, details);
}

export class ApiError extends Error {
  readonly apiCode: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;
  constructor(code: string, status: number, details?: Record<string, unknown>) {
    super(code.replaceAll("_", " "));
    this.apiCode = code;
    this.status = status;
    this.details = details;
  }
}
