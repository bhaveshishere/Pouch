"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { transactions, users } from "@/db/schema";
import {
  createSession,
  destroySession,
  ensureDemoUser,
  getCurrentUser,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import {
  isCurrency,
  isValidCategory,
  normalizeOwnerKey,
  type ActionResult,
} from "@/lib/wallet";

function fail(error: string): ActionResult {
  return { ok: false, error, ts: Date.now() };
}

function ok(message?: string): ActionResult {
  return { ok: true, error: null, message, ts: Date.now() };
}

function parseAmountToCents(raw: string): number | null {
  const cleaned = raw.replace(/[$₹€£,\s]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0 || num > 100_000_000) return null;
  return Math.round(num * 100);
}

/* ---------- Auth Actions (Owner Name + Password Only) ---------- */

export async function registerAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ownerName = String(formData.get("ownerName") ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 50);
  const ownerKey = normalizeOwnerKey(ownerName);
  const password = String(formData.get("password") ?? "");
  const rememberAlways = formData.get("rememberAlways") === "on";
  const walletName =
    String(formData.get("walletName") ?? "").trim().slice(0, 40) ||
    "Everyday Purse";
  const currencyRaw = String(formData.get("currency") ?? "USD");
  const initialRaw = String(formData.get("initialBalance") ?? "0");

  if (ownerName.length < 2)
    return fail("Owner name needs to be at least 2 characters.");
  if (password.length < 4)
    return fail("Password needs to be at least 4 characters.");

  const currency = isCurrency(currencyRaw) ? currencyRaw : "USD";
  const initialBalanceCents = parseAmountToCents(initialRaw);
  if (initialBalanceCents === null)
    return fail("Enter a valid starting purse amount (e.g. 2500).");

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.ownerKey, ownerKey))
    .limit(1);

  if (existing.length > 0) {
    return fail(
      "That owner name already has a purse. Switch to Sign In or pick another owner name.",
    );
  }

  const [created] = await db
    .insert(users)
    .values({
      ownerName,
      ownerKey,
      passwordHash: hashPassword(password),
      walletName,
      currency,
      initialBalanceCents,
    })
    .returning({ id: users.id });

  await createSession(created.id, rememberAlways);
  revalidatePath("/");
  return ok("Purse created!");
}

export async function loginAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const ownerKey = normalizeOwnerKey(ownerName);
  const password = String(formData.get("password") ?? "");
  const rememberAlways = formData.get("rememberAlways") === "on";

  if (!ownerKey || !password)
    return fail("Enter your owner name and password.");

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.ownerKey, ownerKey))
    .limit(1);

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return fail("Incorrect owner name or password.");
  }

  await createSession(user.id, rememberAlways);
  revalidatePath("/");
  return ok("Welcome back!");
}

export async function demoLoginAction(): Promise<void> {
  const userId = await ensureDemoUser();
  await createSession(userId, true);
  revalidatePath("/");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  revalidatePath("/");
}

/* ---------- Wallet & Transaction Actions ---------- */

export async function addTransactionAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in first.");

  const typeRaw = String(formData.get("type") ?? "expense");
  const type = typeRaw === "topup" ? "topup" : "expense";
  const rawAmount = String(formData.get("amount") ?? "");
  const title = String(formData.get("title") ?? "").trim().slice(0, 70);
  const note = String(formData.get("note") ?? "").trim().slice(0, 120);
  const category =
    type === "topup" ? "topup" : String(formData.get("category") ?? "other");
  const spentOn = String(formData.get("spentOn") ?? "");

  const amountCents = parseAmountToCents(rawAmount);
  if (amountCents === null || amountCents <= 0) {
    return fail("Enter an amount greater than 0.");
  }
  if (!title) {
    return fail(
      type === "topup"
        ? "Add a short label for this top-up."
        : "What did you spend on?",
    );
  }
  if (!isValidCategory(category, type)) {
    return fail("Please choose a valid category.");
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(spentOn) ||
    Number.isNaN(new Date(`${spentOn}T00:00:00`).getTime())
  ) {
    return fail("Please choose a valid date.");
  }

  await db.insert(transactions).values({
    userId: user.id,
    type,
    amountCents,
    title,
    category,
    note,
    spentOn,
  });

  revalidatePath("/");
  return ok(
    type === "topup" ? "Added to your purse." : "Subtracted from your purse.",
  );
}

export async function deleteTransactionAction(id: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !Number.isInteger(id) || id <= 0) return;

  await db
    .delete(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)));

  revalidatePath("/");
}

export async function updateWalletAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in first.");

  const walletName =
    String(formData.get("walletName") ?? "").trim().slice(0, 40) ||
    "Everyday Purse";
  const currencyRaw = String(formData.get("currency") ?? user.currency);
  const initialRaw = String(formData.get("initialBalance") ?? "0");

  const initialBalanceCents = parseAmountToCents(initialRaw);
  if (initialBalanceCents === null) {
    return fail("Enter a valid initial purse amount.");
  }

  const currency = isCurrency(currencyRaw) ? currencyRaw : user.currency;

  await db
    .update(users)
    .set({
      walletName,
      currency,
      initialBalanceCents,
    })
    .where(eq(users.id, user.id));

  revalidatePath("/");
  return ok("Purse settings updated.");
}

export async function resetPurseAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in first.");

  const rawInitial = String(formData.get("newInitialBalance") ?? "");
  const newInitialCents = rawInitial
    ? parseAmountToCents(rawInitial)
    : user.initialBalanceCents;

  if (newInitialCents === null) {
    return fail("Enter a valid starting purse amount.");
  }

  await db.delete(transactions).where(eq(transactions.userId, user.id));
  await db
    .update(users)
    .set({ initialBalanceCents: newInitialCents })
    .where(eq(users.id, user.id));

  revalidatePath("/");
  return ok("Purse refreshed cleanly.");
}
