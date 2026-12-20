import { randomInt, timingSafeEqual } from "node:crypto";
import type { Express } from "express";
import type { Database, Queries } from "../db/db.ts";
import type { SendMail } from "../services/mail.ts";
import { limitRequests, jsonBody } from "../http/security.ts";
import {
  token,
  derive,
  hashPassword,
  codeHasher,
  matches,
} from "../security/credentials.ts";
import { z } from "zod";
import { digest, check, email, field } from "../http/common.ts";
type Purpose = "register" | "reset";
async function issue({ one }: Queries, id: string) {
  const accessToken = token(),
    refreshToken = token();
  await one(
    `insert into sessions values ($1,$2,$3,now()+interval '15 minutes',now()+interval '30 days')`,
    digest(accessToken),
    digest(refreshToken),
    id,
  );
  const user = await one(
    'select id,email,"fullName",role from users where id=$1',
    id,
  );
  return { accessToken, refreshToken, user };
}

export function auth(app: Express, db: Database, send: SendMail) {
  const hashCode = codeHasher(process.env);
  const post = (path: string, fn: (body: unknown) => Promise<unknown>) =>
    app.post(
      "/api/v1/auth/" + path,
      limitRequests(20),
      jsonBody(8192),
      async (req, res) => {
        res.json(await fn(req.body));
      },
    );
  post("login", async (body) => {
    const input = z
      .strictObject({ email, password: z.string().min(1).max(256) })
      .parse(body);
    const user = await db.run((q) =>
      q.one<{ id: string; password: string }>(
        "select id,password from users where email=$1 and password is not null",
        input.email,
      ),
    );
    const [salt, hash] = user?.password.split(".") ?? [
      token(),
      "00".repeat(64),
    ];
    const valid = timingSafeEqual(
      await derive(input.password, salt),
      Buffer.from(hash, "hex"),
    );
    check(user && valid, "INVALID_CREDENTIALS", 401);
    return db.run(async (q) => {
      check(
        await q.one(
          "select id from users where id=$1 and password=$2 for update",
          user.id,
          user.password,
        ),
        "INVALID_CREDENTIALS",
        401,
      );
      return issue(q, user.id);
    });
  });

  async function requestAccountCode(
    address: string,
    purpose: Purpose,
    name: string | null = null,
    idNumber: string | null = null,
  ) {
    const code = String(randomInt(100000, 1000000));
    const hash = hashCode(address, purpose, code);
    const row = await db.run(async (q) => {
      await q.one(
        "delete from account_requests where issued <= now()-interval '10 minutes'",
      );
      return q.one(
        `insert into account_requests(email,purpose,full_name,digest,student_id)
        select $1,$2,$3,$4,$5 where exists(select 1 from users where email=$1) = ($2='reset')
        on conflict(email,purpose) do update set digest=excluded.digest,full_name=excluded.full_name,student_id=excluded.student_id,
        issued=now(),attempts=0 where account_requests.issued < now()-interval '60 seconds'
        returning email`,
        address,
        purpose,
        name,
        hash,
        idNumber,
      );
    });
    if (row) {
      const action =
        purpose === "register" ? "student registration" : "password reset";
      try {
        await send(
          address,
          "SmartLab " + action,
          code +
            " is your " +
            action +
            " code. It expires in 10 minutes. Do not share it.",
        );
      } catch {
        await db.run((q) =>
          q.one(
            "delete from account_requests where email=$1 and purpose=$2 and digest=$3",
            address,
            purpose,
            hash,
          ),
        );
        console.error("Account email delivery failed");
      }
    }
    return { ok: true };
  }

  post("register", (body) => {
    const name = field.refine((value) => value.length <= 60);
    const input = z
      .strictObject({
        firstName: name,
        lastName: name,
        idNumber: z
          .string()
          .trim()
          .regex(/^[a-z]{3}\/\d{4}\/\d{2}$/i)
          .toUpperCase(),
        email: email.refine((value) => value.endsWith("@aau.edu.et")),
      })
      .parse(body);
    return requestAccountCode(
      input.email,
      "register",
      input.firstName + " " + input.lastName,
      input.idNumber,
    );
  });

  post("forgot-password", (body) => {
    const input = z.strictObject({ email }).parse(body);
    return requestAccountCode(input.email, "reset");
  });

  function completeAccount(purpose: Purpose, body: unknown) {
    const input = z
      .strictObject({
        email,
        code: z.string().regex(/^\d{6}$/),
        password: z
          .string()
          .min(12)
          .max(256)
          .refine((value) => !!value.trim()),
      })
      .parse(body);
    return db
      .run(async (q) => {
        const row = await q.one<{
          digest: string;
          full_name: string | null;
          student_id: string | null;
        }>(
          `update account_requests set attempts=attempts+1 where email=$1 and purpose=$2
        and issued>now()-interval '10 minutes' and attempts<5 returning digest,full_name,student_id`,
          input.email,
          purpose,
        );
        if (
          !row ||
          !matches(row.digest, hashCode(input.email, purpose, input.code))
        )
          return false;
        const password = await hashPassword(input.password);
        await q.one(
          "delete from account_requests where email=$1 and purpose=$2",
          input.email,
          purpose,
        );
        if (purpose === "register") {
          return q.one(
            `insert into users(email,"fullName",role,password,"idNumber") values ($1,$2,'STUDENT',$3,$4)
          on conflict do nothing returning id`,
            input.email,
            row.full_name,
            password,
            row.student_id,
          );
        }
        const user = await q.one(
          "update users set password=$2 where email=$1 returning id",
          input.email,
          password,
        );
        if (!user) return false;
        await q.one("delete from sessions where owner=$1", user.id);
        await q.one("delete from codes where owner=$1", user.id);
        return true;
      })
      .then((ok) => {
        check(ok, "INVALID_CODE", 401);
        return { ok: true };
      });
  }
  post("register/confirm", (body) => completeAccount("register", body));
  post("reset-password", (body) => completeAccount("reset", body));

  post("student/request-code", async (body) => {
    const input = z.strictObject({ email }).parse(body);
    const code = String(randomInt(100000, 1000000));
    const owner = await db.run((q) =>
      q.one(
        `insert into codes(owner,digest)
      select id,$2 from students where email=$1
      on conflict(owner) do update set digest=$2,issued=now(),attempts=0
      where codes.issued < now()-interval '60 seconds' returning owner`,
        input.email,
        hashCode(input.email, "login", code),
      ),
    );
    if (owner) {
      try {
        await send(
          input.email,
          "SmartLab sign-in",
          code + " is your sign-in code. It expires in 10 minutes.",
        );
      } catch {
        await db.run((q) =>
          q.one(
            "delete from codes where owner=$1 and digest=$2",
            owner.owner,
            hashCode(input.email, "login", code),
          ),
        );
        console.error("Sign-in email delivery failed");
      }
    }
    return { ok: true };
  });

  post("student/verify-code", async (body) => {
    const input = z
      .strictObject({ email, code: z.string().regex(/^\d{6}$/) })
      .parse(body);
    const session = await db.run(async (q) => {
      const row = await q.one<{ digest: string; owner: string }>(
        `update codes set attempts=attempts+1 where owner=(select id from students where email=$1)
        and issued>now()-interval '10 minutes' and attempts<5 returning owner,digest`,
        input.email,
      );
      if (
        !row ||
        !matches(row.digest, hashCode(input.email, "login", input.code))
      )
        return null;
      await q.one("delete from codes where owner=$1", row.owner);
      return issue(q, row.owner);
    });
    check(session, "INVALID_CODE", 401);
    return session;
  });

  post("refresh", (body) => {
    const { refreshToken } = z
      .strictObject({ refreshToken: z.string().regex(/^[a-f0-9]{64}$/) })
      .parse(body);
    return db.run(async (q) => {
      const row = await q.one<{ owner: string }>(
        "delete from sessions where refresh_hash=$1 and refresh_until>now() returning owner",
        digest(refreshToken),
      );
      check(row, "UNAUTHORIZED", 401);
      return issue(q, row.owner);
    });
  });
}
