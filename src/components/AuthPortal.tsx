"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Coffee,
  FileDown,
  Lock,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserRound,
  Utensils,
  Wallet,
} from "lucide-react";
import {
  demoLoginAction,
  loginAction,
  registerAction,
} from "@/app/actions";
import { useAppRuntime } from "@/components/PwaContext";
import {
  CURRENCIES,
  formatMoney,
  INITIAL_ACTION,
  type CurrencyCode,
} from "@/lib/wallet";

const DEMO_TAPS = [
  { label: "Coffee", cents: 650, icon: Coffee },
  { label: "Lunch", cents: 1800, icon: Utensils },
  { label: "Groceries", cents: 4850, icon: ShoppingBag },
] as const;

const OWNER_STORAGE_KEY = "pouch_owner_name";

/** Listen for the remembered owner changing in another tab. */
function subscribeToOwnerStore(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

/** Client snapshot of the remembered owner name. */
function readOwnerFromStore(): string {
  try {
    return window.localStorage.getItem(OWNER_STORAGE_KEY) ?? "";
  } catch {
    // Ignore storage access errors
    return "";
  }
}

/** Server snapshot: nothing is remembered before hydration. */
function readOwnerOnServer(): string {
  return "";
}

export function AuthPortal() {
  useAppRuntime(false);

  const [mode, setMode] = useState<"register" | "login">("register");
  const [ownerInput, setOwnerInput] = useState("");
  const [rememberAlways, setRememberAlways] = useState(true);
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [demoPurse, setDemoPurse] = useState(240000);
  const [lastTap, setLastTap] = useState<string | null>(null);

  const [regState, regAction, regPending] = useActionState(
    registerAction,
    INITIAL_ACTION,
  );
  const [loginState, signAction, loginPending] = useActionState(
    loginAction,
    INITIAL_ACTION,
  );

  // Pre-fill last remembered owner name if the user previously signed out.
  // useSyncExternalStore keeps this hydration-safe (server renders empty,
  // client fills in after hydration) without a setState-in-effect.
  const savedOwner = useSyncExternalStore(
    subscribeToOwnerStore,
    readOwnerFromStore,
    readOwnerOnServer,
  );
  const [ownerPrefill, setOwnerPrefill] = useState<string | null>(null);
  if (ownerPrefill === null && savedOwner) {
    setOwnerPrefill(savedOwner);
    setOwnerInput(savedOwner);
    setMode("login");
  }

  const persistOwnerLocally = () => {
    try {
      if (rememberAlways && ownerInput.trim()) {
        window.localStorage.setItem(OWNER_STORAGE_KEY, ownerInput.trim());
      }
    } catch {
      // Ignore storage access errors
    }
  };

  const currencyMeta =
    CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];

  const demoPercent = Math.max(
    0,
    Math.min(100, Math.round((demoPurse / 240000) * 100)),
  );

  const tapDemoSpend = (label: string, cents: number) => {
    setDemoPurse((prev) => prev - cents);
    setLastTap(`-${formatMoney(cents, "USD")} ${label}`);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto grid min-h-screen max-w-[1140px] items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-12">
        {/* Left Showcase Column */}
        <div className="flex flex-col justify-center">
          {/* Brand mark */}
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-obsidian shadow-sm">
              <Wallet className="h-5 w-5 text-lime" strokeWidth={2.2} />
            </span>
            <div>
              <span className="text-[20px] font-bold tracking-[-0.03em] text-ink">
                Pouch
              </span>
              <span className="ml-2 rounded-full bg-obsidian/5 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                Personal Purse
              </span>
            </div>
          </div>

          <h1 className="mt-7 text-[36px] font-bold leading-[1.06] tracking-[-0.035em] text-ink sm:text-[48px]">
            Start with a purse.
            <br />
            <span className="text-muted">Subtract as you live.</span>
          </h1>

          <p className="mt-4 max-w-[45ch] text-[15px] leading-relaxed text-muted sm:text-[16px]">
            No email, no clutter. Pick an owner name and password, set your
            starting purse balance, subtract expenses on the fly, and export
            crisp PDF statements anytime.
          </p>

          {/* Interactive Try-It Mini Purse Preview */}
          <div className="mt-8 max-w-[440px] rounded-[28px] bg-obsidian p-6 text-white shadow-[0_24px_56px_-22px_rgba(18,21,25,0.45)] ring-1 ring-white/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-lime" />
                <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-white/55">
                  Interactive Preview · Tap to subtract
                </span>
              </div>
              {demoPurse !== 240000 && (
                <button
                  type="button"
                  onClick={() => {
                    setDemoPurse(240000);
                    setLastTap(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/75 transition hover:bg-white/20"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>

            <div className="mt-5 flex items-baseline justify-between gap-2">
              <div>
                <p className="text-[11px] text-white/45">Remaining purse</p>
                <p
                  className={`mt-0.5 text-[34px] font-bold tracking-[-0.03em] tabular-nums transition-colors ${
                    demoPurse < 0 ? "text-[#FB7185]" : "text-white"
                  }`}
                >
                  {formatMoney(demoPurse, "USD")}
                </p>
              </div>
              {lastTap && (
                <span
                  key={demoPurse}
                  className="pop-in rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] font-medium text-[#FDA4AF]"
                >
                  {lastTap}
                </span>
              )}
            </div>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  demoPurse < 0 ? "bg-[#FB7185]" : "bg-lime"
                }`}
                style={{ width: `${Math.max(demoPercent, 3)}%` }}
              />
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {DEMO_TAPS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => tapDemoSpend(item.label, item.cents)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] font-medium text-white/90 ring-1 ring-white/10 transition hover:bg-lime hover:text-obsidian active:scale-95"
                  >
                    <Icon className="h-3.5 w-3.5" />
                    -{formatMoney(item.cents, "USD")} {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-medium text-muted">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Owner + password only
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileDown className="h-4 w-4 text-emerald-600" />
              Instant PDF &amp; CSV export
            </span>
            <span className="inline-flex items-center gap-1.5">
              <PackageCheck className="h-4 w-4 text-emerald-600" />
              Android .APK ready
            </span>
          </div>
        </div>

        {/* Right Owner Portal Card */}
        <div className="w-full max-w-[460px] justify-self-center lg:justify-self-end">
          <div className="rounded-[28px] border border-stroke bg-surface p-6 shadow-[0_14px_40px_-24px_rgba(18,21,25,0.2)] sm:p-8">
            {/* Segmented Mode Tabs */}
            <div className="grid grid-cols-2 rounded-2xl bg-canvas p-1">
              <button
                type="button"
                onClick={() => setMode("register")}
                className={`rounded-xl py-2.5 text-[13px] font-semibold transition ${
                  mode === "register"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-muted hover:text-ink"
                }`}
              >
                New Owner Purse
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className={`rounded-xl py-2.5 text-[13px] font-semibold transition ${
                  mode === "login"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-muted hover:text-ink"
                }`}
              >
                Owner Login
              </button>
            </div>

            {mode === "register" ? (
              <form
                action={regAction}
                onSubmit={persistOwnerLocally}
                className="mt-6 space-y-4"
              >
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-[12px] font-semibold text-ink">
                      New Owner Name
                    </label>
                    <div className="relative mt-1.5">
                      <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                      <input
                        name="ownerName"
                        required
                        minLength={2}
                        maxLength={50}
                        autoComplete="username"
                        value={ownerInput}
                        onChange={(e) => setOwnerInput(e.target.value)}
                        placeholder="e.g. Aarav"
                        className="w-full rounded-2xl border border-stroke bg-canvas/60 py-3 pl-10 pr-3.5 text-[14px] text-ink outline-none transition placeholder:text-subtle focus:border-obsidian focus:bg-surface"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-ink">
                      New Password
                    </label>
                    <div className="relative mt-1.5">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                      <input
                        name="password"
                        type="password"
                        required
                        minLength={4}
                        autoComplete="new-password"
                        placeholder="Min 4 chars"
                        className="w-full rounded-2xl border border-stroke bg-canvas/60 py-3 pl-10 pr-3.5 text-[14px] text-ink outline-none transition placeholder:text-subtle focus:border-obsidian focus:bg-surface"
                      />
                    </div>
                  </div>
                </div>

                {/* Starting Purse Section */}
                <div className="rounded-2xl border border-stroke bg-canvas/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-ink">
                      Initial Purse Amount
                    </span>
                    <div className="flex gap-1">
                      {CURRENCIES.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => setCurrency(c.code)}
                          className={`rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition ${
                            currency === c.code
                              ? "bg-obsidian text-lime"
                              : "bg-surface text-muted hover:text-ink"
                          }`}
                        >
                          {c.symbol}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input type="hidden" name="currency" value={currency} />

                  <div className="mt-3 flex items-center rounded-xl border border-stroke bg-surface px-3.5 focus-within:border-obsidian">
                    <span className="text-[18px] font-semibold text-muted">
                      {currencyMeta.symbol}
                    </span>
                    <input
                      name="initialBalance"
                      inputMode="decimal"
                      required
                      defaultValue={String(currencyMeta.sampleInitial)}
                      key={currency}
                      placeholder={String(currencyMeta.sampleInitial)}
                      className="w-full bg-transparent py-2.5 pl-2 text-[20px] font-bold tabular-nums text-ink outline-none placeholder:text-subtle"
                    />
                    <span className="font-mono text-[10px] font-medium text-subtle">
                      {currencyMeta.code}
                    </span>
                  </div>

                  <div className="mt-3">
                    <input
                      name="walletName"
                      defaultValue="Everyday Purse"
                      maxLength={40}
                      placeholder="Purse label (e.g. Monthly Purse)"
                      className="w-full rounded-xl border border-stroke bg-surface px-3.5 py-2 text-[13px] text-ink outline-none transition placeholder:text-subtle focus:border-obsidian"
                    />
                  </div>
                </div>

                {/* Remember Me Always Toggle */}
                <RememberAlwaysField
                  checked={rememberAlways}
                  onChange={setRememberAlways}
                />

                {regState.error && (
                  <p className="rounded-xl bg-[#FFF1F2] px-3.5 py-2.5 text-[12px] font-medium text-[#BE123C]">
                    {regState.error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={regPending}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-obsidian px-5 py-3.5 text-[14px] font-semibold text-white transition hover:bg-obsidian/90 active:scale-[0.99] disabled:opacity-60"
                >
                  {regPending ? "Creating purse..." : "Create & Open My Purse"}
                  <ArrowRight className="h-4 w-4 text-lime" />
                </button>
              </form>
            ) : (
              <form
                action={signAction}
                onSubmit={persistOwnerLocally}
                className="mt-6 space-y-4"
              >
                <div>
                  <label className="block text-[12px] font-semibold text-ink">
                    Owner Name
                  </label>
                  <div className="relative mt-1.5">
                    <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                    <input
                      name="ownerName"
                      required
                      autoComplete="username"
                      value={ownerInput}
                      onChange={(e) => setOwnerInput(e.target.value)}
                      placeholder="Your owner name"
                      className="w-full rounded-2xl border border-stroke bg-canvas/60 py-3 pl-10 pr-4 text-[14px] text-ink outline-none transition placeholder:text-subtle focus:border-obsidian focus:bg-surface"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-ink">
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                    <input
                      name="password"
                      type="password"
                      required
                      autoComplete="current-password"
                      placeholder="Your password"
                      className="w-full rounded-2xl border border-stroke bg-canvas/60 py-3 pl-10 pr-4 text-[14px] text-ink outline-none transition placeholder:text-subtle focus:border-obsidian focus:bg-surface"
                    />
                  </div>
                </div>

                {/* Remember Me Always Toggle */}
                <RememberAlwaysField
                  checked={rememberAlways}
                  onChange={setRememberAlways}
                />

                {loginState.error && (
                  <p className="rounded-xl bg-[#FFF1F2] px-3.5 py-2.5 text-[12px] font-medium text-[#BE123C]">
                    {loginState.error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loginPending}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-obsidian px-5 py-3.5 text-[14px] font-semibold text-white transition hover:bg-obsidian/90 active:scale-[0.99] disabled:opacity-60"
                >
                  {loginPending ? "Unlocking..." : "Unlock My Purse"}
                  <ArrowRight className="h-4 w-4 text-lime" />
                </button>
              </form>
            )}

            {/* One-tap Demo Purse */}
            <div className="mt-6 border-t border-stroke pt-5">
              <form action={demoLoginAction}>
                <button
                  type="submit"
                  className="flex w-full items-center justify-between rounded-2xl border border-stroke bg-canvas/70 px-4 py-3 text-left transition hover:border-obsidian/30 hover:bg-canvas"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-lime/35 text-obsidian">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-[13px] font-semibold text-ink">
                        Explore Live Demo Purse
                      </span>
                      <span className="block text-[11px] text-muted">
                        Pre-loaded with $2,400 &amp; PDF export ready
                      </span>
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RememberAlwaysField({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-stroke bg-canvas/60 px-3.5 py-2.5 transition hover:border-obsidian/25">
      <div>
        <span className="block text-[12px] font-semibold text-ink">
          Remember me always
        </span>
        <span className="block text-[11px] text-muted">
          Stay signed in permanently on this browser &amp; Android APK
        </span>
      </div>
      <span className="relative inline-flex items-center">
        <input
          type="checkbox"
          name="rememberAlways"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span className="h-6 w-11 rounded-full bg-stroke transition peer-checked:bg-obsidian peer-focus-visible:ring-2 peer-focus-visible:ring-obsidian/40" />
        <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition peer-checked:translate-x-5 peer-checked:bg-lime" />
      </span>
    </label>
  );
}
