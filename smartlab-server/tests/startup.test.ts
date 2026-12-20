import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { fork } from "node:child_process";
import { once } from "node:events";

test(
  "seed, reopen local database and serve real HTTP on loopback",
  { timeout: 60000 },
  async (t) => {
    const cwd = await mkdtemp(join(tmpdir(), "smartlab-"));
    const env = {
      ...process.env,
      NODE_ENV: "test",
      STAFF_PASSWORD: randomUUID(),
      STAFF_EMAIL: "test@example.org",
      HOST: "127.0.0.1",
      PORT: "0",
      DATABASE_URL: "",
      MAIL_MODE: "console",
    };
    const launch = (file: string, ...args: string[]) =>
      fork(new URL(file, import.meta.url), args, { cwd, env, silent: true });
    let server: ReturnType<typeof launch> | undefined, exit: Promise<unknown>;
    t.after(async () => {
      if (server) {
        server.kill();
        await exit;
      }
      await rm(cwd, { recursive: true, force: true, maxRetries: 3 });
    });
    const seed = launch("../src/db/seed.ts", "--demo");
    seed.stderr!.pipe(process.stderr);
    assert.equal((await once(seed, "exit"))[0], 0);
    server = launch("../src/server.ts");
    server.stderr!.pipe(process.stderr);
    exit = once(server, "exit");

    const address = await Promise.race([
      once(server.stdout!, "data").then(([line]) =>
        line.toString().trim().split(" ").at(-1),
      ),
      exit.then(() => null),
    ]);
    assert.ok(address);
    const health = await fetch(address + "/health");
    assert.deepEqual(await health.json(), { ok: true });
    const login = await fetch(address + "/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: env.STAFF_EMAIL,
        password: env.STAFF_PASSWORD,
      }),
    });
    assert.equal(login.status, 200);
    const result = await fetch(address + "/api/v1/item-types", {
      headers: {
        authorization:
          "Bearer " +
          ((await login.json()) as { accessToken: string }).accessToken,
      },
    });
    assert.equal(((await result.json()) as unknown[]).length, 9);
  },
);
