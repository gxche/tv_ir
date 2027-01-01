// 即時畫面（live.js）：不用瀏覽器，假的播放器與串流。node --test tests/live.test.mjs
import test from "node:test"; import assert from "node:assert"; import fs from "node:fs"; import vm from "node:vm";
const SRC = fs.readFileSync(new URL("../plugin/assets/live.js", import.meta.url), "utf8");

function world({ status = 200, type = "application/octet-stream", url = "/now/live.mjpg" } = {}) {
  const w = { now: 1e12, asked: [], drawn: [], dark: 0, aborted: 0, changed: [], can: true, feed: null, end: null, tick: null, store: { owncast_volume: "0.8" } };
  // 看彩條用的小畫布沒有 className；名稱是 bars 的畫面讀出來是擷取卡的彩條，station 是電視台收播的條紋（都是實際量到的顏色）
  const COLOURS = { bars: [[254, 253, 254], [247, 253, 0], [1, 252, 250], [6, 249, 0], [252, 1, 250], [246, 3, 0], [1, 0, 252], [1, 1, 1]],
    station: [[252, 252, 251], [250, 255, 11], [21, 255, 245], [17, 255, 4], [229, 0, 241], [228, 0, 2], [1, 0, 238], [0, 0, 2]] };
  const el = () => ({ dataset: {}, classList: { add() {}, remove() {} }, style: {}, append() {}, setAttribute() {}, getContext() { let seen; return { drawImage: (i) => { seen = i.text; if (this.className) w.drawn.push(i.text); }, getImageData: () => ({ data: Array.from({ length: 128 }, (_, k) => COLOURS[seen] && k % 4 < 3 ? COLOURS[seen][(k >> 2) % 8][k % 4] : 128) }) }; }, remove() { this.isConnected = false; } });
  const video = { muted: false, paused: false, currentTime: 100, after: (...e) => e.forEach((x) => { x.isConnected = true; }), play: async () => {} };
  // 主要直播：播放器的第 100 秒是 12 秒前收到的
  const seg = { start: 100, dateTimeObject: new Date(w.now - 12000) };
  const player = { player: { tech: () => ({ vhs: { playlists: { media: () => ({ segments: [seg] }) } } }) } };
  class D extends Date { static now() { return w.now; } }
  const g = { Date: D, Uint8Array, TextDecoder, Blob, URL, Promise, AbortController: class { signal = {}; abort() { w.aborted++; } },
    document: { createElement: el, documentElement: el(), addEventListener() {}, querySelector: (s) => /video-js/.test(s) ? player : video, hidden: false },
    localStorage: { getItem: (k) => w.store[k] ?? null, setItem: (k, v) => { w.store[k] = v; }, removeItem: (k) => { delete w.store[k]; } },
    addEventListener() {}, setTimeout: () => 1, clearTimeout() {}, setInterval: (f) => (w.tick = f, 1), clearInterval() { w.tick = null; }, ReadableStream,
    createImageBitmap: async (b) => ({ width: 2, height: 2, text: await b.text(), close() {} }),
    fetch: async (u) => { w.asked.push(u); return { ok: status === 200, status, headers: new Headers({ "Content-Type": type }), body: new ReadableStream({ start(c) { w.feed = (s) => c.enqueue(typeof s === "string" ? Buffer.from(s) : s); w.end = () => c.close(); } }) }; } };
  g.window = g; vm.runInNewContext(SRC, g);
  w.video = video; w.live = g.__tvLive({ t: (s) => s, url: () => url, can: () => w.can, dark: () => w.dark++, changed: (on) => w.changed.push(on) });
  w.pass = async (ms) => { for (let t = 0; t < ms; t += 250) { w.now += 250; if (!video.paused) video.currentTime += .25; if (w.onstep) w.onstep(); await settle(); if (w.tick) w.tick(); await settle(); } };
  return w;
}
const settle = () => new Promise((r) => setImmediate(() => setImmediate(() => setImmediate(r))));
const frame = (s, w, late = 0) => `--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${s.length}\r\nX-Timestamp: ${(w.now - late) / 1000}\r\n\r\n${s}\r\n`;

