# Deploying Pouch (free) — website + Android `.apk`

The app builds without any environment variables. It only needs a Postgres URL
at **runtime**, so a missing variable can never break the build again.

Fonts are self-hosted from npm (`@fontsource-variable/*`), so the build never
makes an external request — no Google Fonts outage can fail a deploy.

## 1. Free database (Neon)

1. Sign up at [neon.tech](https://neon.tech) (free tier).
2. Create a project, copy the connection string. It looks like:
   ```
   postgresql://neondb_owner:password@ep-xxx.aws.neon.tech/neondb?sslmode=require
   ```

## 2. Deploy on Vercel

1. Push this repo to GitHub, then import it at [vercel.com/new](https://vercel.com/new).
2. **Project → Settings → Environment Variables → New**
   - Key: `DATABASE_URL`
   - Value: your Neon connection string
   - Environments: **Production** *and* **Preview**
3. **Deployments → ⋯ → Redeploy** (env vars only apply to new builds).

> `POSTGRES_URL`, `POSTGRES_PRISMA_URL`, `NEON_DATABASE_URL` and
> `SUPABASE_DB_URL` are also accepted, in that order.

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

## 4. Android `.apk` (PWABuilder — Option B, $0)

1. Open [pwabuilder.com](https://www.pwabuilder.com), paste your live HTTPS URL.
2. **Package for stores → Android** → keep **Signing key: New** → **Download**.
3. Unzip it and copy `package_name` + `sha256_cert_fingerprints` from its
   `assetlinks.json`.
4. In Vercel add:
   - `ANDROID_PACKAGE_NAME=app.pouch.wallet`
   - `ANDROID_SHA256_FINGERPRINT=AA:BB:CC:...` (comma-separate multiple keys)
5. Redeploy, then install the **`*-signed.apk`** on your Android phone.

The app serves `/.well-known/assetlinks.json` from those variables so the APK
opens full-screen with no browser URL bar. Without them the route still
answers (with an empty list) instead of 404-ing.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| “Almost live. Just connect the database.” screen | `DATABASE_URL` missing — add it, then **Redeploy**. |
| “Database says no answer.” screen | Wrong password/host, or tables not created — the screen prints the exact driver error; run `npx drizzle-kit push`. |
| `/api/health` returns 503 | Same as above; the JSON body names the exact problem and, for a missing schema, the fix. |
| Login says “Incorrect owner name or password” | The owner name is the key (`normalizeOwnerKey` lower-cases it). Use the same name you registered with. |
| Vercel build fails on page data | Fixed: the DB client is lazy, so builds never touch the database. |
