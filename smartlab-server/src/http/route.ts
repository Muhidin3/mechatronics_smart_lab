import type { Express } from "express";
import type { Database, Queries } from "../db/db.ts";
import { check, digest, field } from "./common.ts";
import { z } from "zod";
import { jsonBody } from "./security.ts";
type Role = "ASSISTANT" | "STUDENT";
type Actor = { id: string; role: Role };
export interface Context extends Queries {
  user: Actor;
  hash: string;
  body: unknown;
  params: Record<string, string>;
  query: unknown;
}
export type Route = (
  method: "GET" | "POST" | "PATCH",
  path: string,
  role: Role | null,
  fn: (input: Context) => Promise<unknown>,
  retry?: boolean,
) => void;
export function protectedRoutes(app: Express, db: Database): Route {
  return (method, path, role, fn, retry = false) => {
    const verb =
      method === "GET" ? "get" : method === "POST" ? "post" : "patch";
    const parse = jsonBody(path === "/projects" ? 3200000 : 512000);
    app[verb](
      "/api/v1" + path,
      (req, res, next) => {
        const bearer = req.headers.authorization?.match(
          /^Bearer ([a-f0-9]{64})$/i,
        );
        check(bearer, "UNAUTHORIZED", 401);
        res.locals.hash = digest(bearer[1]);
        if (method === "GET") return next();
        parse(req, res, next);
      },
      async (req, res) => {
        const hash: string = res.locals.hash;
        const params = z
          .record(
            z.string(),
            z
              .string()
              .max(500)
              .refine((v) => !v.includes("\0")),
          )
          .parse(req.params);
        const output = await db.run(async (q) => {
          const user = await q.one<Actor>(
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
            params,
            query: req.query,
          };
          if (!retry) return fn(input);
          const key = field.parse(req.headers["idempotency-key"]);
          const fingerprint = digest(JSON.stringify([path, params, req.body]));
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

        res.json(output);
      },
    );
  };
}