test("frames survive any chunking and only the newest is drawn", async () => {
  const w = world(); w.live.touch(0); await settle();
  assert.deepEqual(w.asked, ["/now/live.mjpg?raw=1"]);
  for (const c of frame("one\r\n\r\nx", w)) w.feed(c);
  await settle(); await settle();
  assert.equal(w.drawn.at(-1), "one\r\n\r\nx");
  w.feed(frame("two", w) + frame("three", w) + frame("four", w)); await settle(); await settle();
  assert.equal(w.drawn.at(-1), "four");
  assert.ok(w.live.on && w.video.muted);
});
test("returns only after the main stream has played past the last key", async () => {
  const w = world(); w.onstep = () => w.feed && w.tick && w.feed(frame("f", w));
  w.live.touch(2000); await settle(); await w.pass(14000);
  assert.ok(w.live.on, "12 秒延遲加 2 秒反應，還不能切回");
  w.live.touch(2000); await w.pass(10000); assert.ok(w.live.on, "又按了一次，重新算");
  await w.pass(6000);
  assert.ok(!w.live.on && !w.video.muted && w.aborted === 1); assert.deepEqual(w.changed, [true, false]);
});
test("no new picture for 3 seconds: back to the main stream, no retry until the next key", async () => {
  const w = world(); w.live.panel(true); await settle(); w.feed(frame("f", w)); await settle(); assert.ok(w.live.on);
  await w.pass(3500); assert.ok(!w.live.on); await w.pass(5000); assert.equal(w.asked.length, 1);
  w.live.touch(0); assert.equal(w.asked.length, 2);
});
test("errors keep the main stream; only 503 is retried while the panel is open", async () => {
  for (const [o, n] of [[{ status: 401 }, 1], [{ status: 404 }, 1], [{ type: "text/html" }, 1], [{ status: 503 }, 4], [{ url: "" }, 0]]) {
    const w = world(o); w.live.panel(true); await settle(); await w.pass(6000);
    assert.equal(w.asked.length, n, JSON.stringify(o)); assert.ok(!w.live.on && !w.video.muted); assert.deepEqual(w.changed, []);
  }
});
test("does nothing when operating is not allowed, and leaves a muted viewer muted", async () => {
  const w = world(); w.can = false; w.live.touch(0); assert.equal(w.asked.length, 0);
  w.can = true; w.video.muted = true; w.live.touch(0); await settle(); w.feed(frame("f", w)); await settle(); assert.ok(w.live.on);
  w.live.stop(); assert.ok(w.video.muted);
});
test("a connection that falls behind is reopened once, then given up", async () => {
  const w = world(); let late = 0; w.onstep = () => { if (w.feed && w.tick) try { w.feed(frame("f", w, late)); } catch (e) { /* 已關閉 */ } };
  w.live.panel(true); await settle(); await w.pass(1000); late = 2000; await w.pass(1000); late = 0; await w.pass(1000);
  assert.equal(w.asked.length, 1, "短暫落後不算");
  late = 2000; await w.pass(1750); assert.equal(w.asked.length, 2); late = 0; await w.pass(1000); assert.ok(w.live.on, "重開後正常就繼續");
  late = 2000; await w.pass(3000); assert.ok(!w.live.on); assert.equal(w.asked.length, 2);
});
test("colour bars are never drawn: hold the last picture, then return to the main stream", async () => {
  const w = world(); let now = "f"; w.onstep = () => w.feed && w.tick && w.feed(frame(now, w));
  w.live.panel(true); await settle(); await w.pass(1000); assert.ok(w.live.on);
  now = "bars"; await w.pass(1000); now = "f"; await w.pass(1000); assert.ok(w.live.on && !w.dark, "閃一下不算關機");
  now = "bars"; await w.pass(2000); assert.ok(w.live.on && w.dark > 0, "先停在上一格，同時通知不要再按電源");
  await w.pass(2000); assert.ok(!w.live.on && !w.video.muted);
  w.live.touch(0); await settle(); await w.pass(4000); assert.ok(!w.live.on); assert.deepEqual(w.changed, [true, false], "關機後再按鍵也不會打開");
  assert.ok(!w.drawn.includes("bars"));
});
test("a station's off-air bars are a programme and stay on screen", async () => {
  const w = world(); w.onstep = () => w.feed && w.tick && w.feed(frame("station", w));
  w.live.panel(true); await settle(); await w.pass(6000);
  assert.ok(w.live.on && !w.dark); assert.ok(w.drawn.includes("station"));
});
