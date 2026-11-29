"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, X } from "lucide-react";
import { addTransactionAction } from "@/app/actions";
import { CategoryIcon } from "@/components/CategoryIcon";
import {
  EXPENSE_CATEGORIES,
  formatMoney,
  getCurrencyMeta,
  INITIAL_ACTION,
} from "@/lib/wallet";

const PLACEHOLDERS: Record<string, string> = {
  groceries: "e.g. Weekly grocery run",
  food: "e.g. Lunch bowl or dinner",
  coffee: "e.g. Iced oat latte",
  transport: "e.g. Metro refill or cab",
  shopping: "e.g. Sneakers or headphones",
  bills: "e.g. Electricity or Wi-Fi",
  health: "e.g. Pharmacy or gym",
  fun: "e.g. Movie tickets or concert",
  other: "e.g. Haircut or gift",
  topup: "e.g. Salary, freelance or cash added",
};

export function TransactionSheet({
  open,
  initialMode,
  currency,
  remainingCents,
  todayStr,
  onClose,
  onSaved,
}: {
  open: boolean;
  initialMode: "expense" | "topup";
  currency: string;
  remainingCents: number;
  todayStr: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [mode, setMode] = useState<"expense" | "topup">(initialMode);
  const [amountText, setAmountText] = useState("");
  const [category, setCategory] = useState<string>("food");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [spentOn, setSpentOn] = useState(todayStr);

  const [state, formAction, isPending] = useActionState(
    addTransactionAction,
    INITIAL_ACTION,
  );
  const lastHandledTs = useRef(0);
  const amountInputRef = useRef<HTMLInputElement>(null);

  // Reset the form whenever the sheet is (re)opened. Adjusting state during
  // render is React's endorsed pattern for reacting to a changed input, and
  // avoids the extra render pass of setState-in-effect.
  const [formSeed, setFormSeed] = useState({ open, initialMode, todayStr });
  if (
    formSeed.open !== open ||
    formSeed.initialMode !== initialMode ||
    formSeed.todayStr !== todayStr
  ) {
    setFormSeed({ open, initialMode, todayStr });
    if (open) {
      setMode(initialMode);
      setAmountText("");
      setTitle("");
      setNote("");
      setSpentOn(todayStr);
      setCategory(initialMode === "topup" ? "topup" : "food");
    }
  }

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => amountInputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (state.ok && state.ts > lastHandledTs.current) {
      lastHandledTs.current = state.ts;
      onSaved(state.message ?? "Saved to purse");
      onClose();
    }
  }, [state.ok, state.ts, state.message, onClose, onSaved]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const meta = getCurrencyMeta(currency);
  const parsedAmount = Number(amountText.replace(/[$₹€£,\s]/g, ""));
  const validCents =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? Math.round(parsedAmount * 100)
      : 0;

  const projectedCents =
    mode === "expense"
      ? remainingCents - validCents
      : remainingCents + validCents;

  const willOverdraw = mode === "expense" && validCents > 0 && projectedCents < 0;

  const addQuickChip = (val: number) => {
    const current = Number(amountText.replace(/[$₹€£,\s]/g, "")) || 0;
    const next = current + val;
    setAmountText(String(next));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-obsidian/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="sheet-up max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-t-[30px] border border-stroke bg-surface p-6 shadow-2xl sm:rounded-[30px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-stroke sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="inline-flex rounded-2xl bg-canvas p-1">
            <button
              type="button"
              onClick={() => {
                setMode("expense");
                if (category === "topup") setCategory("food");
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition ${
                mode === "expense"
                  ? "bg-obsidian text-white shadow-xs"
                  : "text-muted hover:text-ink"
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5 text-[#FDA4AF]" />
              Subtract Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("topup");
                setCategory("topup");
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition ${
                mode === "topup"
                  ? "bg-obsidian text-white shadow-xs"
                  : "text-muted hover:text-ink"
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5 text-lime" />
              Top Up Purse
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-canvas text-muted transition hover:bg-stroke/60 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form action={formAction} className="mt-5 space-y-5">
          <input type="hidden" name="type" value={mode} />
          <input
            type="hidden"
            name="category"
            value={mode === "topup" ? "topup" : category}
          />

          {/* Giant Amount Input + Live Purse Balance Preview */}
          <div className="rounded-3xl border border-stroke bg-canvas/70 px-5 py-5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              {mode === "expense" ? "Amount to subtract" : "Amount to add"}
            </p>
            <div className="mt-2 flex items-center justify-center">
              <span className="text-[28px] font-semibold text-muted">
                {mode === "expense" ? "-" : "+"}
                {meta.symbol}
              </span>
              <input
                ref={amountInputRef}
                name="amount"
                inputMode="decimal"
                autoComplete="off"
                required
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                placeholder="0.00"
                className="w-44 bg-transparent pl-1 text-left text-[40px] font-bold tracking-[-0.03em] tabular-nums text-ink outline-none placeholder:text-subtle/50"
              />
            </div>

            {/* Live purse preview */}
            <div className="mt-2.5 flex justify-center">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold tabular-nums transition-colors ${
                  willOverdraw
                    ? "bg-[#FFF1F2] text-[#BE123C]"
                    : mode === "topup" && validCents > 0
                      ? "bg-[#ECFCCB] text-[#3F6212]"
                      : "bg-surface text-muted ring-1 ring-stroke"
                }`}
              >
                {validCents > 0 ? (
                  willOverdraw ? (
                    <>
                      Overdraws purse to {formatMoney(projectedCents, currency)}
                    </>
                  ) : (
                    <>
                      Purse after this: {formatMoney(projectedCents, currency)}
                    </>
                  )
                ) : (
                  <>Current purse: {formatMoney(remainingCents, currency)}</>
                )}
              </span>
            </div>

            {/* Quick Chips */}
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {meta.quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => addQuickChip(chip)}
                  className="rounded-full bg-surface px-3 py-1 font-mono text-[11px] font-semibold text-ink ring-1 ring-stroke transition hover:bg-obsidian hover:text-lime active:scale-95"
                >
                  +{meta.symbol}
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Category Grid (only for expense mode) */}
          {mode === "expense" && (
            <div>
              <p className="mb-2.5 text-[12px] font-semibold text-ink">
                Category
              </p>
              <div className="grid grid-cols-3 gap-2">
                {EXPENSE_CATEGORIES.map((c) => {
                  const selected = category === c.slug;
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => setCategory(c.slug)}
                      className={`flex items-center gap-2 rounded-2xl border px-2.5 py-2 text-left transition ${
                        selected
                          ? "border-obsidian bg-obsidian text-white shadow-xs"
                          : "border-stroke bg-surface text-ink hover:bg-canvas"
                      }`}
                    >
                      <CategoryIcon slug={c.slug} size="sm" />
                      <span className="truncate text-[12px] font-semibold">
                        {c.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Title & Date */}
          <div className="grid gap-3 sm:grid-cols-[1fr_9.5rem]">
            <div>
              <label className="block text-[12px] font-semibold text-ink">
                {mode === "expense" ? "What was it?" : "Source"}
              </label>
              <input
                name="title"
                required
                maxLength={70}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  PLACEHOLDERS[mode === "topup" ? "topup" : category] ??
                  "Add a title"
                }
                className="mt-1.5 w-full rounded-2xl border border-stroke bg-canvas/60 px-4 py-3 text-[14px] text-ink outline-none transition placeholder:text-subtle focus:border-obsidian focus:bg-surface"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-ink">
                Date
              </label>
              <input
                type="date"
                name="spentOn"
                required
                value={spentOn}
                max={todayStr}
                onChange={(e) => setSpentOn(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-stroke bg-canvas/60 px-3.5 py-3 font-mono text-[12px] text-ink outline-none transition focus:border-obsidian focus:bg-surface"
              />
            </div>
          </div>

          {/* Optional Note */}
          <div>
            <label className="block text-[12px] font-semibold text-ink">
              Note <span className="font-normal text-subtle">(optional)</span>
            </label>
            <input
              name="note"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Any small detail..."
              className="mt-1.5 w-full rounded-2xl border border-stroke bg-canvas/60 px-4 py-2.5 text-[13px] text-ink outline-none transition placeholder:text-subtle focus:border-obsidian focus:bg-surface"
            />
          </div>

          {state.error && (
            <p className="rounded-xl bg-[#FFF1F2] px-3.5 py-2.5 text-[12px] font-medium text-[#BE123C]">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className={`w-full rounded-2xl px-5 py-3.5 text-[14px] font-semibold transition active:scale-[0.99] disabled:opacity-60 ${
              mode === "topup"
                ? "bg-lime text-obsidian hover:brightness-95"
                : "bg-obsidian text-white hover:bg-obsidian/90"
            }`}
          >
            {isPending
              ? "Updating purse..."
              : validCents > 0
                ? mode === "expense"
                  ? `Subtract ${formatMoney(validCents, currency)} from Purse`
                  : `Add ${formatMoney(validCents, currency)} to Purse`
                : mode === "expense"
                  ? "Subtract from Purse"
                  : "Add to Purse"}
          </button>
        </form>
      </div>
    </div>
  );
}
