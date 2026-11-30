# Deploying Pouch (free) — website + Android `.apk`

The app builds without any environment variables. It only needs a Postgres URL
at **runtime**, so a missing variable can never break the build again.

Fonts are self-hosted from npm (`@fontsource-variable/*`), so the build never
makes an external request — no Google Fonts outage can fail a deploy.

## 1. Free database (Neon or Supabase)

**Neon**

1. Sign up at [neon.tech](https://neon.tech) (free tier).
2. Create a project, copy the connection string. It looks like:
   ```
   postgresql://neondb_owner:password@ep-xxx.aws.neon.tech/neondb?sslmode=require
   ```

**Supabase**

Use the **connection pooler** host, not the database host. Vercel cannot
resolve `db.<project-ref>.supabase.co`, and the error it produces —
`getaddrinfo ENOTFOUND db.<project-ref>.supabase.co` — is what the
"Database says no answer." screen prints.

```
postgresql://<user>.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
```

Create a role for the app and give it the three tables it needs:

```sql
create role pouch_app login password '...';
grant usage on schema public to pouch_app;
grant select, insert, update, delete on users, sessions, transactions to pouch_app;
grant usage, select on all sequences in schema public to pouch_app;
```

## 2. Deploy on Vercel

1. Push this repo to GitHub, then import it at [vercel.com/new](https://vercel.com/new).
2. **Project → Settings → Environment Variables → New**
   - Key: `DATABASE_URL`
   - Value: your connection string
   - Environments: **Production** *and* **Preview**
3. **Deployments → ⋯ → Redeploy** (env vars only apply to new builds).

> `POSTGRES_URL`, `POSTGRES_PRISMA_URL`, `NEON_DATABASE_URL` and
> `SUPABASE_DB_URL` are also accepted, in that order.
>
> A redeploy rebuilds the project, so the server-action IDs change. Nothing
> caches them, but a hand-written script that talks to the server actions has
> to read the new IDs out of the published client chunks.

## 3. Create the tables (once)

From your project folder, with the hosted URL in `.env`:

```bash
npx drizzle-kit push
```

This creates `users`, `sessions` and `transactions`. Visit
`https://your-app.vercel.app/api/health` — it should return
`{"ok":true,"configured":true,"schema":true}`.

> The health endpoint also proves the schema exists. If it reports
> `relation "users" does not exist`, step 3 has not been run yet.

## 4. Android `.apk`

The site serves `/.well-known/assetlinks.json`, which is what lets Android
verify that the installed app really belongs to this site (Android 9+) and open
it full-screen, with no browser URL bar. It answers with an empty list until
two variables are set, and the app's "Package for Stores" panel explains the
same thing in the UI.

**With the key in this repository** (the fastest route)

1. Sign the APK with `android/pouch-android.p12` (password `pouch-android`).
2. Add to Vercel:
   - `ANDROID_PACKAGE_NAME=com.pouch.tracker`
   - `ANDROID_SHA256_FINGERPRINT=8B:CA:7D:20:E7:85:B8:E8:D7:27:E5:FB:76:EF:74:5B:AA:24:AC:E9:5A:BB:2F:30:39:33:C2:EF:98:04:29:F7`
3. Redeploy, then install the signed APK.

`android/README.md` has the `apksigner` commands and the details.

**With PWABuilder** (the flow the app describes)

1. Open [pwabuilder.com](https://www.pwabuilder.com), paste your live HTTPS URL.
2. **Package for stores → Android** → keep **Signing key: New** → **Download**.
3. Unzip it and copy `package_name` + `sha256_cert_fingerprints` from its
   `assetlinks.json`.
4. Add them to Vercel as `ANDROID_PACKAGE_NAME` and
   `ANDROID_SHA256_FINGERPRINT` — the fingerprint accepts a comma-separated
   list, so the key in this repository can stay alongside it.
5. Redeploy, then install the **`*-signed.apk`** on your Android phone.

`scripts/e2e/pwa-package.mjs` automates step 2-3 and prints the fingerprint.

## 5. Verify the deployment end to end

`scripts/e2e/production-e2e.mjs` drives the deployed site the way a browser
does — it reads the build-specific server-action IDs out of the published
client chunks, posts real Next.js server-action requests, and asserts on the
rendered RSC payloads. Fifteen flows cover the health endpoint, the auth
portal, registration, sign-in, sign-out, expenses, top-ups, wallet settings,
deleting a transaction, resetting the purse, the demo purse and the asset
links.

```bash
node scripts/e2e/production-e2e.mjs --out report.json
```

`.github/workflows/production-e2e.yml` runs it on every push and publishes the
report to the `e2e-reports` branch. The harness creates one throwaway account
per run and removes it again through the `pouch_e2e_cleanup` procedure, which
only ever deletes accounts in the `Arena E2E ` namespace.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| “Almost live. Just connect the database.” screen | `DATABASE_URL` missing — add it, then **Redeploy**. |
| “Database says no answer.” screen | Wrong password/host, or tables not created — the screen prints the exact driver error; run `npx drizzle-kit push`. |
| `getaddrinfo ENOTFOUND db.<ref>.supabase.co` | The URL points at the Supabase database host; switch to the `*.pooler.supabase.com` host (section 1). |
| `/api/health` returns 503 | Same as above; the JSON body names the exact problem and, for a missing schema, the fix. |
| Login says “Incorrect owner name or password” | The owner name is the key (`normalizeOwnerKey` lower-cases it). Use the same name you registered with. |
| `Server Action unavailable.` (HTTP 409) | The server-action ID belongs to an older build. Read the current IDs out of the client chunks. |
| Vercel build fails on page data | Fixed: the DB client is lazy, so builds never touch the database. |
