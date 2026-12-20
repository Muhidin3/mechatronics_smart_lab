import express from "express";
import helmet from "helmet";
import type { Database } from "./db/db.ts";
import type { SendMail } from "./services/mail.ts";
import { protectedRoutes } from "./http/route.ts";
import { limitRequests, errors } from "./http/security.ts";
import { auth } from "./routes/auth.ts";
import { students } from "./routes/students.ts";
import { metrics } from "./routes/metrics.ts";
import { catalog } from "./routes/catalog.ts";
import { loans } from "./routes/loans.ts";
import { projects } from "./routes/projects.ts";

export function build(db: Database, send: SendMail) {
  const app = express();
  app.disable("x-powered-by");
  app.disable("etag");
  app.enable("case sensitive routing");
  app.use(helmet(), (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.get("/health", async (_req, res) => {
    res.json(await db.run((q) => q.one("select true as ok")));
  });
  app.use("/api/v1", limitRequests(300));
  auth(app, db, send);
  const route = protectedRoutes(app, db);
  route("POST", "/auth/logout", null, async ({ one, hash }) => {
    await one("delete from sessions where access_hash=$1", hash);
    return { ok: true };
  });

  students(route);
  metrics(route);
  loans(route);
  projects(route);
  catalog(route);
  app.use((_req, res) => {
    res.status(404).json({ code: "NOT_FOUND", message: "Not found" });
  });
  app.use(errors);
  return app;
}
