import "dotenv/config";
import { defineConfig } from "drizzle-kit";

/**
 * Reads DATABASE_URL from .env locally, and from the same variable you set in
 * Vercel → Settings → Environment Variables when you run `npx drizzle-kit push`
 * against your hosted database.
 */
const url =
  process.env.DATABASE_URL ??
  process.env.POSTGRES_URL ??
  process.env.NEON_DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url },
});
