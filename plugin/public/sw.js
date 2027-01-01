// 觀看頁的 service worker。由反向代理放在 /sw.js（取代 Owncast 內建的那支），範圍才會是整個網站。
// 只做兩件事：快取檔名帶雜湊的介面檔、連不上時顯示說明頁。
// 首頁、外掛腳本、API、直播分段、登入、下載一律不快取，也不經手，所以不會卡住新版。停用見 sw-off.js
"use strict";
const CACHE = "tv-ui-1", MAX = 200;   // MAX：Owncast 升級後檔名會換，超過就從最舊的刪起
const WAIT = 8000;                    // 等首頁回應的上限；沒連 VPN 時系統可能要一兩分鐘才放棄

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);   // 含 Owncast 內建那支留下的整站快取
  if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  if (r.mode === "navigate") {
    if (r.destination === "document" && /^\/(index\.html)?$/.test(u.pathname)) e.respondWith(page(e));
  } else if (u.pathname.startsWith("/_next/static/")) e.respondWith(asset(e));
});

async function page(e) {
  let timer;
  const late = new Promise((done) => { timer = setTimeout(done, WAIT); });
  const net = Promise.resolve(e.preloadResponse).then((r) => r || fetch(e.request));
  net.catch(() => {});   // 逾時之後才失敗的，不用再報錯
  try {
    const r = await Promise.race([net, late]);
    if (r && (r.status < 502 || r.status > 504)) return r;
  } catch (err) { /* 沒有網路 */ } finally { clearTimeout(timer); }
  return new Response(OFFLINE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

async function asset(e) {
  const box = await caches.open(CACHE).catch(() => null), hit = box && await box.match(e.request);
  if (hit) return hit;
  const r = await fetch(e.request);
  if (box && r.status === 200) {
    const copy = r.clone();
    e.waitUntil((async () => {
      await box.put(e.request, copy);
      const all = await box.keys();
      for (const k of all.slice(0, Math.max(0, all.length - MAX))) await box.delete(k);
    })().catch(() => {}));   // 空間不足就不快取，照常顯示
  }
  return r;
}

const OFFLINE = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#000000">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>數位電視</title><style>
html { background: #000; color: #fff; color-scheme: dark; font: 16px/1.5 "Noto Sans TC", "PingFang TC", "Microsoft JhengHei UI", "Microsoft JhengHei", system-ui, sans-serif; }
body { margin: 0; min-height: 100dvh; box-sizing: border-box; display: grid; place-content: center; justify-items: center; gap: 10px; text-align: center;
  padding: max(24px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left)); }
svg { width: 64px; fill: none; stroke: #c4c4c4; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
h1 { margin: 0; font-size: 30px; line-height: 1.25; } p { margin: 0; max-width: 26em; color: #c4c4c4; }
button { margin-top: 18px; width: min(320px, 78vw); height: 60px; border: 0; border-radius: 99px; background: #fff; color: #000; font: inherit; font-size: 20px; font-weight: 700; cursor: pointer; }
button:focus-visible { outline: 3px solid #fff; outline-offset: 3px; } button:disabled { opacity: .5; }
</style></head><body>
<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5h18v11H3zM8.5 3.5 12 7l3.5-3.5M9 15.5l6-5"/></svg>
<h1></h1><p id="why"></p><button type="button"></button><p id="auto" role="status"></p>
<script>
var zh = /^zh/i.test(new URLSearchParams(location.search).get("lang") || navigator.language || "");
function t(a, b) { return zh ? a : b; }
var b = document.querySelector("button"), auto = document.getElementById("auto"), busy = false;
document.documentElement.lang = zh ? "zh-Hant" : "en";
function show() {
  document.querySelector("h1").textContent = navigator.onLine ? t("連不上電視", "Can't reach the TV") : t("沒有網路", "No internet connection");
  document.getElementById("why").textContent = t("請確認已連上家裡的 Wi-Fi 或 VPN。如果已經連上，可能是電視服務正在重新啟動。", "Check that you are on the home Wi-Fi or VPN. If you are, the TV service may be restarting.");
  b.textContent = t("重試", "Try again");
  auto.textContent = t("恢復連線後會自動打開", "It opens by itself once the connection is back");
}
function retry() {
  if (busy) return;
  busy = b.disabled = true; auto.textContent = t("連線中…", "Connecting…");
  var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 6000);
  fetch("/api/status", { cache: "no-store", signal: stop.signal }).then(function (r) { if (!r.ok) throw 0; location.reload(); })
    .catch(function () { clearTimeout(timer); busy = b.disabled = false; show(); });
}
b.onclick = retry; addEventListener("online", retry); addEventListener("offline", show);
document.addEventListener("visibilitychange", function () { if (!document.hidden) retry(); });
setInterval(function () { if (!document.hidden) retry(); }, 10000);
show();
</script></body></html>`;
