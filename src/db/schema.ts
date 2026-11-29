import {
  pgTable,
  serial,
  integer,
  text,
  boolean,
  date,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  ownerName: text("owner_name").notNull(),
  ownerKey: text("owner_key").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  walletName: text("wallet_name").notNull().default("Everyday Purse"),
  currency: text("currency").notNull().default("USD"),
  initialBalanceCents: integer("initial_balance_cents").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    token: text("token").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rememberAlways: boolean("remember_always").notNull().default(true),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const transactions = pgTable(
  "transactions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("expense"), // "expense" | "topup"
    amountCents: integer("amount_cents").notNull(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    note: text("note").notNull().default(""),
    spentOn: date("spent_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("transactions_user_spent_idx").on(t.userId, t.spentOn)],
);

export type UserRow = typeof users.$inferSelect;
export type TransactionRow = typeof transactions.$inferSelect;
