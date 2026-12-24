import pg from "pg";
import { DATA_DIR } from "./paths.ts";

// Keep DATE columns as plain YYYY-MM-DD; a JS Date would shift them across time zones.
pg.types.setTypeParser(1082, (value) => value);

function createPool() {
  if (process.env.DATABASE_URL) return new pg.Pool({ connectionString: process.env.DATABASE_URL });
  // The local Postgres listens only on a private socket inside DATA_DIR (see ./start).
  return new pg.Pool({ host: DATA_DIR, port: 5432, user: "animal_record", database: "animal_record" });
}

const cache = globalThis as unknown as { __pool?: pg.Pool };
export const pool = (cache.__pool ??= createPool());

export type Db = pg.Pool | pg.PoolClient;

export async function transaction<T>(run: (db: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
