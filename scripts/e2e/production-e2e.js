/**
 * Production end-to-end harness for Pouch.
 *
 * This file is a Supabase Edge Function body (plain JavaScript so that the
 * loader can import it straight from GitHub as a `data:` module). The machine
 * that drives this repository has no route to the Vercel deployment, while the
 * Supabase edge runtime does, so the harness runs from there and talks to
 * production the way a browser does:
 *
 *   1. it downloads the published client chunks and reads the build-specific
 *      server-action IDs out of them (they are regenerated on every rebuild,
 *      so a hard-coded ID silently produces "Server Action unavailable."),
 *   2. it posts real Next.js server-action requests — a `next-action` header
 *      plus a React Flight `multipart/form-data` body, exactly what the
 *      browser's `encodeReply` produces,
 *   3. it asserts on the rendered RSC payloads and on the live database.
 *
 * The tiny loader that deploys it is:
 *
 *   const RAW = "https://raw.githubusercontent.com/bhaveshishere/Pouch/" +
 *     "arena/e4d429ff-pouch/scripts/e2e/production-e2e.js";
 *   const src = await (await fetch(RAW)).text();
 *   const bytes = new TextEncoder().encode(src);
 *   let bin = "";
 *   for (const b of bytes) bin += String.fromCharCode(b);
 *   const mod = await import("data:text/javascript;base64," + btoa(bin));
 *   Deno.serve(mod.main);
 */

/* -------------------------------------------------------------------------- */
/* Environment                                                                 */
/* -------------------------------------------------------------------------- */

function envGet(key) {
  try {
    return globalThis.Deno?.env?.get?.(key);
  } catch {
    return undefined;
  }
}

const BASE = (
  envGet("POUCH_BASE_URL") ?? "https://pouch-yourpersonaltracker.vercel.app"
).replace(/\/+$/, "");

const SESSION_COOKIE = "pouch_session";

/* -------------------------------------------------------------------------- */
/* Server-action wire format                                                  */
/* -------------------------------------------------------------------------- */

const BOUNDARY = "----pouchreactboundary";

/**
 * Reproduces the body that React's `encodeReply` builds for a server action:
 * the arguments travel in the part named "0" as a Flight-serialised array,
 * and every `FormData` argument is replaced by a `$K<n>` marker whose fields
 * are attached as separate parts named `_<n>_<field>`.
 */
function buildActionBody(args) {
  if (!args.some((arg) => arg.kind === "form")) {
    return {
      body: JSON.stringify(args.map((arg) => arg.value)),
      contentType: "text/plain;charset=UTF-8",
    };
  }

  const flightArgs = [];
  let body = "";
  args.forEach((arg, index) => {
    if (arg.kind === "form") {
      for (const [key, value] of Object.entries(arg.fields)) {
        body +=
          `--${BOUNDARY}\r\n` +
          `Content-Disposition: form-data; name="_${index + 1}_${key}"\r\n\r\n` +
          `${value}\r\n`;
      }
      flightArgs.push(`$K${index + 1}`);
      return;
    }
    flightArgs.push(arg.value);
  });

  body +=
    `--${BOUNDARY}\r\n` +
    `Content-Disposition: form-data; name="0"\r\n\r\n` +
    `${JSON.stringify(flightArgs)}\r\n`;
  body += `--${BOUNDARY}--\r\n`;

  return { body, contentType: `multipart/form-data; boundary=${BOUNDARY}` };
}

/* -------------------------------------------------------------------------- */
/* Action discovery                                                            */
/* -------------------------------------------------------------------------- */

