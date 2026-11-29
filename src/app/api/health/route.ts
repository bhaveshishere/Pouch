import { sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { users } from "@/db/schema";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/db-errors";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return Response.json(
      {
        ok: false,
        configured: false,
        error:
          "DATABASE_URL (or POSTGRES_URL) is not set in this environment. Add it in Vercel → Project → Settings → Environment Variables, then redeploy.",
      },
      { status: 503 },
    );
  }

  try {
    await db.execute(sql`select 1`);
    // Proves the schema exists too — `select 1` succeeds on an empty database.
    await db.select({ id: users.id }).from(users).limit(1);
    return Response.json({ ok: true, configured: true, schema: true });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        configured: true,
        error: describeDatabaseError(error),
        hint: isMissingSchemaError(error)
          ? 'The tables are missing — run "npx drizzle-kit push" against this database.'
          : undefined,
      },
      { status: 503 },
    );
  }
}
