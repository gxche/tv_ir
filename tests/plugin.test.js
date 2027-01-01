// 外掛放行哪些路徑，不需要 Owncast：node --test tests/plugin.test.js
const test = require("node:test"), assert = require("node:assert"), Module = require("node:module"), path = require("node:path");

let sent = [];
const load = Module._load;
Module._load = (name, ...rest) => name === "@owncast/plugin-sdk"
  ? { definePlugin: (p) => p, owncast: { log: { error() {} }, http: { fetch: (url, o) => { sent.push([url.replace("http://tv-remote:5000", ""), o.headers]); return { status: 200, body: "{}" }; } } } }
  : load(name, ...rest);
const plugin = require(path.join(__dirname, "../plugin/plugin.js"));
const call = (p, headers = { "X-TV-Remote": "1" }, method = "POST") => { sent = []; const r = plugin.onHttpRequest({ method, path: p, headers }); return [r.status, ...sent.map((s) => s[0])]; };

const SAFE = ["back", "info", "guide", "audio"], ADMIN_ONLY = ["left", "right", "scan", "eco", "picture", "vol_up", "vol_down", "mute"];

test("viewers get the safe keys only", () => {
  for (const k of SAFE) assert.deepEqual(call("/api/key/" + k), [200, "/key/" + k]);
  for (const k of [...ADMIN_ONLY, "fav1", "fav5", "5", "up/../scan"]) assert.deepEqual(call("/api/key/" + k), [404], k);
  assert.deepEqual(call("/api/tune/12"), [200, "/tune/12"]);
  assert.deepEqual(call("/api/learn/back"), [404]);
});
test("the settings page can learn and test every key, and stop", () => {
  for (const k of [...SAFE, ...ADMIN_ONLY, "5"]) for (const a of ["key", "learn"]) assert.deepEqual(call(`/admin/api/${a}/${k}`), [200, `/${a}/${k}`]);
  for (const a of ["key", "learn"]) assert.deepEqual(call(`/admin/api/${a}/fav1`), [404]);   // 已移除
  assert.deepEqual(call("/admin/api/learn"), [200, "/learn"]);
  assert.deepEqual(call("/admin/api/key"), [404]);
});
test("the recorder's report cannot be sent from outside", () => {
  const h = { "X-TV-Remote": "1", "X-Recorder": "1" };
  for (const p of ["/api/observed/5", "/admin/api/observed/5", "/observed/5", "/api/tune/5/../../observed/5"]) assert.deepEqual(call(p, h), [404], p);
  call("/api/tune/5", h);
  assert.ok(!Object.keys(sent[0][1]).some((k) => /recorder/i.test(k)));   // 標頭不轉送，鎖定才有用
});
test("requests from other sites are refused", () => assert.deepEqual(call("/api/key/back", {}), [403]));
