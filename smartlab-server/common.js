import { z } from "zod";
import { createHash } from "node:crypto";

export const digest = (value) =>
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
export function check(ok, code = "VALIDATION_ERROR", status = 400, details) {
  if (!ok)
    throw Object.assign(new Error(code.replaceAll("_", " ")), {
      apiCode: code,
      status,
      details,
    });
}
