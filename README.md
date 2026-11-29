# Pouch — Personal Purse & Expense Wallet

A single-owner money tracker. Pick an owner name and a password, set a starting
purse balance, subtract expenses as you live, and export a clean statement
whenever you want one. No email, no clutter, no third-party accounts.

Built with **Next.js 16** (App Router + Turbopack), **React 19**, **Drizzle
ORM** on **Postgres**, and **Tailwind CSS v4**.

---

## Features

| Area | What it does |
| --- | --- |
| **Auth** | Owner name + password (scrypt-hashed), 400-day "remember me" session, sliding keep-alive, instant demo purse for exploring |
| **Live purse** | Starting balance, expenses and top-ups, real-time remaining balance, runway meter, and a low-balance warning |
| **Add money / spend** | Slide-up sheet with categories, notes, custom date and one-tap amount chips; the balance updates instantly |
| **Analytics** | Daily burn, runway estimate, 14-day spending bars, category donut chart, biggest single hit |
| **Activity** | Full ledger with live search, type/category filters, and per-entry delete |
| **Export** | One-click PDF statement (jsPDF + AutoTable: summary cards, category breakdown, itemised ledger) and CSV |
| **PWA** | Installable manifest, maskable icons, screenshots, offline service worker with a retry screen |
| **Android `.apk`** | Ready for PWABuilder; Digital Asset Links served from `/.well-known/assetlinks.json` |

---

## Quick start (local)

```bash
npm install

# point at any Postgres (docker, neon, supabase…)
cp .env.example .env
# edit DATABASE_URL in .env

npx drizzle-kit push   # creates users, sessions, transactions

npm run dev
```

Open <http://localhost:3000>. The app tells you exactly what is missing if the
database is unreachable or the tables have not been pushed yet.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Production build — no network access required |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (React Compiler rules included) |
| `npm run typecheck` | `tsc --noEmit` |

---

## Deploying

See **[DEPLOY.md](./DEPLOY.md)** for the full walkthrough. The short version:

1. Create a free Postgres database (Neon or Supabase).
2. Set `DATABASE_URL` in Vercel → Project → Settings → Environment Variables
   for **Production** and **Preview**.
3. Redeploy.
4. Run `npx drizzle-kit push` once against the hosted database.
5. Check `https://<your-app>.vercel.app/api/health` returns
   `{"ok":true,"configured":true,"schema":true}`.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | **yes** | Postgres connection string. `POSTGRES_URL`, `POSTGRES_PRISMA_URL`, `NEON_DATABASE_URL` and `SUPABASE_DB_URL` are accepted as fallbacks. |
| `ANDROID_PACKAGE_NAME` | no | Android application id, used for the Digital Asset Links statement. |
| `ANDROID_SHA256_FINGERPRINT` | no | SHA-256 signing fingerprint(s) of the APK, comma-separated. |

Fonts are self-hosted from npm, so the production build never makes an
external request and cannot fail because of a third-party outage.

---

## Architecture

```
src/
├── app/
│   ├── page.tsx                    # Server component: auth gate + wallet render
│   ├── actions.ts                  # All server actions (auth, transactions, wallet)
│   ├── api/health/route.ts         # Deployment self-check (config + schema)
│   ├── api/session/keepalive/      # Sliding session refresh
│   ├── .well-known/assetlinks.json # Digital Asset Links for the Android APK
│   ├── manifest.ts                 # PWA manifest
│   └── pwa-icon, pwa-screenshot    # Generated PWA artwork
├── components/                     # AuthPortal, WalletShell, AnalyticsView, …
├── db/
│   ├── index.ts                    # Lazy Drizzle client (never touched at build time)
│   └── schema.ts                   # users, sessions, transactions
└── lib/
    ├── auth.ts                     # scrypt hashing, sessions, demo seed
    ├── wallet.ts                   # Money maths, categories, analytics
    ├── pdf.ts                      # PDF statement builder
    └── db-errors.ts                # Flattens driver errors for the UI
```

The database client is deliberately lazy: `next build` never opens a socket, so
a missing or wrong `DATABASE_URL` can only fail at runtime — and the runtime
tells you exactly what to fix.
