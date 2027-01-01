// service worker 的規則。執行：node --test tests/sw.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import vm from "node:vm";

const ORIGIN = "https://tv.example.com", read = (f) => fs.readFileSync(new URL("../plugin/public/" + f, import.meta.url), "utf8");

function load(file, net, old = []) {
  const on = {}, boxes = new Map(old.map((k) => [k, new Map()]));
  const box = (m) => ({ match: async (r) => m.get(r.url)?.clone(), put: async (r, v) => { m.set(r.url, v); }, keys: async () => [...m.keys()].map((url) => ({ url })), delete: async (r) => m.delete(r.url) });
  const caches = { open: async (k) => { if (!boxes.has(k)) boxes.set(k, new Map()); return box(boxes.get(k)); }, keys: async () => [...boxes.keys()], delete: async (k) => boxes.delete(k) };
  const self = { addEventListener: (n, f) => { on[n] = f; }, skipWaiting() {}, location: { origin: ORIGIN }, clients: { claim: async () => {} }, registration: {} };
  vm.runInNewContext(read(file), { self, caches, fetch: net, URL, Response, setTimeout: (f, ms) => setTimeout(f, ms / 100), clearTimeout, Promise });
  const wait = [], ev = (x) => ({ waitUntil: (p) => wait.push(p), ...x });
  return { boxes, on, settle: () => Promise.all(wait), activate: () => { on.activate(ev({})); return Promise.all(wait); },
    get(path, { mode = "cors", destination = "", method = "GET" } = {}) {   // 沒經手就回 null
      let got = null; on.fetch?.(ev({ request: { url: new URL(path, ORIGIN).href, mode, destination, method }, preloadResponse: Promise.resolve(), respondWith: (p) => { got = p; } })); return got;
    } };
}
const DOC = { mode: "navigate", destination: "document" };

test("直播、API、登入、下載、外掛檔都不經手", () => {
  const sw = load("sw.js", () => assert.fail("不該連線"));
  for (const p of ["/hls/stream.m3u8", "/hls/0/a.ts", "/api/status", "/api/config", "/customjavascript", "/plugins/tv-remote/api/state", "/plugins/tv-remote/build.json", "/rec/api/state", "/rec/api/clip/seg/1.ts", "/outpost.goauthentik.io/start", "https://sso.example.com/_next/static/a.js"]) assert.equal(sw.get(p), null, p);
  for (const p of ["/outpost.goauthentik.io/start?rd=x", "/outpost.goauthentik.io/callback", "/rec/api/download?name=a.mp4", "/admin/"]) assert.equal(sw.get(p, DOC), null, p);
  assert.equal(sw.get("/", { mode: "navigate", destination: "iframe" }), null);
  assert.equal(sw.get("/_next/static/a.js", { method: "POST" }), null);
});

test("介面檔第一次存起來，之後不再連線；錯誤的回應不存", async () => {
  let n = 0; const sw = load("sw.js", async (r) => { n++; return new Response("x", { status: r.url.endsWith("bad.js") ? 404 : 200 }); });
  await sw.get("/_next/static/a.js"); await sw.settle(); assert.equal(await (await sw.get("/_next/static/a.js")).text(), "x"); assert.equal(n, 1);
  await sw.get("/_next/static/bad.js"); await sw.get("/_next/static/bad.js"); assert.equal(n, 3);
});

test("首頁一律走網路，不進快取", async () => {
  let n = 0; const sw = load("sw.js", async () => new Response("第" + ++n));
  assert.equal(await (await sw.get("/", DOC)).text(), "第1"); assert.equal(await (await sw.get("/?open=rec", DOC)).text(), "第2"); await sw.settle();
  assert.equal([...sw.boxes.values()].reduce((a, m) => a + m.size, 0), 0);
});

test("斷線、服務停掉、沒有回應都顯示說明頁；其他狀態照原樣", async () => {
  for (const net of [async () => { throw new TypeError("offline"); }, async () => new Response("", { status: 502 }), () => new Promise(() => {})]) {
    const r = await load("sw.js", net).get("/", DOC); assert.equal(r.status, 503); assert.match(await r.text(), /連不上電視/);
  }
  assert.equal((await load("sw.js", async () => new Response("", { status: 404 })).get("/", DOC)).status, 404);
});

test("啟用時清掉舊快取；太多時從最舊的刪", async () => {
  const sw = load("sw.js", async () => new Response("x"), ["workbox-precache-v2", "tv-ui-0"]);
  await sw.activate(); assert.deepEqual([...sw.boxes.keys()].filter((k) => k !== "tv-ui-1"), []);
  for (let i = 0; i < 205; i++) { await sw.get(`/_next/static/${i}.js`); await sw.settle(); }
  const left = [...sw.boxes.get("tv-ui-1").keys()]; assert.equal(left.length, 200); assert.ok(!left.some((u) => u.endsWith("/0.js"))); assert.ok(left.some((u) => u.endsWith("/204.js")));
});

test("停用版：清掉所有快取，而且不攔截", async () => {
  const sw = load("sw-off.js", null, ["tv-ui-1", "other"]); await sw.activate();
  assert.equal(sw.boxes.size, 0); assert.equal(sw.on.fetch, undefined);
});