async function discoverActions() {
  const html = await (
    await fetch(`${BASE}/`, { headers: { accept: "text/html" } })
  ).text();

  const paths = Array.from(
    new Set(
      Array.from(
        html.matchAll(/\/_next\/static\/immutable\/[A-Za-z0-9._/-]+\.js/g),
        (match) => match[0],
      ),
    ),
  );

  const map = {};
  for (const path of paths) {
    const source = await (
      await fetch(`${BASE}${path}`, { headers: { accept: "text/javascript" } })
    ).text();
    const segments = source.split("createServerReference");
    for (let index = 1; index < segments.length; index += 1) {
      const segment = segments[index].slice(0, 300);
      const id = segment.match(/\(?\"([0-9a-f]{42})\"/);
      const name = segment.match(/findSourceMapURL,\"([A-Za-z0-9_]+)\"/);
      if (id && name) map[name[1]] = id[1];
    }
  }
  return map;
}

let ACTIONS = {};

/* -------------------------------------------------------------------------- */
/* HTTP helpers                                                                */
/* -------------------------------------------------------------------------- */

async function callAction(name, args, cookie) {
  const id = ACTIONS[name];
  if (!id) throw new Error(`unknown server action: ${name}`);

  const { body, contentType } = buildActionBody(args);
  const headers = {
    accept: "text/x-component",
    "next-action": id,
    "content-type": contentType,
    "user-agent": "PouchProductionE2E/1.0",
  };
  if (cookie) headers.cookie = cookie;

  const response = await fetch(`${BASE}/`, {
    method: "POST",
    headers,
    body,
    redirect: "manual",
  });
  const text = await response.text();
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [];

  return { status: response.status, text, cookies };
}

function sessionCookie(cookies) {
  for (const raw of cookies) {
    const pair = (raw.split(";")[0] ?? "").trim();
    if (pair.startsWith(`${SESSION_COOKIE}=`)) return pair;
  }
  return undefined;
}

async function getPage(cookie) {
  const headers = { accept: "text/html" };
  if (cookie) headers.cookie = cookie;
  const response = await fetch(`${BASE}/`, { headers });
  return { status: response.status, html: await response.text() };
}

/* -------------------------------------------------------------------------- */
/* Database verification (PostgREST, service role)                             */
/* -------------------------------------------------------------------------- */

async function restGet(path) {
  const url = envGet("SUPABASE_URL");
  const key = envGet("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  try {
    const response = await fetch(`${url}/rest/v1/${path}`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function findTransactionIds(ownerName) {
  const users = await restGet(
    `users?owner_name=eq.${encodeURIComponent(ownerName)}&select=id`,
  );
  if (!users || users.length === 0) return [];
  const userId = users[0].id;
  const rows = await restGet(
    `transactions?user_id=eq.${userId}&select=id,title,type&order=id.asc`,
  );
  if (!rows) return [];
  return rows
    .filter((row) => row.title.startsWith("E2E "))
    .map((row) => row.id);
}

/* -------------------------------------------------------------------------- */
/* Flow recorder                                                                */
/* -------------------------------------------------------------------------- */

const flows = [];

function flow(id, title) {
  const created = { id, title, steps: [] };
  flows.push(created);
  return created;
}

function step(flowRef, name, ok, detail = "") {
  flowRef.steps.push({ name, ok, detail });
  return ok;
}

/* -------------------------------------------------------------------------- */
/* The harness                                                                  */
/* -------------------------------------------------------------------------- */

const PREV = { ok: false, error: null, ts: 0 };
const PASSWORD = "e2e-secret-123";
const WALLET = "E2E Purse";
const OWNER = `Arena E2E ${Date.now().toString(36)}`;
const TODAY = new Date().toISOString().slice(0, 10);

const json = (value) => ({ kind: "json", value });
const form = (fields) => ({ kind: "form", fields });

async function run() {
  /* --- F01 ------------------------------------------------------------- */
  {
    const f = flow("F01", "Health endpoint reports a reachable schema");
    const response = await fetch(`${BASE}/api/health`);
    const payload = await response.json();
    step(
      f,
      "GET /api/health is 200 with ok/configured/schema",
      response.status === 200 &&
        payload.ok === true &&
        payload.configured === true &&
        payload.schema === true,
      JSON.stringify(payload),
    );
  }

  /* --- F02 ------------------------------------------------------------- */
  {
    const f = flow("F02", "Signed-out home page renders the auth portal");
    const page = await getPage();
    step(f, "GET / is 200", page.status === 200, `status=${page.status}`);
    step(
      f,
      "auth portal markup is present",
      page.html.includes("Your owner name"),
      `bytes=${page.html.length}`,
    );
    step(f, "no wallet is rendered for a visitor", !page.html.includes(WALLET));
  }

  /* --- F03 ------------------------------------------------------------- */
  {
    const f = flow("F03", "Registration rejects a too-short password");
    const response = await callAction("registerAction", [
      json(PREV),
      form({ ownerName: OWNER, password: "1" }),
    ]);
    step(f, "action returns 200", response.status === 200, `status=${response.status}`);
    step(
      f,
      "password rule is enforced",
      response.text.includes("Password needs to be at least 4 characters."),
      response.text.slice(0, 200),
    );
  }

  /* --- F04 ------------------------------------------------------------- */
  let cookie = "";
  {
    const f = flow("F04", "Registration creates a purse and a session");
    const response = await callAction("registerAction", [
      json(PREV),
      form({
        ownerName: OWNER,
        password: PASSWORD,
        rememberAlways: "on",
        walletName: WALLET,
        currency: "USD",
        initialBalance: "2500",
      }),
    ]);
    step(f, "action returns 200", response.status === 200, `status=${response.status}`);
    step(
      f,
      "success message is returned",
      response.text.includes("Purse created!"),
      response.text.slice(0, 200),
    );
    step(f, "owner name is rendered back", response.text.includes(OWNER), OWNER);
    const jar = sessionCookie(response.cookies);
    step(f, "session cookie is issued", Boolean(jar), JSON.stringify(response.cookies));
    cookie = jar ?? "";
  }

  /* --- F05 ------------------------------------------------------------- */
  {
    const f = flow("F05", "Signed-in home page renders the wallet");
    const page = await getPage(cookie);
    step(f, "GET / is 200", page.status === 200, `status=${page.status}`);
    step(f, "owner name is rendered", page.html.includes(OWNER));
    step(f, "wallet name is rendered", page.html.includes(WALLET));
    step(
      f,
      "auth portal is replaced by the wallet",
      !page.html.includes("Your owner name"),
    );
  }

  /* --- F06 ------------------------------------------------------------- */
  {
    const f = flow("F06", "Registration refuses a duplicate owner name");
    const response = await callAction("registerAction", [
      json(PREV),
      form({
        ownerName: OWNER,
        password: PASSWORD,
        walletName: WALLET,
        currency: "USD",
        initialBalance: "2500",
      }),
    ]);
    step(f, "action returns 200", response.status === 200, `status=${response.status}`);
    step(
      f,
      "duplicate owner is reported",
      response.text.includes("already has a purse"),
      response.text.slice(0, 200),
    );
  }

  /* --- F07 ------------------------------------------------------------- */
  {
    const f = flow("F07", "Sign-in refuses empty credentials");
    const response = await callAction("loginAction", [
      json(PREV),
      form({ ownerName: "", password: "" }),
    ]);
    step(f, "action returns 200", response.status === 200, `status=${response.status}`);
    step(
      f,
      "empty credentials are reported",
      response.text.includes("Enter your owner name and password."),
      response.text.slice(0, 200),
    );
  }

  /* --- F08 ------------------------------------------------------------- */
  {
    const f = flow("F08", "Sign-in refuses a wrong password");
    const response = await callAction("loginAction", [
      json(PREV),
      form({ ownerName: OWNER, password: "definitely-not-the-password" }),
    ]);
    step(f, "action returns 200", response.status === 200, `status=${response.status}`);
    step(
      f,
      "wrong password is reported",
      response.text.includes("Incorrect owner name or password."),
      response.text.slice(0, 200),
    );
  }

  /* --- F09 ------------------------------------------------------------- */
  {
    const f = flow("F09", "Sign-out ends the session");
    const response = await callAction("logoutAction", [], cookie);
    step(f, "action returns 200", response.status === 200, `status=${response.status}`);
    const page = await getPage(cookie);
    step(
      f,
      "the old cookie no longer opens the wallet",
      !page.html.includes(OWNER),
      `ownerVisible=${page.html.includes(OWNER)}`,
    );
  }

  /* --- F10 ------------------------------------------------------------- */
  {
    const f = flow("F10", "Sign-in restores the wallet");
    const response = await callAction("loginAction", [
      json(PREV),
      form({ ownerName: OWNER, password: PASSWORD, rememberAlways: "on" }),
    ]);
    step(f, "action returns 200", response.status === 200, `status=${response.status}`);
    step(
      f,
      "welcome message is returned",
      response.text.includes("Welcome back!"),
      response.text.slice(0, 200),
    );
    const jar = sessionCookie(response.cookies);
    step(f, "a new session cookie is issued", Boolean(jar));
    cookie = jar ?? cookie;
    const page = await getPage(cookie);
    step(f, "the wallet is rendered again", page.html.includes(OWNER));
  }

  /* --- F11 ------------------------------------------------------------- */
  {
    const f = flow("F11", "An expense is subtracted from the purse");
    const response = await callAction(
      "addTransactionAction",
      [
        json(PREV),
        form({
          type: "expense",
          amount: "12.50",
          title: "E2E Latte",
          note: "Harness expense",
          category: "coffee",
          spentOn: TODAY,
        }),
      ],
      cookie,
    );
    step(f, "action returns 200", response.status === 200, `status=${response.status}`);
    step(
      f,
      "expense is accepted",
      response.text.includes("Subtracted from your purse."),
      response.text.slice(0, 200),
    );
    step(f, "expense is listed", response.text.includes("E2E Latte"));

    const invalid = await callAction(
      "addTransactionAction",
      [
        json(PREV),
        form({
          type: "expense",
          amount: "0",
          title: "E2E Nothing",
          note: "",
          category: "coffee",
          spentOn: TODAY,
        }),
      ],
      cookie,
    );
    step(
      f,
      "a zero amount is refused",
      invalid.text.includes("Enter an amount greater than 0."),
      invalid.text.slice(0, 200),
    );
  }

  /* --- F12 ------------------------------------------------------------- */
  {
    const f = flow("F12", "A top-up is added and the purse is reconfigured");
    const response = await callAction(
      "addTransactionAction",
      [
        json(PREV),
        form({
          type: "topup",
          amount: "100",
          title: "E2E Paycheck",
          note: "Harness top-up",
          category: "topup",
          spentOn: TODAY,
        }),
      ],
      cookie,
    );
    step(f, "action returns 200", response.status === 200, `status=${response.status}`);
    step(
      f,
      "top-up is accepted",
      response.text.includes("Added to your purse."),
      response.text.slice(0, 200),
    );
    step(f, "top-up is listed", response.text.includes("E2E Paycheck"));

    const wallet = await callAction(
      "updateWalletAction",
      [
        json(PREV),
        form({
          walletName: "E2E Travel Purse",
          currency: "EUR",
          initialBalance: "3000",
        }),
      ],
      cookie,
    );
    step(f, "wallet action returns 200", wallet.status === 200, `status=${wallet.status}`);
    step(
      f,
      "wallet update is confirmed",
      wallet.text.includes("Purse settings updated."),
      wallet.text.slice(0, 200),
    );
    step(f, "new wallet name is rendered", wallet.text.includes("E2E Travel Purse"));
  }

  /* --- F13 ------------------------------------------------------------- */
  {
    const f = flow("F13", "Transactions can be deleted and the purse reset");
    const ids = await findTransactionIds(OWNER);
    let target = ids[0];
    if (target === undefined) {
      const page = await getPage(cookie);
      const match = page.html.match(
        /"id":(\d+),"type":"expense","amountCents":1250,"title":"E2E Latte"/,
      );
      target = match ? Number(match[1]) : undefined;
    }
    step(
      f,
      "the harness transaction id is known",
      target !== undefined,
      `ids=${ids.join(",")}`,
    );

    if (target !== undefined) {
      const response = await callAction("deleteTransactionAction", [json(target)], cookie);
      step(f, "delete action returns 200", response.status === 200, `status=${response.status}`);
      const page = await getPage(cookie);
      step(f, "the expense is gone", !page.html.includes("E2E Latte"));
    }

    const reset = await callAction(
      "resetPurseAction",
      [json(PREV), form({ newInitialBalance: "2500" })],
      cookie,
    );
    step(f, "reset action returns 200", reset.status === 200, `status=${reset.status}`);
    step(
      f,
      "reset is confirmed",
      reset.text.includes("Purse refreshed cleanly."),
      reset.text.slice(0, 200),
    );
    const page = await getPage(cookie);
    step(f, "the purse has no transactions left", !page.html.includes("E2E Paycheck"));
  }

  /* --- F14 ------------------------------------------------------------- */
  {
    const f = flow("F14", "Demo purse and Android asset links");
    const response = await callAction("demoLoginAction", []);
    step(f, "demo action returns 200", response.status === 200, `status=${response.status}`);
    const jar = sessionCookie(response.cookies);
    step(f, "demo session cookie is issued", Boolean(jar));
    if (jar) {
      const page = await getPage(jar);
      step(f, "the demo purse is rendered", page.html.includes("Maya Lin (Demo)"));
      const out = await callAction("logoutAction", [], jar);
      step(f, "demo sign-out returns 200", out.status === 200, `status=${out.status}`);
    }

    const links = await fetch(`${BASE}/.well-known/assetlinks.json`);
    const body = (await links.text()).trim();
    step(f, "assetlinks.json is served", links.status === 200, `status=${links.status}`);
    let parsed = null;
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = null;
    }
    step(
      f,
      "assetlinks.json is valid JSON",
      Array.isArray(parsed),
      body.slice(0, 200),
    );
    step(
      f,
      "assetlinks.json is not empty",
      Array.isArray(parsed) && parsed.length > 0,
      `statements=${Array.isArray(parsed) ? parsed.length : "n/a"}`,
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Entry point                                                                  */
/* -------------------------------------------------------------------------- */

export async function main() {
  const started = Date.now();
  let report;
  try {
    ACTIONS = await discoverActions();
    await run();
    const passed = flows.every((f) => f.steps.every((s) => s.ok));
    report = {
      ok: passed,
      base: BASE,
      owner: OWNER,
      wallet: WALLET,
      actions: ACTIONS,
      flows,
      durationMs: Date.now() - started,
    };
  } catch (error) {
    report = {
      ok: false,
      base: BASE,
      owner: OWNER,
      actions: ACTIONS,
      flows,
      error: String(error?.stack ?? error),
      durationMs: Date.now() - started,
    };
  }
  return new Response(JSON.stringify(report, null, 2), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
