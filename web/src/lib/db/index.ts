import "server-only";
import path from "node:path";
import fs from "node:fs";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

/**
 * Local development uses PGlite (Postgres compiled to WASM, stored in ./data/pg),
 * so the app runs with no accounts at all. In production set DATABASE_URL
 * (Supabase Postgres) and the same schema and migrations are used.
 */
export type DB = ReturnType<typeof drizzlePglite<typeof schema>>;

type Holder = { db?: DB; ready?: Promise<DB> };
const g = globalThis as unknown as { __fitnessDb?: Holder };
const holder: Holder = (g.__fitnessDb ??= {});

const migrationsFolder = path.join(process.cwd(), "drizzle");

async function open(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(url, { prepare: false, max: 5 });
    const db = drizzle(client, { schema }) as unknown as DB;
    await migrate(db as never, { migrationsFolder });
    return db;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), "data", "pg");
  if (dir !== "memory://") fs.mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder });
  return db;
}

export async function getDb(): Promise<DB> {
  if (holder.db) return holder.db;
  holder.ready ??= open()
    // Two fresh serverless instances can race to apply the first migration; the loser
    // fails once, and on retry sees the migration already recorded.
    .catch(async (e) => {
      console.error("database open failed, retrying once", e);
      await new Promise((r) => setTimeout(r, 1500));
      return open();
    })
    .then((db) => (holder.db = db))
    // Don't cache a failure: the next request tries again instead of failing forever.
    .catch((e) => { holder.ready = undefined; throw e; });
  return holder.ready;
}

export { schema };
