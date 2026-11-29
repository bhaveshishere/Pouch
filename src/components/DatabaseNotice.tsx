import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Database,
  KeyRound,
  RefreshCw,
  Terminal,
} from "lucide-react";

const ENV_SNIPPET = `DATABASE_URL=postgresql://user:password@host/db?sslmode=require`;

export function DatabaseNotice({
  reason,
  detail,
}: {
  reason: "missing" | "unreachable";
  detail?: string;
}) {
  const missing = reason === "missing";

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto grid min-h-screen max-w-[1080px] items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Left: explanation */}
        <div>
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-obsidian">
              <Database className="h-5 w-5 text-lime" strokeWidth={2.2} />
            </span>
            <div>
              <p className="text-[20px] font-bold tracking-[-0.03em]">Pouch</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Personal Purse
              </p>
            </div>
          </div>

          <h1 className="mt-7 text-[34px] font-bold leading-[1.08] tracking-[-0.035em] sm:text-[42px]">
            {missing ? (
              <>
                Almost live.
                <br />
                <span className="text-muted">Just connect the database.</span>
              </>
            ) : (
              <>
                Database says
                <br />
                <span className="text-muted">no answer.</span>
              </>
            )}
          </h1>

          <p className="mt-4 max-w-[48ch] text-[15px] leading-relaxed text-muted">
            {missing
              ? "Your deploy built successfully — the app only needs a Postgres connection string. Add it once in Vercel and every purse, session, and PDF export starts working."
              : "The environment variable is present, but the database refused the connection. Check the credentials, or push the tables with the command on the right."}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-medium text-muted">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-emerald-600" />
              Free Neon or Supabase tier
            </span>
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw className="h-4 w-4 text-emerald-600" />
              No code changes needed
            </span>
          </div>

          {detail && (
            <p className="mt-6 max-w-[52ch] overflow-x-auto rounded-2xl border border-[#FDA4AF] bg-[#FFF1F2] px-4 py-3 font-mono text-[11px] leading-relaxed text-[#BE123C]">
              {detail}
            </p>
          )}
        </div>

        {/* Right: fix steps */}
        <div className="w-full max-w-[470px] justify-self-center lg:justify-self-end">
          <div className="rounded-[28px] border border-stroke bg-surface p-6 shadow-[0_14px_40px_-24px_rgba(18,21,25,0.2)] sm:p-7">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <p className="text-[13px] font-bold">Fix it in four steps</p>
            </div>

            <ol className="mt-5 space-y-4">
              <Step
                n="1"
                title="Create a free Postgres database"
                body="Sign up at neon.tech (or supabase.com), create a project, and copy the connection string. It starts with postgresql://"
              />
              <Step
                n="2"
                title="Add it to Vercel"
                body="Project → Settings → Environment Variables → New. Name it DATABASE_URL, paste the string, and tick Production + Preview."
              />
              <Step
                n="3"
                title="Redeploy"
                body="Deployments → ⋯ → Redeploy. Environment variables only apply to new builds."
              />
              <Step
                n="4"
                title="Create the tables"
                body="From your project folder, run the command below with the same DATABASE_URL in .env — it creates users, sessions and transactions."
              />
            </ol>

            <div className="mt-5 rounded-2xl bg-obsidian p-4">
              <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-lime">
                <Terminal className="h-3.5 w-3.5" />
                Environment variable
              </p>
              <code className="mt-2 block overflow-x-auto whitespace-pre font-mono text-[11px] leading-relaxed text-white/80">
                {ENV_SNIPPET}
              </code>
              <p className="mt-3 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-lime">
                <Terminal className="h-3.5 w-3.5" />
                Then push the schema
              </p>
              <code className="mt-2 block overflow-x-auto whitespace-pre font-mono text-[11px] leading-relaxed text-white/80">
                npx drizzle-kit push
              </code>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-2xl bg-obsidian px-4 py-3 text-[13px] font-semibold text-white transition hover:bg-obsidian/90"
              >
                Retry connection
                <ArrowRight className="h-4 w-4 text-lime" />
              </Link>
              <a
                href="https://neon.tech"
                target="_blank"
                rel="noreferrer"
                className="rounded-2xl border border-stroke px-4 py-3 text-[13px] font-semibold text-ink transition hover:bg-canvas"
              >
                Get a free database ↗
              </a>
            </div>

            <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-subtle">
              Also accepts POSTGRES_URL · NEON_DATABASE_URL · SUPABASE_DB_URL
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Step({
  n,
  title,
  body,
}: {
  n: string;
  title: string;
  body: string;
}) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime/40 font-mono text-[11px] font-bold text-obsidian">
        {n}
      </span>
      <div>
        <p className="text-[13px] font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{body}</p>
      </div>
    </li>
  );
}
