import { build } from "./app.js";
import { database } from "./db.js";
import { mailer, deliver } from "./mail.js";

const env = process.env;
if (env.NODE_ENV === "production" && !env.DATABASE_URL)
  throw Error("Production requires DATABASE_URL");
const send = mailer(env);
const db = await database(env.DATABASE_URL);
const app = await build(db, send);
const address = await app.listen({
  host: env.HOST || "127.0.0.1",
  port: Number(env.PORT || 3000),
});
console.log("SmartLab listening at", address);
let timer,
  stopping = false;
async function tick() {
  try {
    await db.run(async (q) => {
      await q.one("delete from codes where issued<now()-interval '10 minutes'");
      await q.one("delete from sessions where refresh_until<=now()");
    });
    await deliver(db, send);
  } catch (err) {
    console.error("Worker error", err.code ?? err.name);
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
  await app.close();
  await worker;
  await db.close();
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
