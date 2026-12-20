import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import { z } from "zod";
import { auth } from "./auth.js";
import { check, digest, field, staff, email, date } from "./common.js";
import { loans } from "./loans.js";
import { projects } from "./projects.js";
import { catalog } from "./catalog.js";

export async function build(db, send) {
  const app = Fastify({
    bodyLimit: 3200000,
    routerOptions: { maxParamLength: 500 },
  });
  await app.register(rateLimit, { global: false });
  app.setErrorHandler((err, req, reply) => {
    const invalid =
      err instanceof z.ZodError ||
      ["23505", "22021", "22003", "22P05"].includes(err.code);
    const status = err.status ?? (invalid ? 400 : (err.statusCode ?? 500));
    if (status === 500)
      console.error("Request failed", req.id, err.code ?? err.name);
    reply.code(status).send({
      code: err.apiCode ?? (status < 500 ? "VALIDATION_ERROR" : "UNKNOWN"),
      message: err.apiCode
        ? err.message
        : status === 429
          ? "Too many attempts"
          : status < 500
            ? "Invalid request"
            : "Service error",
      details: err.details,
    });
  });
  app.addHook("onRequest", async (_, reply) => {
    reply.header("Cache-Control", "no-store");
  });
  app.get("/health", () => db.run((q) => q.one("select true as ok")));
  auth(app, db, send);

  function route(method, path, role, fn, retry = false) {
    app.route({
      method,
      url: "/api/v1" + path,
      handler: async (req) => {
        const bearer = req.headers.authorization?.match(
          /^Bearer ([a-f0-9]{64})$/i,
        );
        check(bearer, "UNAUTHORIZED", 401);
        const hash = digest(bearer[1]);
        return db.run(async (q) => {
          const user = await q.one(
            "select id,role from sessions join users on owner=id where access_hash=$1 and expires>now()",
            hash,
          );
          check(user, "UNAUTHORIZED", 401);
          check(!role || user.role === role, "FORBIDDEN", 403);
          const input = {
            ...q,
            user,
            hash,
            body: req.body,
            params: req.params,
            query: req.query,
          };
          if (!retry) return fn(input);
          const key = field.parse(req.headers["idempotency-key"]);
          const fingerprint = digest(
            JSON.stringify([path, req.params, req.body]),
          );
          const prior = await q.one(
            "select * from retries where actor=$1 and key=$2",
            user.id,
            key,
          );
          if (prior) {
            check(prior.fingerprint === fingerprint, "VALIDATION_ERROR", 409);
            return prior.result;
          }
          const result = await fn(input);
          await q.one(
            "insert into retries values ($1,$2,$3,$4)",
            user.id,
            key,
            fingerprint,
            JSON.stringify(result),
          );
          return result;
        }, method !== "GET");
      },
    });
  }
  route("POST", "/auth/logout", null, async ({ one, hash }) => {
    await one("delete from sessions where access_hash=$1", hash);
    return { ok: true };
  });
  route("POST", "/students", staff, async ({ body, one }) => {
    const s = z
      .strictObject({
        email,
        fileNumber: field,
        idNumber: field,
        fullName: field,
      })
      .parse(body);
    check(s.email.endsWith("@aau.edu.et"), "VALIDATION_ERROR", 400, {
      field: "email",
    });
    const row = await one(
      `insert into users(email,"fileNumber","idNumber","fullName",role)
      values ($1,$2,$3,$4,'STUDENT') on conflict(email) do update
      set "fileNumber"=excluded."fileNumber","idNumber"=excluded."idNumber","fullName"=excluded."fullName"
      where users.role='STUDENT' and users."fileNumber" is null returning id`,
      s.email,
      s.fileNumber.toUpperCase(),
      s.idNumber.toUpperCase(),
      s.fullName,
    ).catch((err) => {
      if (err.code === "23505") return null;
      throw err;
    });
    check(row, "STUDENT_ALREADY_REGISTERED", 409);
    return one("select * from students where id=$1", row.id);
  });
  route("GET", "/students/by-file/:file", staff, async ({ params, one }) => {
    const student = await one(
      'select * from students where "fileNumber"=$1',
      params.file.trim().toUpperCase(),
    );
    check(student, "STUDENT_NOT_FOUND", 404);
    const openLoan = await one(
      `select * from loan_details where student->>'id'=$1 and status='OPEN'`,
      student.id,
    );
    return { student, openLoan: openLoan ?? null, canBorrow: !openLoan };
  });
  route("POST", "/scan-events", staff, async ({ one, user, body }) => {
    const events = z
      .array(
        z.strictObject({
          at: date,
          source: z.enum(["manual", "camera"]),
          kind: z.enum(["student", "item", "unknown"]),
          screen: z.enum([
            "checkout-student",
            "checkout-item",
            "return-student",
            "return-item",
            "register",
          ]),
        }),
      )
      .max(2000)
      .parse(body?.events);
    await one(
      `insert into scans select $1,x.* from jsonb_to_recordset($2::jsonb)
      as x(at timestamptz,screen text,source text,kind text)`,
      user.id,
      JSON.stringify(events),
    );
    return { ok: true };
  });
  route("GET", "/metrics", staff, ({ one }) =>
    one(`select count(*)::int scans,
    count(*) filter(where source='camera' and kind!='unknown')::int as "cameraReads",
    (select avg(extract(epoch from "createdAt"-started))::float from loans where started<="createdAt") as "averageCheckoutSeconds"
    from scans`),
  );
  loans(route);
  projects(route);
  catalog(route);
  return app;
}
