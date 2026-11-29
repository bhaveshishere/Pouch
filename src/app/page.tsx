import { desc, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { transactions, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { describeDatabaseError } from "@/lib/db-errors";
import { todayISO, type ClientTransaction } from "@/lib/wallet";
import { AuthPortal } from "@/components/AuthPortal";
import { WalletShell } from "@/components/WalletShell";
import { DatabaseNotice } from "@/components/DatabaseNotice";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (!isDatabaseConfigured()) {
    return <DatabaseNotice reason="missing" />;
  }

  let user: Awaited<ReturnType<typeof getCurrentUser>>;
  let clientTx: ClientTransaction[] = [];

  try {
    // Cheap probe that proves two things at once: the host is reachable AND
    // the schema has been pushed. Without it a signed-out visitor would see
    // the login form and only discover a broken database on submit.
    await db.select({ id: users.id }).from(users).limit(1);

    user = await getCurrentUser();

    if (user) {
      const rows = await db
        .select()
        .from(transactions)
        .where(eq(transactions.userId, user.id))
        .orderBy(desc(transactions.spentOn), desc(transactions.id));

      clientTx = rows.map((r) => ({
        id: r.id,
        type: r.type === "topup" ? "topup" : "expense",
        amountCents: r.amountCents,
        title: r.title,
        category: r.category,
        note: r.note,
        spentOn: r.spentOn,
      }));
    }
  } catch (error) {
    console.error("[pouch] database error while rendering the purse", error);
    return (
      <DatabaseNotice
        reason="unreachable"
        detail={describeDatabaseError(error)}
      />
    );
  }

  if (!user) {
    return <AuthPortal />;
  }

  return (
    <WalletShell user={user} transactions={clientTx} todayStr={todayISO()} />
  );
}
