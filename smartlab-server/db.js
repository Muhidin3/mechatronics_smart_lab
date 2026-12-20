import pg from "pg";
import { readFile } from "node:fs/promises";

export async function database(url, path = "./data") {
  const pool = url && new pg.Pool({ connectionString: url });
  const local =
    !pool && new (await import("@electric-sql/pglite")).PGlite(path);
  const transaction = async (fn) => {
    if (local) return local.transaction(fn);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  };
  const schema = await readFile(
    new URL("./schema.sql", import.meta.url),
    "utf8",
  );
  await transaction(async (client) => {
    await client.query("select pg_advisory_xact_lock(45129)");
    if (
      !(await client.query("select to_regclass('smartlab_version') v")).rows[0]
        .v
    ) {
      const sql =
        schema +
        "\ncreate table smartlab_version(version int); insert into smartlab_version values (1);";
      if (local) await client.exec(sql);
      else await client.query(sql);
    }
    const version = (await client.query("select version from smartlab_version"))
      .rows[0].version;
    if (version === 1) {
      const migration = await readFile(
        new URL("./accounts.sql", import.meta.url),
        "utf8",
      );
      if (local) await client.exec(migration);
      else await client.query(migration);
    }
    if (version <= 2) {
      const migration = await readFile(
        new URL("./student-id.sql", import.meta.url),
        "utf8",
      );
      if (local) await client.exec(migration);
      else await client.query(migration);
    }
  });
  return {
    close: () => (local ? local.close() : pool.end()),
    run: (fn, write = false) =>
      transaction(async (client) => {
        // Serialize counter mutations across server instances for this single lab.
        if (write) await client.query("select pg_advisory_xact_lock(45130)");
        const all = async (sql, ...args) =>
          (await client.query(sql, args)).rows;
        const one = async (...args) => (await all(...args))[0];
        return fn({ all, one });
      }),
  };
}
