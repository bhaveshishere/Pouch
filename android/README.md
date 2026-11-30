# Android packaging

The site ships a Digital Asset Links file at `/.well-known/assetlinks.json`.
Android uses it to decide whether the installed app really belongs to this
site (Android 9+), which is what lets the PWA open full-screen instead of in a
browser bar.

The route answers with an empty list unless two environment variables are set:

| Variable                     | Meaning                                             |
| ---------------------------- | --------------------------------------------------- |
| `ANDROID_PACKAGE_NAME`       | The application id of the Android package.          |
| `ANDROID_SHA256_FINGERPRINT` | SHA-256 of the signing certificate, `:`-separated. |

For the production deployment they are set to:

```
ANDROID_PACKAGE_NAME=com.pouch.tracker
ANDROID_SHA256_FINGERPRINT=8B:CA:7D:20:E7:85:B8:E8:D7:27:E5:FB:76:EF:74:5B:AA:24:AC:E9:5A:BB:2F:30:39:33:C2:EF:98:04:29:F7
```

## The signing key

`pouch-android.p12` is the self-signed release key that package is signed
with, so the fingerprint above and the APK match. It carries the Android
signing extended key usage (`1.3.6.1.4.1.11129.2.1.17`) that Android expects,
and its password is `pouch-android`.

```bash
# the public certificate and its fingerprint
openssl x509 -in pouch-android.cert.pem -noout -subject -dates -fingerprint -sha256

# sign an APK with it
zipalign -p 4 app-unsigned.apk app-aligned.apk
apksigner sign --ks pouch-android.p12 --ks-pass pass:pouch-android \
               --out app-signed.apk app-aligned.apk
```

`pouch-android.key.pem` is the same key in PEM form. `.gitignore` excludes
`*.pem`, so it is not in the repository — extract it from the `.p12` when you
need it:

```bash
openssl pkcs12 -in pouch-android.p12 -nocerts -nodes -passin pass:pouch-android \
  -out pouch-android.key.pem
```

> This is a personal, single-user app, so the release key is kept in the
> repository rather than in a secret store: the published fingerprint is only
> useful together with the key that produced it. Rotate it if the app ever
> gains users who should not be able to sign for it — regenerate the key,
> re-sign the APK, and update `ANDROID_SHA256_FINGERPRINT` (the route accepts
> a comma-separated list, so the old fingerprint can stay for a while).

## Packaging with PWABuilder instead

`scripts/e2e/pwa-package.mjs` asks the PWABuilder API to package the
deployed URL as an Android APK and prints the signed-package information,
including the certificate fingerprint PWABuilder used. Add that fingerprint to
`ANDROID_SHA256_FINGERPRINT` as an extra comma-separated entry if you ship a
PWABuilder-signed build as well.
