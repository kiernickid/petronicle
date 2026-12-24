import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pool, transaction } from "../lib/db.ts";

const dir = path.join(import.meta.dirname, "..", "db", "migrations");

await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
const applied = new Set((await pool.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));

for (const name of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
  if (applied.has(name)) continue;
  const sql = await readFile(path.join(dir, name), "utf8");
  await transaction(async (db) => {
    await db.query(sql);
    await db.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
  });
  console.log(`Applied ${name}`);
}
await pool.end();
