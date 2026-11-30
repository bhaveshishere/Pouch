/**
 * Ask PWABuilder to package the deployed site as an Android APK.
 *
 * The app's own "Package for Stores" panel documents this flow: point
 * pwabuilder.com at the deployed URL, download the `.apk`, and copy the
 * SHA-256 fingerprint of the signing certificate into
 * `ANDROID_SHA256_FINGERPRINT` so the site can publish a Digital Asset Links
 * statement for the package.
 *
 * This script automates exactly that: it asks the PWABuilder API to package
 * the site, waits for the job, and prints the signed-package information
 * (package name plus certificate fingerprint) as JSON.
 *
 * Usage: node scripts/e2e/pwa-package.mjs [siteUrl]
 */

const BASE = (
  process.argv[2] ??
  process.env.POUCH_BASE_URL ??
  "https://pouch-yourpersonaltracker.vercel.app"
).replace(/\/+$/, "");

const API = "https://www.pwa-builder.com/api/v1";

const report = {
  base: BASE,
  attempts: [],
  package: null,
  fingerprint: null,
  packageName: null,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function attempt(label, url, init) {
  try {
    const response = await fetch(url, init);
    const text = await response.text();
    report.attempts.push({ label, status: response.status, body: text.slice(0, 4000) });
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  } catch (error) {
    report.attempts.push({ label, error: String(error) });
    return null;
  }
}

/** Pull the package name and certificate fingerprint out of whatever shape PWABuilder answers with. */
function extract(info) {
  if (!info || typeof info !== "object") return null;

  const fingerprint =
    info.certificateFingerprint ??
    info.signedPackageInfo?.certificateFingerprint ??
    info.signedPackageInfo?.certificate?.fingerprint ??
    info.certFingerprint ??
    null;

  const packageName =
    info.packageName ??
    info.signedPackageInfo?.packageName ??
    info.applicationId ??
    info.signedPackageInfo?.applicationId ??
    null;

  if (!fingerprint && !packageName) return null;
  return { fingerprint, packageName };
}

async function main() {
  // 1. Ask PWABuilder to package the site.
  const created = await attempt("post-package", `${API}/package`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ url: BASE }),
  });

  const listed = await attempt(
    "get-package",
    `${API}/package?url=${encodeURIComponent(BASE)}`,
  );

  // 2. Collect the job identifiers it handed back.
  const ids = new Set();
  for (const candidate of [created, listed]) {
    if (!candidate || typeof candidate !== "object") continue;
    if (Array.isArray(candidate)) {
      for (const item of candidate) {
        for (const key of ["id", "packageId", "jobId"]) {
          if (typeof item?.[key] === "string") ids.add(item[key]);
        }
      }
      continue;
    }
    for (const key of ["id", "packageId", "jobId"]) {
      if (typeof candidate[key] === "string") ids.add(candidate[key]);
    }
  }

  // 3. Poll the job until the signed package is ready.
  for (const id of ids) {
    for (let round = 0; round < 40; round += 1) {
      const info = await attempt(`status-${id}-${round}`, `${API}/package/${id}`);
      const found = extract(info);
      if (found?.fingerprint) {
        report.package = info;
        report.fingerprint = found.fingerprint;
        report.packageName = found.packageName;
        return report;
      }
      await sleep(6000);
    }
  }

  // 4. No job identifier: hope the first answers already carry the details.
  for (const candidate of [created, listed]) {
    const found = extract(candidate);
    if (found?.fingerprint) {
      report.package = candidate;
      report.fingerprint = found.fingerprint;
      report.packageName = found.packageName;
      return report;
    }
  }

  return report;
}

const result = await main();
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
if (result.fingerprint) {
  process.stderr.write(`package ${result.packageName} fingerprint ${result.fingerprint}\n`);
}
