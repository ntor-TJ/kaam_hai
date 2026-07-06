import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

let db: NodePgDatabase<typeof schema>;
let pool: pg.Pool | undefined = undefined;

if (process.env.DB_DRIVER === "pglite") {
  // Embedded Postgres (WASM), no server required — for local dev & tests.
  // Set PGLITE_DIR to persist to disk; omit for an in-memory database.
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle: drizzlePglite } = await import("drizzle-orm/pglite");
  const client = new PGlite(process.env.PGLITE_DIR || undefined);
  db = drizzlePglite(client, { schema }) as unknown as NodePgDatabase<
    typeof schema
  >;
} else {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL must be set. Did you forget to provision a database?",
    );
  }
  pool = new Pool({ connectionString: process.env.DATABASE_URL });
  db = drizzlePg(pool, { schema });
}

export { db, pool };

export * from "./schema";
export { seedReferenceData, seedTrades, seedLocalities } from "./seed-data";

/** Apply generated SQL migrations using the active driver's migrator. */
export async function applyMigrations(migrationsFolder: string): Promise<void> {
  if (process.env.DB_DRIVER === "pglite") {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(db as never, { migrationsFolder });
  } else {
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    await migrate(db as never, { migrationsFolder });
  }
}
