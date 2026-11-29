import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { transactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { todayISO, type ClientTransaction } from "@/lib/wallet";
import { AuthPortal } from "@/components/AuthPortal";
import { WalletShell } from "@/components/WalletShell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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
}
