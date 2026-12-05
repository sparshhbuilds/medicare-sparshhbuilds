import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";

export const root = fileURLToPath(new URL("../", import.meta.url));
const schema = (
  await Promise.all(
    ["schema.sql", "seed.sql"].map((name) =>
      readFile(path.join(root, "database", name), "utf8"),
    ),
  )
).join("\n");
let database, transaction;
if (process.env.DATABASE_URL) {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    options: "-c timezone=Asia/Kolkata",
  });
  pg.types.setTypeParser(1082, (value) => value);
  database = pool;
  transaction = async (work) => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  };
} else {
  const dir = process.env.PGLITE_DIR || path.join(root, ".local", "postgres");
  if (dir !== "memory://") await mkdir(dir, { recursive: true });
  database = new PGlite(dir, { parsers: { 1082: (value) => value } });
  await database.exec("SET TIME ZONE 'Asia/Kolkata'");
  transaction = (work) => database.transaction(work);
}
await transaction(async (client) => {
  if (process.env.DATABASE_URL) {
    await client.query("SELECT pg_advisory_xact_lock(791225310)");
  }
  const result = await client.query("SELECT to_regclass('public.users') AS users");
  if (result.rows[0].users) return;
  if (client.exec) await client.exec(schema);
  else await client.query(schema);
});
export const db = database;
export const tx = transaction;
export const rows = async (sql, args = [], client = db) =>
  (await client.query(sql, args)).rows;
export const one = async (sql, args = [], client = db) =>
  (await rows(sql, args, client))[0];
