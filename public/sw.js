const CACHE_NAME = "pouch-apk-v2";
const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Pouch — Offline</title>
  <style>
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#F3F5F7; color:#111418; font-family:system-ui,-apple-system,sans-serif; padding:24px; text-align:center; }
    .card { max-width:360px; background:#121519; color:#fff; padding:28px; border-radius:24px; }
    .dot { width:12px; height:12px; border-radius:99px; background:#C8F560; margin:0 auto 14px; }
    h1 { font-size:18px; margin:0 0 8px; }
    p { font-size:13px; color:#94A0AD; margin:0 0 18px; line-height:1.5; }
    button { background:#C8F560; color:#121519; border:0; padding:10px 20px; border-radius:12px; font-weight:700; cursor:pointer; }
  </style>
</head>
<body>
  <div class="card">
    <div class="dot"></div>
    <h1>You're briefly offline</h1>
    <p>Reconnect to sync your live Pouch purse balance and expenses.</p>
    <button onclick="location.reload()">Retry</button>
  </div>
</body>
</html>`;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      if (event.request.mode === "navigate") {
        return new Response(OFFLINE_HTML, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
      return new Response("", { status: 503 });
    }),
  );
});
