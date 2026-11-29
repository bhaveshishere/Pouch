export const dynamic = "force-dynamic";

/**
 * Digital Asset Links for the Android APK built with PWABuilder.
 *
 * Setting `ANDROID_PACKAGE_NAME` and `ANDROID_SHA256_FINGERPRINT` in the
 * hosting provider's environment variables lets the installed app open
 * full-screen (no browser URL bar) and, on Android 9+, verify that the APK
 * really belongs to this site.
 */

const PACKAGE_ENV_KEY = "ANDROID_PACKAGE_NAME";
const FINGERPRINT_ENV_KEY = "ANDROID_SHA256_FINGERPRINT";

/** Normalise `aa:bb:cc` / `aabbcc` into the colon-separated form Android wants. */
function normaliseFingerprint(raw: string): string {
  const cleaned = raw.replace(/[^0-9a-fA-F]/g, "");
  if (cleaned.length !== 64) return "";
  return (cleaned.match(/.{2}/g) ?? []).join(":").toUpperCase();
}

export async function GET() {
  const packageName = (process.env[PACKAGE_ENV_KEY] ?? "").trim();
  const rawFingerprints = (process.env[FINGERPRINT_ENV_KEY] ?? "")
    .split(",")
    .map((value) => normaliseFingerprint(value))
    .filter((value) => value.length > 0);

  // Without the env vars there is nothing to assert — an empty list is a
  // valid Digital Asset Links response.
  if (!packageName || rawFingerprints.length === 0) {
    return Response.json([], {
      headers: {
        "content-type": "application/json",
        "cache-control": "public, max-age=3600",
      },
    });
  }

  const statement = {
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: packageName,
      sha256_cert_fingerprints: rawFingerprints,
    },
  };

  return Response.json([statement], {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=3600",
    },
  });
}
