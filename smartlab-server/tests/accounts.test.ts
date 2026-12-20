import http from "supertest";
import test from "node:test";
import assert from "node:assert/strict";
import { database } from "../src/db/db.ts";
import { build } from "../src/app.ts";
import { hashPassword } from "../src/security/credentials.ts";

test("student signup and password recovery", async (t) => {
  const db = await database(null, "memory://");
  const inbox: { to: string; subject: string; code: string }[] = [];
  const app = await build(db, async (to, subject, text) =>
    inbox.push({ to, subject, code: text.slice(0, 6) }),
  );
  t.after(async () => {
    await db.close();
  });
  async function post(
    path: string,
    payload: object,
    status = 200,
    token?: string,
  ) {
    const res = await http(app)
      .post("/api/v1/" + path)
      .set(token ? { authorization: "Bearer " + token } : {})
      .send(payload);
    assert.equal(res.statusCode, status, path + " " + res.text.slice(0, 100));
    return res.body;
  }
  const email = "new@aau.edu.et";
  const signup = {
    firstName: " New ",
    lastName: "Student",
    idNumber: "ugr/3290/12",
    email: email.toUpperCase(),
  };
  for (const invalid of [
    { firstName: " " },
    { lastName: "" },
    { idNumber: undefined },
    { idNumber: "UG1/3290/12" },
    { idNumber: "UGR/329/12" },
    { idNumber: "UGR/3290/123" },
    { idNumber: "UGR-3290-12" },
    { email: "a@aau.edu.et.org" },
    { email: "a@sub.aau.edu.et" },
    { email: "a@@aau.edu.et" },
    { role: "ASSISTANT" },
  ]) {
    await post("auth/register", { ...signup, ...invalid }, 400);
  }
  await post("auth/forgot-password", { email });
  assert.equal(inbox.length, 0);
  await post("auth/register", signup);
  await post("auth/register", signup);
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].to, email);
  const password = "first example password";
  const confirm = { email, password, code: inbox[0].code };
  await post("auth/login", { email, password }, 401);
  await post("auth/reset-password", confirm, 401);
  await post("auth/register/confirm", { ...confirm, code: "000000" }, 401);
  await post("auth/register/confirm", confirm);
  await post("auth/register/confirm", confirm, 401);
  await post("auth/register", signup);
  assert.equal(inbox.length, 1);
  const session = await post("auth/login", { email, password });
  assert.equal(session.user.role, "STUDENT");
  assert.equal(session.user.fullName, "New Student");
  const student = await db.run((q) =>
    q.one("select * from students where email=$1", email),
  );
  assert.ok(student);
  assert.equal(student.idNumber, "UGR/3290/12");
  assert.equal(student.fileNumber, "");
  await post("auth/forgot-password", { email });
  const reset = {
    email,
    code: inbox.at(-1)!.code,
    password: "new example password",
  };
  await post("auth/reset-password", { ...reset, password: "short" }, 400);
  await post("auth/reset-password", reset);
  await post("auth/reset-password", reset, 401);
  await post("auth/refresh", { refreshToken: session.refreshToken }, 401);
  await post("auth/login", { email, password }, 401);
  await post("auth/login", { email, password: reset.password });
  const staff = {
    email: "staff@example.org",
    password: "staff example password",
  };
  const hash = await hashPassword(staff.password);
  await db.run((q) =>
    q.one(
      `insert into users(email,password,role,"fullName") values($1,$2,'ASSISTANT','Staff')`,
      staff.email,
      hash,
    ),
  );
  const assistant = await post("auth/login", staff);
  const enrolled = await post(
    "students",
    {
      email,
      fullName: "New Student",
      fileNumber: "UGR/3290/12",
      idNumber: "UGR/3290/12",
    },
    200,
    assistant.accessToken,
  );
  assert.equal(enrolled.id, session.user.id);
  await post("auth/forgot-password", { email: staff.email });
  const expired = { ...reset, email: staff.email, code: inbox.at(-1)!.code };
  await db.run((q) =>
    q.one("update account_requests set issued=now()-interval '11 minutes'"),
  );
  await post("auth/reset-password", expired, 401);
  await post("auth/forgot-password", { email: staff.email });
  for (let i = 0; i < 5; i++)
    await post("auth/reset-password", { ...expired, code: "000000" }, 401);
  await post(
    "auth/reset-password",
    { ...expired, code: inbox.at(-1)!.code },
    401,
  );
});
