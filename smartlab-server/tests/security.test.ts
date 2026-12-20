import test from "node:test";
import assert from "node:assert/strict";
import http from "supertest";
import { build } from "../src/app.ts";
import { codeHasher, matches, token } from "../src/security/credentials.ts";
import { digest } from "../src/http/common.ts";
import { mailer } from "../src/services/mail.ts";

function client() {
  return http(
    build(
      {
        async run() {
          throw new Error("private database diagnostic");
        },
        async close() {},
      },
      async () => {},
    ),
  );
}

test("production requires a secret and codes are bound to email and purpose", () => {
  const prod = { NODE_ENV: "production" };
  assert.throws(() => codeHasher(prod), /CODE_SECRET/);
  assert.throws(
    () => codeHasher({ ...prod, CODE_SECRET: "short" }),
    /CODE_SECRET/,
  );
  const env = { ...prod, CODE_SECRET: token() };
  const hash = codeHasher(env);
  const email = "test@example.org",
    code = "123456";
  const saved = hash(email, "login", code);
  assert.ok(matches(saved, codeHasher(env)(email, "login", code)));
  for (const other of [
    digest(code),
    hash(email, "reset", code),
    hash("other@example.org", "login", code),
    codeHasher({})(email, "login", code),
  ])
    assert.ok(!matches(saved, other));
  assert.throws(() => mailer({ ...prod, MAIL_MODE: "console" }));
  assert.throws(
    () => mailer({ ...prod, SMTP_URL: "smtp://example.org", MAIL_FROM: email }),
    /smtps/,
  );
});

test("errors omit internals and include security headers", async () => {
  const api = client();
  const res = await api
    .get("/health")
    .expect(500)
    .expect("Cache-Control", "no-store")
    .expect("X-Content-Type-Options", "nosniff");
  assert.equal(res.headers["x-powered-by"], undefined);
  assert.deepEqual(res.body, { code: "UNKNOWN", message: "Service error" });
  await api.get("/missing").expect("Content-Type", /json/).expect(404);
  await api
    .get("/api/v1/loans")
    .set("Authorization", "Bearer invalid")
    .expect(401);
});

test("JSON parsing rejects malformed, oversized, compressed and non-JSON bodies", async () => {
  const login = () => client().post("/api/v1/auth/login");
  const res = await login()
    .type("json")
    .send('{"password":"private"')
    .expect(400);
  assert.deepEqual(res.body, {
    code: "VALIDATION_ERROR",
    message: "Invalid request",
  });
  await login()
    .send({ password: "x".repeat(8192) })
    .expect(413);
  await login().set("Content-Encoding", "gzip").send({}).expect(415);
  await login().type("text").send("{}").expect(415);
});

test("forwarding headers cannot bypass the per-route login limit", async () => {
  const api = client();
  for (let i = 1; i <= 21; i++) {
    const res = await api
      .post("/api/v1/auth/login")
      .set("X-Forwarded-For", "192.0.2." + i)
      .send({})
      .expect(i <= 20 ? 400 : 429);
    if (i === 21) assert.ok(Number(res.headers["retry-after"]) > 0);
  }
  await api.post("/api/v1/auth/refresh").send({}).expect(400);
});
