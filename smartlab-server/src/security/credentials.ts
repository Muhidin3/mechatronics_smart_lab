import { randomBytes, scrypt, createHmac, timingSafeEqual } from "node:crypto";
import { check } from "../http/common.ts";
export const token = () => randomBytes(32).toString("hex");

export function codeHasher(env: NodeJS.ProcessEnv) {
  const key = env.CODE_SECRET;
  if (
    (env.NODE_ENV === "production" || key !== undefined) &&
    !key?.match(/^[a-f0-9]{64}$/i)
  )
    throw Error("Set CODE_SECRET to 32 random bytes encoded as hex");
  const secret = key ? Buffer.from(key, "hex") : randomBytes(32);
  return (email: string, purpose: string, code: string) =>
    createHmac("sha256", secret)
      .update(JSON.stringify([email, purpose, code]))
      .digest("hex");
}
export function matches(stored: string, expected: string) {
  return (
    stored.length === expected.length &&
    timingSafeEqual(Buffer.from(stored), Buffer.from(expected))
  );
}

// Bound memory in use by concurrent password checks.
let active = 0;
export async function derive(password: string, salt: string) {
  check(active < 4, "SERVICE_BUSY", 503);
  active++;
  try {
    return await new Promise<Buffer>((resolve, reject) =>
      scrypt(password, salt, 64, { N: 32768, maxmem: 67108864 }, (err, key) =>
        err ? reject(err) : resolve(key),
      ),
    );
  } finally {
    active--;
  }
}
export async function hashPassword(password: string) {
  const salt = token();
  return salt + "." + (await derive(password, salt)).toString("hex");
}
