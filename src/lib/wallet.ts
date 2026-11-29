export const CURRENCIES = [
  {
    code: "USD",
    symbol: "$",
    label: "US Dollar",
    locale: "en-US",
    quickChips: [5, 12, 25, 50, 100],
    sampleInitial: 2400,
  },
  {
    code: "INR",
    symbol: "₹",
    label: "Indian Rupee",
    locale: "en-IN",
    quickChips: [50, 150, 300, 500, 1000],
    sampleInitial: 25000,
  },
  {
    code: "EUR",
    symbol: "€",
    label: "Euro",
    locale: "en-IE",
    quickChips: [5, 12, 25, 50, 100],
    sampleInitial: 2000,
  },
  {
    code: "GBP",
    symbol: "£",
    label: "British Pound",
    locale: "en-GB",
    quickChips: [5, 10, 20, 40, 80],
    sampleInitial: 1800,
  },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export function isCurrency(code: string): code is CurrencyCode {
  return CURRENCIES.some((c) => c.code === code);
}

export function getCurrencyMeta(code: string) {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function formatMoney(
  cents: number,
  currencyCode: string = "USD",
  opts?: { compact?: boolean; signed?: boolean },
): string {
  const meta = getCurrencyMeta(currencyCode);
  const absAmount = Math.abs(cents) / 100;
  const formatted = new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency: meta.code,
    maximumFractionDigits: opts?.compact && absAmount >= 100 ? 0 : 2,
    minimumFractionDigits: opts?.compact && absAmount >= 100 ? 0 : 2,
  }).format(absAmount);

  if (cents < 0) return `-${formatted}`;
  if (opts?.signed && cents > 0) return `+${formatted}`;
  return formatted;
}

export function splitCurrency(cents: number, currencyCode: string = "USD") {
  const meta = getCurrencyMeta(currencyCode);
  const negative = cents < 0;
  const abs = Math.abs(cents) / 100;
  const parts = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(abs)
    .split(".");
  return {
    negative,
    symbol: meta.symbol,
    whole: parts[0] ?? "0",
    decimal: parts[1] ?? "00",
  };
}

export const EXPENSE_CATEGORIES = [
  {
    slug: "groceries",
    label: "Groceries",
    bg: "#ECFDF3",
    fg: "#15803D",
    chart: "#22C55E",
  },
  {
    slug: "food",
    label: "Dining",
    bg: "#FFF1EE",
    fg: "#DC4A2D",
    chart: "#F97316",
  },
  {
    slug: "coffee",
    label: "Coffee",
    bg: "#FEF7E6",
    fg: "#B45309",
    chart: "#EAB308",
  },
  {
    slug: "transport",
    label: "Transit",
    bg: "#EFF6FF",
    fg: "#1D4ED8",
    chart: "#3B82F6",
  },
  {
    slug: "shopping",
    label: "Shopping",
    bg: "#FDF2F8",
    fg: "#BE185D",
    chart: "#EC4899",
  },
  {
    slug: "bills",
    label: "Bills",
    bg: "#F1F5F9",
    fg: "#334155",
    chart: "#64748B",
  },
  {
    slug: "health",
    label: "Health",
    bg: "#ECFEFF",
    fg: "#0E7490",
    chart: "#06B6D4",
  },
  {
    slug: "fun",
    label: "Leisure",
    bg: "#F5F3FF",
    fg: "#6D28D9",
    chart: "#8B5CF6",
  },
  {
    slug: "other",
    label: "Other",
    bg: "#F4F4F5",
    fg: "#52525B",
    chart: "#71717A",
  },
] as const;

export const TOPUP_CATEGORY = {
  slug: "topup",
  label: "Purse Top-Up",
  bg: "#ECFCCB",
  fg: "#3F6212",
  chart: "#84CC16",
} as const;

export type ExpenseCategorySlug = (typeof EXPENSE_CATEGORIES)[number]["slug"];

export function getCategoryMeta(slug: string) {
  if (slug === "topup") return TOPUP_CATEGORY;
  return (
    EXPENSE_CATEGORIES.find((c) => c.slug === slug) ??
    EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]
  );
}

export function isValidCategory(slug: string, type: "expense" | "topup") {
  if (type === "topup") return slug === "topup";
  return EXPENSE_CATEGORIES.some((c) => c.slug === slug);
}

export function normalizeOwnerKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export type SafeUser = {
  id: number;
  name: string;
  ownerKey: string;
  walletName: string;
  currency: string;
  initialBalanceCents: number;
  rememberAlways: boolean;
};

export type ClientTransaction = {
  id: number;
  type: "expense" | "topup";
  amountCents: number;
  title: string;
  category: string;
  note: string;
  spentOn: string;
};

export type ActionResult = {
  ok: boolean;
  error: string | null;
  message?: string;
  ts: number;
};

export const INITIAL_ACTION: ActionResult = { ok: false, error: null, ts: 0 };

