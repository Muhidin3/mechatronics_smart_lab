import pg from "pg";
import { readFile } from "node:fs/promises";

type Row = Record<string, unknown>;
interface Client {
  query(sql: string, args?: unknown[]): Promise<{ rows: Row[] }>;
  exec?(sql: string): Promise<unknown>;
}
export interface Queries {
  all<T extends Row = Row>(sql: string, ...args: unknown[]): Promise<T[]>;
  one<T extends Row = Row>(
    sql: string,
    ...args: unknown[]
  ): Promise<T | undefined>;
}
export type Database = Awaited<ReturnType<typeof database>>;
export async function database(
  url: string | null | undefined,
  path = "./data",
) {
  const pool = url ? new pg.Pool({ connectionString: url }) : null;
  const local =
    !pool && new (await import("@electric-sql/pglite")).PGlite(path);
  const transaction = async <T>(
    fn: (client: Client) => Promise<T>,
  ): Promise<T> => {
    if (local) return local.transaction(fn);
    const client = await pool!.connect();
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
    new URL("./migrations/schema.sql", import.meta.url),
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
      if (client.exec) await client.exec(sql);
      else await client.query(sql);
    }
    const version = (await client.query("select version from smartlab_version"))
      .rows[0].version;
    if (version === 1) {
      const migration = await readFile(
        new URL("./migrations/accounts.sql", import.meta.url),
        "utf8",
      );
      if (client.exec) await client.exec(migration);
      else await client.query(migration);
    }
    if (Number(version) <= 2) {
      const migration = await readFile(
        new URL("./migrations/student-id.sql", import.meta.url),
        "utf8",
      );
      if (client.exec) await client.exec(migration);
      else await client.query(migration);
    }
  });
  return {
    close: () => (local ? local.close() : pool!.end()),
    run: <T>(fn: (queries: Queries) => Promise<T>, write = false) =>
      transaction(async (client) => {
        // Serialize counter mutations across server instances for this single lab.
        if (write) await client.query("select pg_advisory_xact_lock(45130)");
        const all = async <R extends Row = Row>(
          sql: string,
          ...args: unknown[]
        ) => (await client.query(sql, args)).rows as R[];
        const one = async <R extends Row = Row>(
          sql: string,
          ...args: unknown[]
        ) => (await all<R>(sql, ...args)).at(0);
        return fn({ all, one });
      }),
  };
}
