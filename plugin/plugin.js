const { definePlugin, owncast } = require("@owncast/plugin-sdk");

const BACKEND = "http://tv-remote:5000";
// 觀看頁能送的按鍵。掃描會重掃頻道、省電可能關機、畫面會改變比例、音量（左右是同一個訊號）與靜音會讓直播和錄影的聲音變小或消失，只給後台
const VIEWER = "power|up|down|ok|nav_up|nav_down|back|info|guide|audio|fav[1-5]";
const ADMIN = VIEWER + "|\\d|scan|eco|picture|left|right|vol_up|vol_down|mute";
const VIEWER_PATH = new RegExp(`^/api/(key/(${VIEWER})|tune/\\d{1,3})$`);
const ADMIN_PATH = new RegExp(`^/admin/api/((key|learn)/(${ADMIN})|learn)$`);   // 只有 learn 是停止學習
const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

function fail(status, message) {
  return { status, headers: JSON_HEADERS, body: JSON.stringify({ error: message }) };
}

function relay(method, path, body) {
  try {
    const res = owncast.http.fetch(BACKEND + path, { method, headers: { "Content-Type": "application/json" }, body: body || "" });
    return { status: res.status, headers: JSON_HEADERS, body: res.body };
  } catch (err) {
    owncast.log.error("tv-remote backend: " + err);
    return fail(502, "遙控服務沒有回應");
  }
}

module.exports = definePlugin({
  onHttpRequest(req) {
    const { method, path } = req;
    if (method === "GET" && path === "/api/state") return relay("GET", "/state");
    if (method === "POST") {
      // 瀏覽器跨站請求無法不經預檢就帶自訂標頭，用來擋掉其他網站代發的指令
      const headers = req.headers || {};
      if (!Object.keys(headers).some((k) => k.toLowerCase() === "x-tv-remote")) return fail(403, "請從直播頁面操作");
      if (VIEWER_PATH.test(path)) return relay("POST", path.slice(4));
      // /admin/* 由 Owncast 驗證管理員身分後才會進到這裡
      if (ADMIN_PATH.test(path)) return relay("POST", path.slice(10));
      if (path === "/admin/api/channels") return relay("POST", "/channels", req.body);
    }
    return fail(404, "not found");
  },
});
