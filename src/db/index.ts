import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * Env keys we accept, in order of preference.
 * Neon / Vercel Postgres / Supabase integrations inject one of these.
 */
export const DATABASE_ENV_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
  "NEON_DATABASE_URL",
  "SUPABASE_DB_URL",
] as const;

export function resolveDatabaseUrl(): string | null {
  for (const key of DATABASE_ENV_KEYS) {
    const value = process.env[key];
    if (value && value.trim().length > 0) return value.trim();
  }
  return null;
}

export function isDatabaseConfigured(): boolean {
  return resolveDatabaseUrl() !== null;
}

export const MISSING_DATABASE_MESSAGE =
  "DATABASE_URL is not set. Add your Postgres connection string to your hosting provider's Environment Variables (Vercel → Project → Settings → Environment Variables), then redeploy. A free Neon or Supabase database works.";

type PouchDatabase = NodePgDatabase<Record<string, never>>;

const globalForDb = globalThis as typeof globalThis & {
  __pouchPool?: Pool;
  __pouchDb?: PouchDatabase;
};

/** Hosted providers require TLS; local Docker/Postgres does not. */
function shouldUseSsl(connectionString: string): boolean {
  // If the URL already declares sslmode, let node-postgres handle it.
  if (/[?&]sslmode=/i.test(connectionString)) return false;
  try {
    const host = new URL(connectionString).hostname.toLowerCase();
    return !(
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.endsWith(".local")
    );
  } catch {
    return false;
  }
}

/**
 * Lazily create the pool. Never runs during `next build` module imports,
 * which is what made Vercel builds fail when DATABASE_URL was absent.
 */
export function getPool(): Pool {
  if (globalForDb.__pouchPool) return globalForDb.__pouchPool;

  const connectionString = resolveDatabaseUrl();
  if (!connectionString) {
    throw new Error(MISSING_DATABASE_MESSAGE);
  }

  const pool = new Pool({
    connectionString,
    max: 5,
    ...(shouldUseSsl(connectionString)
      ? { ssl: { rejectUnauthorized: false } }
      : {}),
  });

  // Never let an idle-client error crash the serverless function.
  pool.on("error", (error) => {
    console.error("[pouch] idle database client error", error);
  });

  globalForDb.__pouchPool = pool;
  return pool;
}

export function getDb(): PouchDatabase {
  if (globalForDb.__pouchDb) return globalForDb.__pouchDb;
  const instance = drizzle(getPool());
  globalForDb.__pouchDb = instance;
  return instance;
}

/**
 * Build-safe database handle.
 *
 * `next build` imports every route module to collect page data. Exporting a
 * Proxy means no env lookup, no socket, and no throw happens at import time —
 * the real client is created on the first actual query instead.
 */
export const db: PouchDatabase = new Proxy({} as PouchDatabase, {
  get(_target, property) {
    const real = getDb();
    const value = Reflect.get(real as object, property, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
  has(_target, property) {
    return property in (getDb() as object);
  },
});

export const pool: Pool = new Proxy({} as Pool, {
  get(_target, property) {
    const real = getPool();
    const value = Reflect.get(real as object, property, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
