import { desc, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { transactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { todayISO, type ClientTransaction } from "@/lib/wallet";
import { AuthPortal } from "@/components/AuthPortal";
import { WalletShell } from "@/components/WalletShell";
import { DatabaseNotice } from "@/components/DatabaseNotice";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (!isDatabaseConfigured()) {
    return <DatabaseNotice reason="missing" />;
  }

  try {
    const user = await getCurrentUser();

    if (!user) {
      return <AuthPortal />;
    }

    const rows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, user.id))
      .orderBy(desc(transactions.spentOn), desc(transactions.id));

    const clientTx: ClientTransaction[] = rows.map((r) => ({
      id: r.id,
      type: r.type === "topup" ? "topup" : "expense",
      amountCents: r.amountCents,
      title: r.title,
      category: r.category,
      note: r.note,
      spentOn: r.spentOn,
    }));

    return (
      <WalletShell user={user} transactions={clientTx} todayStr={todayISO()} />
    );
  } catch (error) {
    console.error("[pouch] database error while rendering the purse", error);
    return (
      <DatabaseNotice
        reason="unreachable"
        detail={error instanceof Error ? error.message : undefined}
      />
    );
  }
}
