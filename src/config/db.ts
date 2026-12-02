import { Pool, PoolClient } from "pg";
import { env } from "./env";
import { schemaSql } from "./schema";

// One shared pool for the whole app
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false },
});

// "Db" means: either the pool, or one client that is inside a transaction.
// Repository functions accept both, so they work in both cases.
export type Db = Pick<PoolClient, "query">;

// Runs "work" inside a transaction:
// BEGIN -> work -> COMMIT. If anything throws -> ROLLBACK (nothing is saved).
export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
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
    client.release(); // always give the connection back to the pool
  }
}

export async function initDb() {
  await pool.query(schemaSql);
}