/* ---------- Dates & Analytics ---------- */

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDateISO(baseISO: string, daysDelta: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(y, m - 1, d + daysDelta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatShortDate(iso: string, todayStr: string): string {
  if (iso === todayStr) return "Today";
  if (iso === shiftDateISO(todayStr, -1)) return "Yesterday";
  const [, m, d] = iso.split("-").map(Number);
  return `${SHORT_MONTHS[(m ?? 1) - 1]} ${d}`;
}

export function weekdayShort(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return SHORT_WEEKDAYS[new Date(y, (m ?? 1) - 1, d ?? 1).getDay()];
}

export function computeWalletSummary(
  initialBalanceCents: number,
  txs: ClientTransaction[],
  todayStr: string,
) {
  let totalSpentCents = 0;
  let totalTopupsCents = 0;
  let expenseCount = 0;
  let topupCount = 0;

  const byCategory = new Map<string, { cents: number; count: number }>();
  const byDay = new Map<string, { cents: number; count: number }>();

  let biggestExpense: ClientTransaction | null = null;

  for (const tx of txs) {
    if (tx.type === "topup") {
      totalTopupsCents += tx.amountCents;
      topupCount += 1;
    } else {
      totalSpentCents += tx.amountCents;
      expenseCount += 1;
      const cat = byCategory.get(tx.category) ?? { cents: 0, count: 0 };
      cat.cents += tx.amountCents;
      cat.count += 1;
      byCategory.set(tx.category, cat);

      const day = byDay.get(tx.spentOn) ?? { cents: 0, count: 0 };
      day.cents += tx.amountCents;
      day.count += 1;
      byDay.set(tx.spentOn, day);

      if (!biggestExpense || tx.amountCents > biggestExpense.amountCents) {
        biggestExpense = tx;
      }
    }
  }

  const totalPoolCents = initialBalanceCents + totalTopupsCents;
  const remainingCents = totalPoolCents - totalSpentCents;
  const percentRemaining =
    totalPoolCents > 0
      ? Math.max(0, Math.min(100, Math.round((remainingCents / totalPoolCents) * 100)))
      : 0;
  const percentSpent =
    totalPoolCents > 0
      ? Math.min(100, Math.round((totalSpentCents / totalPoolCents) * 100))
      : 0;

  // Last 14 days daily burn
  const last14Days = Array.from({ length: 14 }, (_, idx) => {
    const iso = shiftDateISO(todayStr, idx - 13);
    const entry = byDay.get(iso) ?? { cents: 0, count: 0 };
    const [, m, d] = iso.split("-").map(Number);
    return {
      iso,
      dayNum: d ?? 1,
      monthShort: SHORT_MONTHS[(m ?? 1) - 1],
      weekday: weekdayShort(iso),
      cents: entry.cents,
      count: entry.count,
      isToday: iso === todayStr,
    };
  });

  const active14Spend = last14Days.reduce((acc, d) => acc + d.cents, 0);
  const quietDaysLast14 = last14Days.filter((d) => d.cents === 0).length;

  // Daily burn rate: based on span of active expense dates (clamped 1..14 for recent relevance)
  const expenseDates = txs
    .filter((t) => t.type === "expense")
    .map((t) => t.spentOn)
    .sort();
  let spanDays = 1;
  if (expenseDates.length > 0) {
    const [sy, sm, sd] = expenseDates[0].split("-").map(Number);
    const [ty, tm, td] = todayStr.split("-").map(Number);
    const diff = Math.floor(
      (new Date(ty, tm - 1, td).getTime() - new Date(sy, sm - 1, sd).getTime()) /
        86_400_000,
    );
    spanDays = Math.max(1, diff + 1);
  }
  const avgDailySpendCents =
    expenseCount > 0 ? Math.round(totalSpentCents / spanDays) : 0;

  const estimatedDaysLeft =
    remainingCents > 0 && avgDailySpendCents > 0
      ? Math.floor(remainingCents / avgDailySpendCents)
      : null;

  const categoryBreakdown = [...byCategory.entries()]
    .map(([slug, data]) => {
      const meta = getCategoryMeta(slug);
      const share =
        totalSpentCents > 0 ? Math.round((data.cents / totalSpentCents) * 100) : 0;
      return {
        slug,
        label: meta.label,
        bg: meta.bg,
        fg: meta.fg,
        chart: meta.chart,
        cents: data.cents,
        count: data.count,
        share,
      };
    })
    .sort((a, b) => b.cents - a.cents);

  const spentTodayCents = byDay.get(todayStr)?.cents ?? 0;

  return {
    totalPoolCents,
    totalSpentCents,
    totalTopupsCents,
    remainingCents,
    percentRemaining,
    percentSpent,
    expenseCount,
    topupCount,
    last14Days,
    active14Spend,
    quietDaysLast14,
    avgDailySpendCents,
    estimatedDaysLeft,
    categoryBreakdown,
    biggestExpense,
    spentTodayCents,
  };
}
