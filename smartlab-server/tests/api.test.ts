import http from "supertest";
import test from "node:test";
import assert from "node:assert/strict";
import { database } from "../src/db/db.ts";
import { build } from "../src/app.ts";
import { hashPassword } from "../src/security/credentials.ts";
import { deliver } from "../src/services/mail.ts";

test("SmartLab HTTP workflows", async (t) => {
  const db = await database(null, "memory://");
  const inbox: { to: string; subject: string; text: string }[] = [];
  const send = async (to: string, subject: string, text: string) =>
    inbox.push({ to, subject, text });
  const app = await build(db, send);
  t.after(async () => {
    await db.close();
  });
  const staff = { email: "staff@example.org", password: "test password" };
  const password = await hashPassword(staff.password);
  await db.run((q) =>
    q.one(
      `insert into users(email,password,role,"fullName") values($1,$2,'ASSISTANT','Staff')`,
      staff.email,
      password,
    ),
  );

  async function api(
    path: string,
    token: string | null,
    payload?: object,
    key?: string | null,
    status = 200,
    method: "POST" | "PATCH" | "GET" = payload ? "POST" : "GET",
  ) {
    const headers: Record<string, string> = {};
    if (token) headers.authorization = "Bearer " + token;
    if (key) headers["idempotency-key"] = key;
    const verb =
      method === "GET" ? "get" : method === "PATCH" ? "patch" : "post";
    const res = await http(app)
      [verb]("/api/v1/" + path)
      .set(headers)
      .send(payload);
    assert.equal(res.statusCode, status, path + " " + res.text.slice(0, 300));
    return res.body;
  }
  const session = await api("auth/login", null, staff);
  const a = session.accessToken;
  const student = {
    fullName: "A",
    email: "a@aau.edu.et",
    fileNumber: "UGR/1234/15",
    idNumber: "AA",
  };
  const s = await api("students", a, student);
  const other = await api("students", a, {
    ...student,
    email: "b@aau.edu.et",
    fileNumber: "B",
    idNumber: "BB",
  });
  async function login(email: string) {
    await api("auth/student/request-code", null, { email });
    const code = inbox.at(-1)!.text.slice(0, 6);
    await api(
      "auth/student/verify-code",
      null,
      { email, code: "000000" },
      null,
      401,
    );
    const user = await api("auth/student/verify-code", null, { email, code });
    await api("auth/student/verify-code", null, { email, code }, null, 401);
    return user.accessToken;
  }
  const b = await login(s.email),
    c = await login(other.email);
  await t.test("permissions, registration and encoded QR lookup", async () => {
    await api("students", a, student, null, 409);
    await api(
      "students",
      a,
      { ...student, email: "student@example.org" },
      null,
      400,
    );
    await api("loans", b, undefined, null, 403);
    await api("me/loans", a, undefined, null, 403);
    await api("item-types", null, undefined, null, 401);
    assert.equal(
      (await api("students/by-file/UGR%2F1234%2F15", a)).canBorrow,
      true,
    );
    await api("scan-events", a, {
      events: [
        {
          at: new Date().toISOString(),
          screen: "checkout-item",
          source: "camera",
          kind: "item",
        },
      ],
    });
    assert.equal((await api("metrics", a)).cameraReads, 1);
  });
  const led = await api("item-types", a, {
    name: "LED",
    tracked: false,
    stock: 10,
    category: "Components",
  });
  const board = await api("item-types", a, {
    name: "Board",
    tracked: true,
    category: "Boards",
  });
  const item = await api("items", a, {
    assetTag: "ARD-1",
    itemTypeId: board.id,
  });
  const tag = () => api("items/by-tag/ARD-1", a);
  const stock = async () =>
    (await api("item-types?search=led", b))[0].availableQty;
  const note = {
    kind: "pdf",
    name: "plan.pdf",
    base64: Buffer.from("%PDF-1.5\n%%EOF").toString("base64"),
  };
  const request = {
    title: "Lamp",
    members: ["A"],
    items: [{ itemTypeId: led.id, qty: 10 }],
    note,
  };
  const p = await api("projects", b, request, "proposal");
  const review = "projects/" + p.id + "/review";
  const decision = { status: "APPROVED", feedback: "OK" };
  await t.test("project privacy, validation and replay", async () => {
    assert.equal(p.note.base64, undefined);
    assert.equal((await api("projects", b, request, "proposal")).id, p.id);
    assert.deepEqual(await api("projects", c), []);
    assert.deepEqual(await api("projects/" + p.id + "/note", a), note);
    await api("projects/" + p.id + "/note", c, undefined, null, 403);
    await api("projects", b, { ...request, members: ["A", "a"] }, "dup", 400);
    await api(review, b, decision, null, 403);
  });
  const loanInput = {
    studentId: s.id,
    dueAt: new Date(Date.now() + 36 * 3600000).toISOString(),
    checkoutStartedAt: new Date().toISOString(),
    lines: [{ itemId: item.id }, { itemTypeId: led.id, qty: 4 }],
  };
  await t.test("stock conflict rolls back earlier lines", async () => {
    await api(
      "loans",
      a,
      {
        ...loanInput,
        lines: [...loanInput.lines, { itemTypeId: led.id, qty: 7 }],
      },
      "bad",
      409,
    );
    assert.equal((await tag()).status, "AVAILABLE");
    assert.equal(await stock(), 10);
    assert.deepEqual(await api("loans", a), []);
  });
  const [loan, replay] = await Promise.all(
    [1, 2].map(() => api("loans", a, loanInput, "checkout")),
  );
  await t.test("atomic retries and ownership", async () => {
    assert.deepEqual(loan, replay);
    await api(
      "loans",
      a,
      { ...loanInput, studentId: other.id },
      "checkout",
      409,
    );
    await api(
      "loans",
      a,
      { ...loanInput, studentId: other.id },
      "conflict",
      409,
    );
    assert.equal(
      (await api("loans", a, loanInput, "second", 409)).code,
      "STUDENT_HAS_OPEN_LOAN",
    );
    assert.equal(await stock(), 6);
    assert.equal((await api("me/loans", b))[0].student.id, s.id);
    assert.deepEqual(await api("me/loans", c), []);
    assert.deepEqual((await api("item-types/" + led.id, b)).holders, []);
    assert.equal((await api("item-types/" + led.id, a)).holders[0].qty, 4);
    await api(review, a, decision, null, 409);
    await deliver(db, send);
    assert.equal(inbox.at(-1)!.subject, "Checkout confirmed");
  });
  await t.test(
    "competing checkout cannot take remaining stock twice",
    async () => {
      const inputs = [1, 2].map((n) =>
        http(app)
          .post("/api/v1/loans")
          .set({ authorization: "Bearer " + a, "idempotency-key": "race" + n })
          .send({
            ...loanInput,
            studentId: other.id,
            lines: [{ itemTypeId: led.id, qty: 6 }],
          }),
      );
      const results = await Promise.all(inputs);
      assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 409]);
      assert.equal(await stock(), 0);
      const won = results.find((r) => r.statusCode === 200)!.body;
      await api(
        "loans/" + won.id + "/returns",
        a,
        {
          lines: [
            { lineId: won.lines[0].id, returnedQty: 6, condition: "GOOD" },
          ],
        },
        "race-return",
      );
      assert.equal(await stock(), 6);
    },
  );
  const path = "loans/" + loan.id + "/returns";
  const bulk = loan.lines.find((l: { itemId: string | null }) => !l.itemId),
    unit = loan.lines.find((l: { itemId: string | null }) => l.itemId);
  const damaged = {
    lineId: bulk.id,
    returnedQty: 1,
    condition: "DAMAGED",
    note: "Broken",
  };
  const good = { lineId: unit.id, returnedQty: 1, condition: "GOOD" };
  await t.test("partial damage, rollback and closure", async () => {
    await api(
      path,
      a,
      { lines: [good, { ...damaged, returnedQty: 5 }] },
      "bad-return",
      400,
    );
    assert.equal((await tag()).status, "ON_LOAN");
    const partial = await api(path, a, { lines: [damaged] }, "partial");
    assert.equal(partial.closed, false);
    assert.deepEqual(
      await api(path, a, { lines: [damaged] }, "partial"),
      partial,
    );
    const final = await api(
      path,
      a,
      { lines: [good, { ...good, lineId: bulk.id, returnedQty: 3 }] },
      "final",
    );
    assert.equal(final.closed, true);
    assert.equal(
      final.loan.lines.find((l: { itemId: string | null }) => !l.itemId).note,
      "Broken",
    );
    assert.equal((await tag()).status, "AVAILABLE");
    assert.equal(await stock(), 9);
    assert.equal((await api("returns", a)).length, 4);
    await api("item-types/" + led.id, a, { stock: 10 }, null, 200, "PATCH");
    assert.equal((await api(review, a, decision)).status, "APPROVED");
    await api(review, a, decision, null, 409);
    assert.equal(await stock(), 10);
  });
  await t.test(
    "reminders, overdue filtering and no duplicate notices",
    async () => {
      const next = await api("loans", a, loanInput, "new");
      await db.run((q) =>
        q.one(
          "update mail set scheduled=now() where deadline and subject!='Loan overdue'",
        ),
      );
      await deliver(db, send);
      assert.equal(
        inbox.filter((m) => m.subject.includes("24 hours")).length,
        1,
      );
      await db.run((q) =>
        q.one('update loans set "dueAt"=now() where id=$1', next.id),
      );
      await db.run((q) =>
        q.one("update mail set scheduled=now() where deadline"),
      );
      await deliver(db, send);
      await deliver(db, send);
      assert.equal(inbox.filter((m) => m.subject === "Loan overdue").length, 1);
      assert.equal((await api("loans?status=OPEN&overdue=true", a)).length, 1);
    },
  );
  await t.test(
    "expired tokens, code lockout and authentication throttling",
    async () => {
      await db.run((q) =>
        q.one("update sessions set expires=now() where owner=$1", other.id),
      );
      await api("me/loans", c, undefined, null, 401);
      const email = other.email;
      await api("auth/student/request-code", null, { email });
      const code = inbox.at(-1)!.text.slice(0, 6);
      for (let i = 0; i < 5; i++)
        await api(
          "auth/student/verify-code",
          null,
          { email, code: "000000" },
          null,
          401,
        );
      await api("auth/student/verify-code", null, { email, code }, null, 401);
      await api(
        "auth/login",
        null,
        { ...staff, password: "incorrect" },
        null,
        401,
      );
      for (let i = 0; i < 18; i++) await api("auth/login", null, {}, null, 400);
      await api("auth/login", null, {}, null, 429);
    },
  );
  await t.test("token rotation and revocation", async () => {
    const input = { refreshToken: session.refreshToken };
    const refreshed = await api("auth/refresh", null, input);
    await api("auth/refresh", null, input, null, 401);
    await api("loans", a, undefined, null, 401);
    await api("auth/logout", refreshed.accessToken, {});
    await api("loans", refreshed.accessToken, undefined, null, 401);
  });
});
