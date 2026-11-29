"use client";

import { useState } from "react";
import { Flame, CalendarCheck2, TrendingDown, Trophy } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { formatMoney, type computeWalletSummary } from "@/lib/wallet";

type Summary = ReturnType<typeof computeWalletSummary>;

export function AnalyticsView({
  summary,
  currency,
}: {
  summary: Summary;
  currency: string;
}) {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [activeCat, setActiveCat] = useState<string | null>(null);

  const maxDayCents = Math.max(...summary.last14Days.map((d) => d.cents), 1);

  // Build SVG Donut arcs
  const radius = 64;
  const circumference = 2 * Math.PI * radius;

  const fractions = summary.categoryBreakdown.map((cat) =>
    summary.totalSpentCents > 0 ? cat.cents / summary.totalSpentCents : 0,
  );

  const slices = summary.categoryBreakdown.map((cat, i) => {
    const fraction = fractions[i] ?? 0;
    const priorFraction = fractions
      .slice(0, i)
      .reduce((sum, f) => sum + f, 0);
    const dash = Math.max(fraction * circumference - 3, 2);
    const offset = -priorFraction * circumference;
    return { ...cat, dash, offset };
  });

  const focusedSlice =
    slices.find((s) => s.slug === activeCat) ?? slices[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Top 4 Insight Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-3xl border border-stroke bg-surface p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted">
              Daily Burn
            </span>
            <TrendingDown className="h-4 w-4 text-muted" />
          </div>
          <p className="mt-2.5 text-[20px] font-bold tracking-tight tabular-nums text-ink">
            {formatMoney(summary.avgDailySpendCents, currency, {
              compact: true,
            })}
          </p>
          <p className="mt-0.5 text-[11px] text-subtle">avg per day</p>
        </div>

        <div className="rounded-3xl border border-stroke bg-surface p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted">Runway</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2.5 text-[20px] font-bold tracking-tight tabular-nums text-ink">
            {summary.remainingCents <= 0
              ? "Empty"
              : summary.estimatedDaysLeft !== null
                ? `${summary.estimatedDaysLeft}d`
                : "∞"}
          </p>
          <p className="mt-0.5 text-[11px] text-subtle">at current pace</p>
        </div>

        <div className="rounded-3xl border border-stroke bg-surface p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted">
              No-Spend
            </span>
            <CalendarCheck2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2.5 text-[20px] font-bold tracking-tight tabular-nums text-ink">
            {summary.quietDaysLast14}
            <span className="text-[13px] font-medium text-subtle"> / 14d</span>
          </p>
          <p className="mt-0.5 text-[11px] text-subtle">quiet days</p>
        </div>

        <div className="rounded-3xl border border-stroke bg-surface p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted">
              Biggest Hit
            </span>
            <Trophy className="h-4 w-4 text-coral" />
          </div>
          <p className="mt-2.5 truncate text-[20px] font-bold tracking-tight tabular-nums text-ink">
            {summary.biggestExpense
              ? formatMoney(summary.biggestExpense.amountCents, currency, {
                  compact: true,
                })
              : "—"}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-subtle">
            {summary.biggestExpense?.title ?? "No spends yet"}
          </p>
        </div>
      </div>

      {/* 14-Day Spending Pulse Bar Chart */}
      <div className="rounded-[28px] border border-stroke bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-bold tracking-[-0.01em] text-ink">
              14-Day Purse Drain
            </h3>
            <p className="text-[12px] text-muted">
              {formatMoney(summary.active14Spend, currency)} subtracted over the
              last two weeks
            </p>
          </div>
          <div className="rounded-full bg-canvas px-3 py-1 font-mono text-[11px] font-medium text-ink">
            {hoveredDay !== null ? (
              <>
                {summary.last14Days[hoveredDay].monthShort}{" "}
                {summary.last14Days[hoveredDay].dayNum}:{" "}
                {summary.last14Days[hoveredDay].cents > 0
                  ? formatMoney(summary.last14Days[hoveredDay].cents, currency)
                  : "No spend"}
              </>
            ) : (
              <>Tap or hover bars</>
            )}
          </div>
        </div>

        <div
          className="mt-6 flex h-40 items-end gap-1.5 sm:gap-2.5"
          onMouseLeave={() => setHoveredDay(null)}
        >
          {summary.last14Days.map((day, idx) => {
            const pct =
              day.cents > 0 ? Math.max(10, (day.cents / maxDayCents) * 100) : 0;
            const isActive = hoveredDay === idx;
            return (
              <button
                key={day.iso}
                type="button"
                onMouseEnter={() => setHoveredDay(idx)}
                onFocus={() => setHoveredDay(idx)}
                onClick={() => setHoveredDay(idx)}
                aria-label={`${day.monthShort} ${day.dayNum}: ${formatMoney(day.cents, currency)}`}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-2 focus:outline-none"
              >
                <div className="flex h-full w-full items-end">
                  {day.cents > 0 ? (
                    <span
                      className={`bar-grow w-full rounded-t-xl transition-colors ${
                        isActive
                          ? "bg-obsidian"
                          : day.isToday
                            ? "bg-lime ring-1 ring-obsidian/15"
                            : "bg-obsidian/18 group-hover:bg-obsidian/70"
                      }`}
                      style={{
                        height: `${pct}%`,
                        animationDelay: `${idx * 25}ms`,
                      }}
                    />
                  ) : (
                    <span className="mx-auto mb-0.5 h-1.5 w-1.5 rounded-full bg-stroke group-hover:bg-obsidian" />
                  )}
                </div>
                <span
                  className={`font-mono text-[10px] ${
                    day.isToday
                      ? "font-bold text-ink"
                      : isActive
                        ? "font-semibold text-ink"
                        : "text-subtle"
                  }`}
                >
                  {day.dayNum}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Ring Breakdown */}
      <div className="rounded-[28px] border border-stroke bg-surface p-5 sm:p-6">
        <h3 className="text-[15px] font-bold tracking-[-0.01em] text-ink">
          Where Your Purse Went
        </h3>
        <p className="text-[12px] text-muted">
          Breakdown across {summary.expenseCount} recorded{" "}
          {summary.expenseCount === 1 ? "expense" : "expenses"}
        </p>

        {slices.length === 0 ? (
          <div className="mt-6 rounded-2xl bg-canvas py-10 text-center text-[13px] text-muted">
            Subtract your first expense to unlock category analytics.
          </div>
        ) : (
          <div className="mt-6 grid items-center gap-6 sm:grid-cols-[200px_1fr]">
            {/* Donut SVG */}
            <div className="relative mx-auto flex h-[184px] w-[184px] items-center justify-center">
              <svg
                viewBox="0 0 160 160"
                className="h-full w-full -rotate-90"
                aria-label="Category spending donut chart"
              >
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="#EEF1F4"
                  strokeWidth="16"
                />
                {slices.map((s) => {
                  const isFocus = focusedSlice?.slug === s.slug;
                  return (
                    <circle
                      key={s.slug}
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="none"
                      stroke={s.chart}
                      strokeWidth={isFocus ? "19" : "15"}
                      strokeDasharray={`${s.dash} ${circumference}`}
                      strokeDashoffset={s.offset}
                      strokeLinecap="round"
                      className="cursor-pointer transition-all duration-300"
                      opacity={activeCat && !isFocus ? 0.35 : 1}
                      onMouseEnter={() => setActiveCat(s.slug)}
                      onClick={() => setActiveCat(s.slug)}
                    />
                  );
                })}
              </svg>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-medium text-muted">
                  {focusedSlice?.label ?? "Spent"}
                </span>
                <span className="mt-0.5 text-[20px] font-bold tracking-tight tabular-nums text-ink">
                  {focusedSlice
                    ? formatMoney(focusedSlice.cents, currency, {
                        compact: true,
                      })
                    : formatMoney(summary.totalSpentCents, currency, {
                        compact: true,
                      })}
                </span>
                {focusedSlice && (
                  <span className="font-mono text-[10px] font-semibold text-subtle">
                    {focusedSlice.share}% share
                  </span>
                )}
              </div>
            </div>

            {/* Interactive Category Rows */}
            <ul className="space-y-2">
              {slices.map((cat) => {
                const isFocus = focusedSlice?.slug === cat.slug;
                return (
                  <li key={cat.slug}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveCat(cat.slug)}
                      onClick={() => setActiveCat(cat.slug)}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                        isFocus ? "bg-canvas ring-1 ring-stroke" : "hover:bg-canvas/60"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <CategoryIcon slug={cat.slug} size="sm" />
                        <div>
                          <p className="text-[13px] font-semibold text-ink">
                            {cat.label}
                          </p>
                          <p className="text-[11px] text-subtle">
                            {cat.count} {cat.count === 1 ? "spend" : "spends"}
                          </p>
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-[13px] font-bold text-ink">
                          {formatMoney(cat.cents, currency)}
                        </p>
                        <p className="font-mono text-[10px] text-muted">
                          {cat.share}%
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
