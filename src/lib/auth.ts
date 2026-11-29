import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, transactions, users } from "@/db/schema";
import {
  normalizeOwnerKey,
  shiftDateISO,
  todayISO,
  type SafeUser,
} from "@/lib/wallet";

export const SESSION_COOKIE = "pouch_session";
// RFC 6265bis max persistent cookie lifetime is 400 days (sliding on every visit = permanent)
export const REMEMBER_COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 400;
const REMEMBER_DB_TTL_MS = 1000 * 60 * 60 * 24 * 365 * 10; // 10 years
const TEMP_SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours when unchecked

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export async function createSession(
  userId: number,
  rememberAlways: boolean = true,
): Promise<void> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(
    Date.now() + (rememberAlways ? REMEMBER_DB_TTL_MS : TEMP_SESSION_TTL_MS),
  );

  await db.insert(sessions).values({
    token,
    userId,
    rememberAlways,
    expiresAt,
  });

  const hdrs = await headers();
  const isHttps = hdrs.get("x-forwarded-proto") === "https";

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    ...(rememberAlways ? { maxAge: REMEMBER_COOKIE_MAX_AGE_SEC } : {}),
  });
}

export async function refreshRememberedSession(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return false;

  const now = new Date();
  const [session] = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, now)))
    .limit(1);

  if (!session || !session.rememberAlways) return false;

  const nextExpiry = new Date(Date.now() + REMEMBER_DB_TTL_MS);
  await db
    .update(sessions)
    .set({ expiresAt: nextExpiry })
    .where(eq(sessions.token, token));

  const hdrs = await headers();
  const isHttps = hdrs.get("x-forwarded-proto") === "https";

  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: REMEMBER_COOKIE_MAX_AGE_SEC,
  });

  return true;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.token, token));
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const now = new Date();
  const rows = await db
    .select({
      id: users.id,
      name: users.ownerName,
      ownerKey: users.ownerKey,
      walletName: users.walletName,
      currency: users.currency,
      initialBalanceCents: users.initialBalanceCents,
      rememberAlways: sessions.rememberAlways,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, now)))
    .limit(1);

  return rows[0] ?? null;
}

/**
 * Ensures the interactive Demo Purse owner exists with realistic expenses
 * subtracted from a $2,400 starting purse so visitors can explore immediately.
 */
export async function ensureDemoUser(): Promise<number> {
  const demoOwnerName = "Maya Lin (Demo)";
  const demoKey = normalizeOwnerKey(demoOwnerName);

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.ownerKey, demoKey))
    .limit(1);

  if (existing[0]) {
    return existing[0].id;
  }

  const [created] = await db
    .insert(users)
    .values({
      ownerName: demoOwnerName,
      ownerKey: demoKey,
      passwordHash: hashPassword("demo1234"),
      walletName: "Everyday Purse",
      currency: "USD",
      initialBalanceCents: 240000, // $2,400.00 initial purse
    })
    .onConflictDoNothing()
    .returning({ id: users.id });

  if (!created) {
    const fallback = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.ownerKey, demoKey))
      .limit(1);
    return fallback[0].id;
  }

  const today = todayISO();
  const sampleRows = [
    {
      type: "expense",
      amountCents: 650,
      title: "Oat Cortado & Croissant",
      category: "coffee",
      note: "Morning stop at Sightglass",
      daysAgo: 0,
    },
    {
      type: "expense",
      amountCents: 1850,
      title: "Sweetgreen Harvest Bowl",
      category: "food",
      note: "Quick desk lunch",
      daysAgo: 0,
    },
    {
      type: "expense",
      amountCents: 7420,
      title: "Trader Joe's Weekly Run",
      category: "groceries",
      note: "Produce, pasta & olive oil",
      daysAgo: 1,
    },
    {
      type: "expense",
      amountCents: 1480,
      title: "Metro Pass Refill",
      category: "transport",
      note: "Commuter card",
      daysAgo: 2,
    },
    {
      type: "expense",
      amountCents: 4200,
      title: "Ramen Night with Sam",
      category: "food",
      note: "Split appetizers + two bowls",
      daysAgo: 3,
    },
    {
      type: "topup",
      amountCents: 25000,
      title: "Weekend Design Sprint",
      category: "topup",
      note: "Added straight to purse",
      daysAgo: 4,
    },
    {
      type: "expense",
      amountCents: 5800,
      title: "Fiber Internet Bill",
      category: "bills",
      note: "Monthly autopay",
      daysAgo: 5,
    },
    {
      type: "expense",
      amountCents: 3250,
      title: "Running Socks & Grip Tape",
      category: "shopping",
      note: "Local gear shop",
      daysAgo: 6,
    },
    {
      type: "expense",
      amountCents: 2800,
      title: "Indie Cinema Tickets",
      category: "fun",
      note: "Friday matinee + popcorn",
      daysAgo: 7,
    },
    {
      type: "expense",
      amountCents: 8940,
      title: "Farmers Market & Bakery",
      category: "groceries",
      note: "Sourdough, berries & cheeses",
      daysAgo: 8,
    },
    {
      type: "expense",
      amountCents: 2400,
      title: "Pharmacy Refill",
      category: "health",
      note: "Vitamins & allergy tabs",
      daysAgo: 9,
    },
    {
      type: "expense",
      amountCents: 575,
      title: "Iced Matcha Latte",
      category: "coffee",
      note: "Afternoon pick-me-up",
      daysAgo: 10,
    },
    {
      type: "expense",
      amountCents: 12500,
      title: "Electricity & Gas Share",
      category: "bills",
      note: "Apartment utilities",
      daysAgo: 11,
    },
    {
      type: "expense",
      amountCents: 1920,
      title: "Late Cab Home",
      category: "transport",
      note: "Rainy evening ride",
      daysAgo: 12,
    },
  ];

  await db.insert(transactions).values(
    sampleRows.map((row) => ({
      userId: created.id,
      type: row.type,
      amountCents: row.amountCents,
      title: row.title,
      category: row.category,
      note: row.note,
      spentOn: shiftDateISO(today, -row.daysAgo),
    })),
  );

  return created.id;
}
