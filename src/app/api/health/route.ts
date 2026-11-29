import { sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";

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
    return Response.json({ ok: true, configured: true });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        configured: true,
        error:
          error instanceof Error
            ? error.message
            : "Could not reach the database.",
      },
      { status: 503 },
    );
  }
}
