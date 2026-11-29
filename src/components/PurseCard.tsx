"use client";

import { Pencil, Wifi } from "lucide-react";
import { formatMoney, splitCurrency } from "@/lib/wallet";

export function PurseCard({
  walletName,
  currency,
  initialBalanceCents,
  totalTopupsCents,
  totalSpentCents,
  remainingCents,
  percentRemaining,
  estimatedDaysLeft,
  onEditPurse,
}: {
  walletName: string;
  currency: string;
  initialBalanceCents: number;
  totalTopupsCents: number;
  totalSpentCents: number;
  remainingCents: number;
  percentRemaining: number;
  estimatedDaysLeft: number | null;
  onEditPurse?: () => void;
}) {
  const split = splitCurrency(remainingCents, currency);
  const isOverdrawn = remainingCents < 0;
  const isLow = !isOverdrawn && percentRemaining <= 25 && initialBalanceCents > 0;

  const barColor = isOverdrawn
    ? "bg-[#FB7185]"
    : isLow
      ? "bg-[#FBBF24]"
      : "bg-lime";

  const statusText = isOverdrawn
    ? `Overdrawn by ${formatMoney(Math.abs(remainingCents), currency)}`
    : initialBalanceCents + totalTopupsCents === 0
      ? "Set an initial purse amount to begin"
      : estimatedDaysLeft !== null
        ? `${percentRemaining}% left · ~${estimatedDaysLeft}d runway`
        : `${percentRemaining}% of purse intact`;

  return (
    <div className="relative overflow-hidden rounded-[28px] bg-obsidian p-6 text-white shadow-[0_22px_48px_-20px_rgba(18,21,25,0.45)] ring-1 ring-white/10 sm:p-7">
      {/* Subtle geometric card contours (no generic glow blobs) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 260"
        className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 text-white/[0.045]"
      >
        <circle
          cx="220"
          cy="110"
          r="90"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <circle
          cx="220"
          cy="110"
          r="138"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <circle
          cx="220"
          cy="110"
          r="186"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>

      {/* Top Row: Purse label & Contactless badge */}
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-lime/15 ring-1 ring-lime/30">
            <span className="h-2.5 w-2.5 rounded-full bg-lime" />
          </span>
          <div>
            <p className="text-[13px] font-semibold tracking-[-0.01em] text-white/95">
              {walletName}
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">
              {currency} · LIVE PURSE
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onEditPurse && (
            <button
              type="button"
              onClick={onEditPurse}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 text-[11px] font-medium text-white/75 transition hover:bg-white/[0.14] hover:text-white"
            >
              <Pencil className="h-3 w-3" />
              Edit Purse
            </button>
          )}
          <Wifi className="h-4 w-4 rotate-90 text-white/30" />
        </div>
      </div>

      {/* Main Remaining Balance */}
      <div className="relative mt-7">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">
          Remaining in purse
        </p>
        <div className="mt-1.5 flex items-baseline gap-0.5 tabular-nums">
          {split.negative && (
            <span className="text-[36px] font-semibold tracking-tight text-[#FB7185] sm:text-[44px]">
              -
            </span>
          )}
          <span className="text-[26px] font-medium text-white/60 sm:text-[32px]">
            {split.symbol}
          </span>
          <span
            className={`text-[42px] font-bold leading-none tracking-[-0.03em] sm:text-[52px] ${
              isOverdrawn ? "text-[#FB7185]" : "text-white"
            }`}
          >
            {split.whole}
          </span>
          <span className="text-[24px] font-semibold text-white/45 sm:text-[28px]">
            .{split.decimal}
          </span>
        </div>
      </div>

      {/* Live Purse Meter Bar */}
      <div className="relative mt-6">
        <div className="flex items-center justify-between text-[11px]">
          <span
            className={`font-medium ${
              isOverdrawn
                ? "text-[#FB7185]"
                : isLow
                  ? "text-[#FBBF24]"
                  : "text-lime"
            }`}
          >
            {statusText}
          </span>
          <span className="font-mono text-[10px] text-white/45">
            {isOverdrawn ? "0%" : `${percentRemaining}%`}
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${barColor}`}
            style={{
              width: `${isOverdrawn ? 100 : Math.max(percentRemaining, 2)}%`,
            }}
          />
        </div>
      </div>

      {/* Bottom 3-column metrics */}
      <div className="relative mt-6 grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.05] p-3.5 ring-1 ring-white/[0.06]">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-white/45">
            Initial
          </p>
          <p className="mt-1 truncate text-[13px] font-semibold tabular-nums text-white sm:text-[14px]">
            {formatMoney(initialBalanceCents, currency, { compact: true })}
          </p>
        </div>

        <div className="border-l border-white/10 pl-3">
          <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-white/45">
            Subtracted
          </p>
          <p className="mt-1 truncate text-[13px] font-semibold tabular-nums text-[#FDA4AF] sm:text-[14px]">
            -{formatMoney(totalSpentCents, currency, { compact: true })}
          </p>
        </div>

        <div className="border-l border-white/10 pl-3">
          <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-white/45">
            {totalTopupsCents > 0 ? "Top-ups" : "Runway"}
          </p>
          <p className="mt-1 truncate text-[13px] font-semibold tabular-nums text-lime sm:text-[14px]">
            {totalTopupsCents > 0
              ? `+${formatMoney(totalTopupsCents, currency, { compact: true })}`
              : estimatedDaysLeft !== null
                ? `~${estimatedDaysLeft} days`
                : "Steady"}
          </p>
        </div>
      </div>
    </div>
  );
}
