import { refreshRememberedSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const refreshed = await refreshRememberedSession();
    return Response.json({ ok: true, refreshed });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
