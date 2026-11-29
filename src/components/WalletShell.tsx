"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Download,
  FileText,
  LogOut,
  PackageCheck,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  deleteTransactionAction,
  logoutAction,
  resetPurseAction,
  updateWalletAction,
} from "@/app/actions";
import { AnalyticsView } from "@/components/AnalyticsView";
import { CategoryIcon } from "@/components/CategoryIcon";
import { PurseCard } from "@/components/PurseCard";
import { useAppRuntime } from "@/components/PwaContext";
import { TransactionSheet } from "@/components/TransactionSheet";
import { exportExpensesPdf } from "@/lib/pdf";
import {
  computeWalletSummary,
  CURRENCIES,
  EXPENSE_CATEGORIES,
  formatMoney,
  formatShortDate,
  getCategoryMeta,
  getCurrencyMeta,
  INITIAL_ACTION,
  type ClientTransaction,
  type SafeUser,
} from "@/lib/wallet";

type TabKey = "wallet" | "analytics" | "activity" | "settings";

export function WalletShell({
  user,
  transactions,
  todayStr,
}: {
  user: SafeUser;
  transactions: ClientTransaction[];
  todayStr: string;
}) {
  useAppRuntime(user.rememberAlways);

  const [tab, setTab] = useState<TabKey>("wallet");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"expense" | "topup">("expense");
  const [toast, setToast] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  // Activity filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "expense" | "topup">(
    "all",
  );
  const [catFilter, setCatFilter] = useState<string>("all");

  // Settings form state
  const [walletCurrency, setWalletCurrency] = useState(user.currency);
  const [walletState, walletAction, walletPending] = useActionState(
    updateWalletAction,
    INITIAL_ACTION,
  );
  const [resetState, resetAction, resetPending] = useActionState(
    resetPurseAction,
    INITIAL_ACTION,
  );

  const summary = useMemo(
    () =>
      computeWalletSummary(user.initialBalanceCents, transactions, todayStr),
    [user.initialBalanceCents, transactions, todayStr],
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Surface server-action results as toasts. Adjusting state during render
  // (React's endorsed pattern for reacting to changed values) avoids
  // cascading renders from setState-in-effect.
  const [seenWalletTs, setSeenWalletTs] = useState(walletState.ts);
  const [seenResetTs, setSeenResetTs] = useState(resetState.ts);

  if (walletState.ts !== seenWalletTs) {
    setSeenWalletTs(walletState.ts);
    if (walletState.ok && walletState.message) {
      showToast(walletState.message);
    }
  }

  if (resetState.ts !== seenResetTs) {
    setSeenResetTs(resetState.ts);
    if (resetState.ok && resetState.message) {
      showToast(resetState.message);
    }
  }

  // Press N anywhere to open Subtract Expense sheet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey)
        return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      )
        return;
      e.preventDefault();
      setSheetMode("expense");
      setSheetOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openSheet = (mode: "expense" | "topup") => {
    setSheetMode(mode);
    setSheetOpen(true);
  };

  const handleDelete = (tx: ClientTransaction) => {
    setDeletingId(tx.id);
    startTransition(async () => {
      await deleteTransactionAction(tx.id);
      setDeletingId(null);
      showToast(
        tx.type === "expense"
          ? `Refunded ${formatMoney(tx.amountCents, user.currency)} back to purse`
          : `Removed ${formatMoney(tx.amountCents, user.currency)} top-up`,
      );
    });
  };

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (catFilter !== "all" && tx.category !== catFilter) return false;
      if (
        q &&
        !tx.title.toLowerCase().includes(q) &&
        !tx.note.toLowerCase().includes(q) &&
        !getCategoryMeta(tx.category).label.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, search, typeFilter, catFilter]);

  const isFiltered =
    search.trim() !== "" || typeFilter !== "all" || catFilter !== "all";

  const handleExportPdf = (useFiltered: boolean = false) => {
    const list = useFiltered ? filteredTransactions : transactions;
    const scopeLabel =
      useFiltered && isFiltered
        ? `Filtered (${list.length} of ${transactions.length} entries)`
        : "Complete Purse Ledger";

    exportExpensesPdf({
      user,
      transactions: list,
      todayStr,
      filterLabel: scopeLabel,
    });
    showToast("Downloaded PDF expense statement");
  };

  const exportCsv = () => {
    const list = isFiltered ? filteredTransactions : transactions;
    const rows = [
      ["Date", "Type", "Title", "Category", "Amount", "Note"],
      ...list.map((t) => [
        t.spentOn,
        t.type,
        `"${t.title.replace(/"/g, '""')}"`,
        getCategoryMeta(t.category).label,
        (t.type === "expense" ? -t.amountCents : t.amountCents) / 100,
        `"${t.note.replace(/"/g, '""')}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pouch-${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported activity as CSV");
  };

  const firstName = user.name.split(" ")[0] ?? user.name;
  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navItems: { key: TabKey; label: string; icon: typeof Wallet }[] = [
    { key: "wallet", label: "Wallet", icon: Wallet },
    { key: "analytics", label: "Stats", icon: BarChart3 },
    { key: "activity", label: "Activity", icon: Receipt },
    { key: "settings", label: "Purse", icon: Settings2 },
  ];

  const currencyMeta = getCurrencyMeta(walletCurrency);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Live Toast */}
      {toast && (
        <div className="fixed left-1/2 top-5 z-50 -translate-x-1/2">
          <div className="pop-in flex items-center gap-2 rounded-full bg-obsidian px-4 py-2.5 text-[12px] font-semibold text-white shadow-lg ring-1 ring-white/10">
            <CheckCircle2 className="h-4 w-4 text-lime" />
            {toast}
          </div>
        </div>
      )}

      <div className="mx-auto flex min-h-screen max-w-[1220px] gap-6 px-4 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pt-8">
        {/* Desktop Sidebar Rail */}
        <aside className="hidden w-[256px] shrink-0 flex-col justify-between rounded-[28px] border border-stroke bg-surface p-5 lg:sticky lg:top-8 lg:flex lg:h-[calc(100vh-4rem)]">
          <div>
            {/* Brand */}
            <div className="flex items-center gap-3 px-1">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-obsidian">
                <Wallet className="h-5 w-5 text-lime" strokeWidth={2.2} />
              </span>
              <div>
                <p className="text-[17px] font-bold tracking-[-0.03em] text-ink">
                  Pouch
                </p>
                <p className="text-[11px] text-muted">{user.walletName}</p>
              </div>
            </div>

            {/* Primary Desktop Actions */}
            <div className="mt-6 space-y-2">
              <button
                type="button"
                onClick={() => openSheet("expense")}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-obsidian px-4 py-3 text-[13px] font-semibold text-white transition hover:bg-obsidian/90 active:scale-[0.98]"
              >
                <ArrowUpRight className="h-4 w-4 text-lime" />
                Subtract Expense
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openSheet("topup")}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-stroke bg-canvas/70 px-3 py-2.5 text-[12px] font-semibold text-ink transition hover:bg-canvas"
                >
                  <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
                  Top Up
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPdf(false)}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-stroke bg-canvas/70 px-3 py-2.5 text-[12px] font-semibold text-ink transition hover:bg-canvas"
                >
                  <FileText className="h-3.5 w-3.5 text-obsidian" />
                  PDF
                </button>
              </div>
            </div>

            {/* Nav Links */}
            <nav className="mt-6 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[13px] font-semibold transition ${
                      active
                        ? "bg-canvas text-ink ring-1 ring-stroke"
                        : "text-muted hover:bg-canvas/60 hover:text-ink"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? "text-obsidian" : "text-subtle"}`}
                    />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Owner Footer */}
          <div className="space-y-3 border-t border-stroke pt-4">
            <div className="flex items-center gap-3 px-1">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-obsidian text-[12px] font-bold text-lime">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-ink">
                  {user.name}
                </p>
                <p className="inline-flex items-center gap-1 truncate text-[11px] text-emerald-700">
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  {user.rememberAlways ? "Remembered always" : "Active session"}
                </p>
              </div>
            </div>

            <form action={logoutAction}>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-stroke px-3 py-2 text-[12px] font-semibold text-muted transition hover:border-[#FDA4AF] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </form>
          </div>
        </aside>

        {/* Main Content Workspace */}
        <main className="mx-auto w-full max-w-[820px] flex-1">
          {/* Top Mobile / Compact Header */}
          <header className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-obsidian text-[12px] font-bold text-lime lg:hidden">
                {initials}
              </span>
              <div>
                <p className="text-[12px] font-medium text-muted">
                  Owner · {firstName}
                </p>
                <h1 className="text-[20px] font-bold tracking-[-0.025em] text-ink sm:text-[24px]">
                  {tab === "wallet" && user.walletName}
                  {tab === "analytics" && "Purse Analytics"}
                  {tab === "activity" && "All Activity"}
                  {tab === "settings" && "Purse & APK Setup"}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleExportPdf(tab === "activity")}
                className="inline-flex items-center gap-1.5 rounded-full border border-stroke bg-surface px-3.5 py-2 text-[12px] font-semibold text-ink shadow-2xs transition hover:bg-obsidian hover:text-lime"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Export PDF</span>
              </button>

              <span className="hidden rounded-full border border-stroke bg-surface px-3 py-2 font-mono text-[11px] text-muted md:inline-flex">
                Press N to subtract
              </span>

              <form action={logoutAction} className="lg:hidden">
                <button
                  type="submit"
                  aria-label="Sign out"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-stroke bg-surface text-muted transition hover:text-[#BE123C]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </form>
            </div>
          </header>

          {/* TAB 1: WALLET HOME */}
          {tab === "wallet" && (
            <div className="space-y-5">
              {/* Hero Obsidian Purse Card */}
              <PurseCard
                walletName={user.walletName}
                currency={user.currency}
                initialBalanceCents={user.initialBalanceCents}
                totalTopupsCents={summary.totalTopupsCents}
                totalSpentCents={summary.totalSpentCents}
                remainingCents={summary.remainingCents}
                percentRemaining={summary.percentRemaining}
                estimatedDaysLeft={summary.estimatedDaysLeft}
                onEditPurse={() => setTab("settings")}
              />

              {/* Quick Action Pill Strip */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => openSheet("expense")}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-3xl bg-obsidian px-3 py-4 text-white shadow-xs transition hover:bg-obsidian/90 active:scale-[0.98] sm:flex-row sm:gap-2.5"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-lime text-obsidian">
                    <ArrowUpRight className="h-4 w-4" strokeWidth={2.5} />
                  </span>
                  <span className="text-[12px] font-semibold sm:text-[13px]">
                    Subtract
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openSheet("topup")}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-3xl border border-stroke bg-surface px-3 py-4 text-ink transition hover:bg-canvas active:scale-[0.98] sm:flex-row sm:gap-2.5"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#ECFCCB] text-[#3F6212]">
                    <ArrowDownLeft className="h-4 w-4" strokeWidth={2.5} />
                  </span>
                  <span className="text-[12px] font-semibold sm:text-[13px]">
                    Top Up
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleExportPdf(false)}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-3xl border border-stroke bg-surface px-3 py-4 text-ink transition hover:bg-canvas active:scale-[0.98] sm:flex-row sm:gap-2.5"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-canvas text-ink">
                    <FileText className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[12px] font-semibold sm:text-[13px]">
                    PDF Report
                  </span>
                </button>
              </div>

              {/* Today & Mini Top Categories Row */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="rounded-[26px] border border-stroke bg-surface p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-[12px] font-semibold text-muted">
                      Spent Today
                    </p>
                    <span className="rounded-full bg-canvas px-2.5 py-0.5 font-mono text-[10px] font-medium text-muted">
                      {summary.avgDailySpendCents > 0
                        ? `Avg ${formatMoney(summary.avgDailySpendCents, user.currency, { compact: true })}/d`
                        : "Fresh start"}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[28px] font-bold tracking-[-0.03em] tabular-nums text-ink">
                    {formatMoney(summary.spentTodayCents, user.currency)}
                  </p>
                  <p className="mt-1 text-[12px] text-muted">
                    {summary.spentTodayCents === 0
                      ? "Quiet day so far — your purse hasn't moved."
                      : summary.avgDailySpendCents > 0 &&
                          summary.spentTodayCents <= summary.avgDailySpendCents
                        ? "Under your usual daily pace today."
                        : "Every entry updates your live purse instantly."}
                  </p>
                </div>

                {/* Top Category Snapshot */}
                <div className="rounded-[26px] border border-stroke bg-surface p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-[12px] font-semibold text-muted">
                      Top Drain
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("analytics")}
                      className="text-[11px] font-semibold text-ink underline decoration-stroke underline-offset-4 hover:decoration-ink"
                    >
                      Full stats →
                    </button>
                  </div>

                  {summary.categoryBreakdown.length > 0 ? (
                    <div className="mt-3 space-y-2.5">
                      {summary.categoryBreakdown.slice(0, 2).map((cat) => (
                        <div key={cat.slug} className="space-y-1">
                          <div className="flex items-center justify-between text-[12px]">
                            <span className="font-semibold text-ink">
                              {cat.label}
                            </span>
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-muted">
                              {formatMoney(cat.cents, user.currency, {
                                compact: true,
                              })}{" "}
                              · {cat.share}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${cat.share}%`,
                                backgroundColor: cat.chart,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-4 text-[13px] text-muted">
                      No expenses subtracted yet. Tap <strong>Subtract</strong>{" "}
                      above to record your first spend.
                    </p>
                  )}
                </div>
              </div>

              {/* Recent Transactions Feed */}
              <section className="rounded-[28px] border border-stroke bg-surface p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-bold tracking-[-0.01em] text-ink">
                      Recent Activity
                    </h2>
                    <p className="text-[12px] text-muted">
                      Tap trash to remove &amp; refund back to your purse
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {transactions.length > 6 && (
                      <button
                        type="button"
                        onClick={() => setTab("activity")}
                        className="rounded-full bg-canvas px-3 py-1.5 text-[12px] font-semibold text-ink transition hover:bg-stroke/50"
                      >
                        See all ({transactions.length})
                      </button>
                    )}
                  </div>
                </div>

                {transactions.length === 0 ? (
                  <div className="mt-5 rounded-2xl border border-dashed border-stroke bg-canvas/50 px-5 py-10 text-center">
                    <p className="text-[14px] font-semibold text-ink">
                      Your purse is loaded with{" "}
                      {formatMoney(user.initialBalanceCents, user.currency)}
                    </p>
                    <p className="mt-1 text-[13px] text-muted">
                      Record your first expense and watch your live balance
                      update automatically.
                    </p>
                    <button
                      type="button"
                      onClick={() => openSheet("expense")}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-obsidian px-4 py-2.5 text-[12px] font-semibold text-white transition hover:bg-obsidian/90"
                    >
                      <Plus className="h-4 w-4 text-lime" />
                      Subtract First Expense
                    </button>
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-stroke/70">
                    {transactions.slice(0, 7).map((tx) => (
                      <TransactionRow
                        key={tx.id}
                        tx={tx}
                        currency={user.currency}
                        todayStr={todayStr}
                        deleting={deletingId === tx.id}
                        onDelete={() => handleDelete(tx)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* TAB 2: ANALYTICS */}
          {tab === "analytics" && (
            <AnalyticsView summary={summary} currency={user.currency} />
          )}

          {/* TAB 3: FULL ACTIVITY LEDGER */}
          {tab === "activity" && (
            <div className="space-y-4">
              <div className="rounded-[26px] border border-stroke bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative min-w-[200px] flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search expenses, notes, categories..."
                      className="w-full rounded-2xl border border-stroke bg-canvas/60 py-2.5 pl-10 pr-4 text-[13px] text-ink outline-none transition placeholder:text-subtle focus:border-obsidian focus:bg-surface"
                    />
                  </div>

                  <div className="flex rounded-2xl bg-canvas p-1">
                    {(["all", "expense", "topup"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTypeFilter(t)}
                        className={`rounded-xl px-3 py-1.5 text-[12px] font-semibold capitalize transition ${
                          typeFilter === t
                            ? "bg-surface text-ink shadow-xs"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        {t === "topup" ? "Top-ups" : t}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleExportPdf(true)}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-obsidian px-3.5 py-2 text-[12px] font-semibold text-lime transition hover:bg-obsidian/90"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      PDF
                    </button>
                    {transactions.length > 0 && (
                      <button
                        type="button"
                        onClick={exportCsv}
                        className="inline-flex items-center gap-1.5 rounded-2xl border border-stroke bg-surface px-3.5 py-2 text-[12px] font-semibold text-ink transition hover:bg-canvas"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </button>
                    )}
                  </div>
                </div>

                {/* Category Filter Pills */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCatFilter("all")}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      catFilter === "all"
                        ? "bg-obsidian text-lime"
                        : "bg-canvas text-muted hover:text-ink"
                    }`}
                  >
                    All Categories
                  </button>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => setCatFilter(c.slug)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        catFilter === c.slug
                          ? "bg-obsidian text-lime"
                          : "bg-canvas text-muted hover:text-ink"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[28px] border border-stroke bg-surface p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-muted">
                    Showing {filteredTransactions.length} of{" "}
                    {transactions.length} entries
                  </p>
                  <button
                    type="button"
                    onClick={() => openSheet("expense")}
                    className="inline-flex items-center gap-1 rounded-full bg-obsidian px-3 py-1.5 text-[11px] font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5 text-lime" />
                    New
                  </button>
                </div>

                {filteredTransactions.length === 0 ? (
                  <p className="py-12 text-center text-[13px] text-muted">
                    No matching transactions found.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-stroke/70">
                    {filteredTransactions.map((tx) => (
                      <TransactionRow
                        key={tx.id}
                        tx={tx}
                        currency={user.currency}
                        todayStr={todayStr}
                        deleting={deletingId === tx.id}
                        onDelete={() => handleDelete(tx)}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: PURSE SETTINGS, PDF STATEMENT & OPTION B ANDROID APK */}
          {tab === "settings" && (
            <div className="space-y-5">
              {/* Update Initial Purse & Currency */}
              <section className="rounded-[28px] border border-stroke bg-surface p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[16px] font-bold tracking-[-0.015em] text-ink">
                      Edit Initial Purse
                    </h2>
                    <p className="mt-0.5 text-[13px] text-muted">
                      Adjust your starting wallet balance, purse label, or
                      display currency anytime.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleExportPdf(false)}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-stroke bg-canvas px-3.5 py-2 text-[12px] font-semibold text-ink transition hover:bg-obsidian hover:text-lime"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Download PDF Statement
                  </button>
                </div>

                <form action={walletAction} className="mt-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[12px] font-semibold text-ink">
                        Purse Name
                      </label>
                      <input
                        key={user.walletName}
                        name="walletName"
                        defaultValue={user.walletName}
                        maxLength={40}
                        required
                        className="mt-1.5 w-full rounded-2xl border border-stroke bg-canvas/60 px-4 py-3 text-[14px] text-ink outline-none focus:border-obsidian focus:bg-surface"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold text-ink">
                        Currency
                      </label>
                      <input
                        type="hidden"
                        name="currency"
                        value={walletCurrency}
                      />
                      <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                        {CURRENCIES.map((c) => (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => setWalletCurrency(c.code)}
                            className={`rounded-xl py-2.5 font-mono text-[12px] font-semibold transition ${
                              walletCurrency === c.code
                                ? "bg-obsidian text-lime"
                                : "border border-stroke bg-canvas/60 text-muted hover:text-ink"
                            }`}
                          >
                            {c.symbol} {c.code}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-ink">
                      Initial Purse Amount ({currencyMeta.code})
                    </label>
                    <div className="mt-1.5 flex items-center rounded-2xl border border-stroke bg-canvas/60 px-4 focus-within:border-obsidian focus-within:bg-surface">
                      <span className="text-[18px] font-semibold text-muted">
                        {currencyMeta.symbol}
                      </span>
                      <input
                        key={user.initialBalanceCents}
                        name="initialBalance"
                        inputMode="decimal"
                        required
                        defaultValue={(user.initialBalanceCents / 100).toFixed(
                          2,
                        )}
                        className="w-full bg-transparent py-3 pl-2 text-[18px] font-bold tabular-nums text-ink outline-none"
                      />
                    </div>
                  </div>

                  {walletState.error && (
                    <p className="rounded-xl bg-[#FFF1F2] px-3.5 py-2.5 text-[12px] font-medium text-[#BE123C]">
                      {walletState.error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={walletPending}
                    className="rounded-2xl bg-obsidian px-5 py-3 text-[13px] font-semibold text-white transition hover:bg-obsidian/90 disabled:opacity-60"
                  >
                    {walletPending ? "Saving..." : "Save Purse Settings"}
                  </button>
                </form>
              </section>

              {/* Option B ONLY: Android .APK Package via PWABuilder */}
              <section className="rounded-[28px] border border-stroke bg-obsidian p-5 text-white sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-lime/15 text-lime ring-1 ring-lime/30">
                      <PackageCheck className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-[15px] font-bold text-white">
                        Android .APK Build Ready (PWABuilder)
                      </h3>
                      <p className="text-[12px] text-white/60">
                        Pre-configured with maskable 512px icons, offline worker
                        &amp; Digital Asset Links (`/.well-known/assetlinks.json`).
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full bg-lime/15 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-lime ring-1 ring-lime/30">
                    APK Ready · $0
                  </span>
                </div>

                <div className="mt-4 grid gap-2.5 text-[12px] text-white/80 sm:grid-cols-2">
                  <div className="rounded-2xl bg-white/[0.06] p-3.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-lime">
                      Step 1 · Generate APK
                    </p>
                    <p className="mt-1 text-white/70">
                      Paste your deployed HTTPS URL into{" "}
                      <strong className="text-white">pwabuilder.com</strong> →{" "}
                      <strong className="text-white">Package for Stores</strong>{" "}
                      → <strong className="text-white">Android</strong> →{" "}
                      Download `.apk`.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/[0.06] p-3.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-lime">
                      Step 2 · Full-Screen Barless Mode
                    </p>
                    <p className="mt-1 text-white/70">
                      Copy the SHA-256 fingerprint from PWABuilder’s zip into{" "}
                      <code className="text-white">
                        ANDROID_SHA256_FINGERPRINT
                      </code>{" "}
                      on Vercel to hide the browser bar.
                    </p>
                  </div>
                </div>
              </section>

              {/* Start a Fresh Cycle / Reset Purse */}
              <section className="rounded-[28px] border border-stroke bg-surface p-5 sm:p-6">
                <div className="flex items-center gap-2 text-ink">
                  <RefreshCw className="h-4 w-4 text-muted" />
                  <h3 className="text-[15px] font-bold">Start a Fresh Purse</h3>
                </div>
                <p className="mt-1 text-[13px] text-muted">
                  Clear all past expenses and begin a new cycle with a fresh
                  starting balance.
                </p>

                <form
                  action={resetAction}
                  onSubmit={(e) => {
                    if (
                      !window.confirm(
                        "Clear all recorded transactions and start fresh with this purse amount?",
                      )
                    ) {
                      e.preventDefault();
                    }
                  }}
                  className="mt-4 flex flex-wrap items-center gap-3"
                >
                  <div className="flex items-center rounded-2xl border border-stroke bg-canvas/60 px-3.5 focus-within:border-obsidian focus-within:bg-surface">
                    <span className="text-[15px] font-semibold text-muted">
                      {getCurrencyMeta(user.currency).symbol}
                    </span>
                    <input
                      key={`reset-${user.initialBalanceCents}`}
                      name="newInitialBalance"
                      inputMode="decimal"
                      defaultValue={(user.initialBalanceCents / 100).toFixed(2)}
                      className="w-32 bg-transparent py-2.5 pl-1.5 text-[15px] font-bold tabular-nums text-ink outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={resetPending}
                    className="rounded-2xl border border-[#FDA4AF] bg-[#FFF1F2] px-4 py-2.5 text-[12px] font-semibold text-[#BE123C] transition hover:bg-[#FFE4E6] disabled:opacity-60"
                  >
                    {resetPending
                      ? "Resetting..."
                      : "Clear Expenses & Reset Purse"}
                  </button>
                </form>
                {resetState.error && (
                  <p className="mt-2 text-[12px] font-medium text-[#BE123C]">
                    {resetState.error}
                  </p>
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Floating Bottom Mobile App Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-stroke bg-surface/92 px-3 pb-3 pt-2 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-[440px] grid-cols-5 items-center">
          {navItems.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex flex-col items-center gap-1 py-1 text-[10px] font-semibold transition ${
                  active ? "text-obsidian" : "text-subtle"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.9} />
                {item.label}
              </button>
            );
          })}

          {/* Center Tactile Add Button */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => openSheet("expense")}
              aria-label="Subtract an expense"
              className="-mt-6 inline-flex h-14 w-14 items-center justify-center rounded-full bg-obsidian text-lime shadow-[0_10px_24px_-6px_rgba(18,21,25,0.55)] ring-4 ring-canvas transition active:scale-95"
            >
              <Plus className="h-6 w-6" strokeWidth={2.6} />
            </button>
          </div>

          {navItems.slice(2).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex flex-col items-center gap-1 py-1 text-[10px] font-semibold transition ${
                  active ? "text-obsidian" : "text-subtle"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.9} />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Slide-Up Transaction Sheet */}
      <TransactionSheet
        open={sheetOpen}
        initialMode={sheetMode}
        currency={user.currency}
        remainingCents={summary.remainingCents}
        todayStr={todayStr}
        onClose={() => setSheetOpen(false)}
        onSaved={showToast}
      />
    </div>
  );
}

function TransactionRow({
  tx,
  currency,
  todayStr,
  deleting,
  onDelete,
}: {
  tx: ClientTransaction;
  currency: string;
  todayStr: string;
  deleting: boolean;
  onDelete: () => void;
}) {
  const catMeta = getCategoryMeta(tx.category);
  const isTopup = tx.type === "topup";

  return (
    <li
      className={`group flex items-center justify-between gap-3 py-3.5 transition ${
        deleting ? "opacity-40" : ""
      }`}
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <CategoryIcon slug={tx.category} />
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-ink">
            {tx.title}
          </p>
          <p className="mt-0.5 truncate text-[12px] text-muted">
            {catMeta.label} · {formatShortDate(tx.spentOn, todayStr)}
            {tx.note ? ` · ${tx.note}` : ""}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <span
          className={`text-right text-[14px] font-bold tabular-nums ${
            isTopup ? "text-[#15803D]" : "text-ink"
          }`}
        >
          {isTopup ? "+" : "-"}
          {formatMoney(tx.amountCents, currency)}
        </span>
        <button
          type="button"
          disabled={deleting}
          onClick={onDelete}
          aria-label={`Delete ${tx.title}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-subtle transition hover:bg-[#FFF1F2] hover:text-[#BE123C] sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </li>
  );
}
