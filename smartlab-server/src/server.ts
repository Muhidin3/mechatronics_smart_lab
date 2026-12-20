import { once } from "node:events";
import { build } from "./app.ts";
import { database } from "./db/db.ts";
import { mailer, deliver } from "./services/mail.ts";

const env = process.env;
if (env.NODE_ENV === "production" && !env.DATABASE_URL)
  throw Error("Production requires DATABASE_URL");
const send = mailer(env);
const db = await database(env.DATABASE_URL);
const app = await build(db, send);
const server = app.listen({
  host: env.HOST || "127.0.0.1",
  port: Number(env.PORT || 3000),
});
server.requestTimeout = 30000;
server.headersTimeout = 15000;
await once(server, "listening");
const address = server.address();
if (!address || typeof address === "string") throw Error("Missing TCP address");
const host =
  address.family === "IPv6" ? "[" + address.address + "]" : address.address;
console.log("SmartLab listening at", "http://" + host + ":" + address.port);
let timer: NodeJS.Timeout | undefined,
  stopping = false;
async function tick() {
  try {
    await db.run(async (q) => {
      await q.one("delete from codes where issued<now()-interval '10 minutes'");
      await q.one(
        "delete from account_requests where issued<=now()-interval '10 minutes'",
      );
      await q.one("delete from sessions where refresh_until<=now()");
    });
    await deliver(db, send);
  } catch (err) {
    console.error("Worker error", err instanceof Error ? err.name : "unknown");
  }
  if (!stopping)
    timer = setTimeout(() => {
      worker = tick();
    }, 30000);
}
let worker = tick();
async function stop() {
  if (stopping) return;
  stopping = true;
  clearTimeout(timer);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await worker;
  await db.close();
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
