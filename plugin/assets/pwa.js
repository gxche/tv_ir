/* 裝成 App（PWA）：manifest 與圖示、安裝提示、連線中斷提示、改版後自動更新。要排在 client.js 後面 */
(function () {
  "use strict";
  var html = document.documentElement, root = document.getElementById("tv-remote");
  if (window.__tvPwa || !root) return;
  window.__tvPwa = true;

  var BASE = "/plugins/tv-remote/", V = "?v=1";   // 外掛的靜態檔瀏覽器會快取一個月，換圖示或 manifest 時改這個數字
  var EN = html.classList.contains("kt-en"), t = function (zh, en) { return EN ? en : zh; };
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var APP = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  var make = function (tag, cls, s) { var e = document.createElement(tag); if (cls) e.className = cls; if (s) e.textContent = s; if (tag === "button") e.type = "button"; return e; };

  /* ---------- <head>：Owncast 換頁面狀態時會重寫自己的標籤，所以一有變動就再套一次 ---------- */
  var HEAD = [
    ["link", "rel", "manifest", "href", BASE + "manifest.json" + V],
    ["link", "rel", "apple-touch-icon", "href", BASE + "apple-touch-icon.png" + V],
    ["meta", "name", "theme-color", "content", "#000000"],
    ["meta", "name", "apple-mobile-web-app-capable", "content", "yes"],
    ["meta", "name", "apple-mobile-web-app-title", "content", "數位電視"]
  ];
  // 只有獨立視窗才延伸到瀏海與底部橫條，一般瀏覽器的版面維持原樣
  if (APP) HEAD.push(["meta", "name", "viewport", "content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"]);
  html.classList.toggle("kp-app", APP);
  function head() {
    HEAD.forEach(function (h) {
      var all = document.head.querySelectorAll(h[0] + "[" + h[1] + '="' + h[2] + '"]');
      if (!all.length) { var e = make(h[0]); e.setAttribute(h[1], h[2]); e.setAttribute(h[3], h[4]); document.head.appendChild(e); }
      all.forEach(function (e) { if (e.getAttribute(h[3]) !== h[4]) e.setAttribute(h[3], h[4]); });
    });
  }
  head();
  new MutationObserver(head).observe(document.head, { childList: true });
  if (IOS && !APP) splash();
  function splash() {   // iOS 的啟動畫面只認和螢幕一樣大的圖，用這台裝置的尺寸現場畫，不必替每個機型備圖
    var img = new Image();
    img.onload = function () {
      var a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), r = devicePixelRatio || 1;
      [[a, b, "portrait"], [b, a, "landscape"]].forEach(function (s) {
        var c = make("canvas"), g = c.getContext("2d"), n = 128 * r, l = make("link");
        c.width = s[0] * r; c.height = s[1] * r;
        g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, (c.width - n) / 2, (c.height - n) / 2, n, n);
        l.rel = "apple-touch-startup-image"; l.media = "screen and (orientation: " + s[2] + ")"; l.href = c.toDataURL("image/png");
        document.head.appendChild(l);
      });
    };
    img.src = BASE + "icon-512.png" + V;
  }

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(function () {});   // Owncast 也會註冊同一個網址；自己再註冊一次，升級後它改名也不受影響

  /* ---------- 安裝提示：直式放在電視上方的黑底，橫式放在會自動收起的標題列，不蓋住畫面與按鍵 ---------- */
  var KEY = "tv-remote:install", card = null, ask = null;
  function forget() { try { localStorage.setItem(KEY, "off"); } catch (e) { /* 私密瀏覽 */ } hide(); }
  function hide() { if (card) { card.remove(); card = null; } }
  function offer() {
    var off = false;
    try { off = localStorage.getItem(KEY) === "off"; } catch (e) { /* 私密瀏覽 */ }
    if (APP || off || card) return;
    card = make("div", "kp-card");
    var icon = make("img"), x = make("button", "kp-x"), p = make("p", "", ask ? t("把電視裝成 App", "Install the TV as an app") : "");
    icon.src = BASE + "icon-192.png" + V; icon.alt = "";
    if (!ask) {
      p.append(make("span", "", t("加到主畫面：按「分享」", "Home Screen app: tap Share")), " ", make("span", "", t("再選「加入主畫面」", "then Add to Home Screen")));
      p.firstChild.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 6.5 12 3l4 3.5M7 10H5v11h14V10h-2"/></svg>');
    }
    card.append(icon, p);
    if (ask) {
      var go = make("button", "kp-go", t("安裝", "Install"));
      go.onclick = function () { var e = ask; ask = null; hide(); e.prompt(); };
      card.append(go);
    }
    x.setAttribute("aria-label", t("不再顯示", "Don't show again"));
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.onclick = forget;
    card.append(x);
    root.querySelector(".kt-site").after(card);
  }
  addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); ask = e; hide(); offer(); });
  addEventListener("appinstalled", forget);
  if (IOS && /Safari\//.test(navigator.userAgent)) offer();   // 沒有 Safari/ 的是其他 App 的內建瀏覽器，不能加到主畫面

  /* ---------- 連線中斷：client.js 每次問到狀態會發 tv-remote:ok，太久沒有就提示 ---------- */
  var okAt = Date.now(), bar = make("div", "kp-net"), again = make("button", "", t("重試", "Try again"));
  bar.hidden = true; bar.setAttribute("role", "alert");
  bar.append(make("p"), again);
  root.append(bar);
  again.onclick = function () { location.reload(); };   // 還是連不上時，service worker 會顯示說明頁並自動重試
  function net() {
    var lost = navigator.onLine === false || Date.now() - okAt > 20000;
    if (lost === !bar.hidden) return;
    bar.hidden = !lost;
    bar.firstChild.textContent = lost ? t("連線中斷，請確認 Wi-Fi 或 VPN", "Connection lost. Check your Wi-Fi or VPN") : "";
  }
  document.addEventListener("tv-remote:ok", function () { okAt = Date.now(); net(); });
  addEventListener("offline", net); addEventListener("online", net);
  setInterval(function () { if (!document.hidden) net(); }, 2000);

  /* ---------- 改版後自動更新：App 可能開著好幾天沒重新載入，回到畫面時發現外掛換了，而且沒在看也沒在操作，就重新載入 ---------- */
  var build = "", askedAt = 0;
  function fresh() {
    if (document.hidden || Date.now() - askedAt < 60000) return;
    askedAt = Date.now();
    fetch(BASE + "build.json", { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (d) {
      if (!build) build = d.build;
      else if (d.build && d.build !== build && idle()) location.reload();
    }).catch(function () {});
  }
  function idle() {
    var v = document.querySelector("#player video");
    return (!v || v.paused) && !root.querySelector("dialog[open]") && !/\bkt-(open|mchat|chat-on)\b/.test(html.className);
  }
  fresh();
  setInterval(fresh, 30 * 60000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { okAt = Date.now(); fresh(); } });

  /* ---------- iOS 的 App 裡直接打開下載連結，會整個變成沒有返回鍵的檔案頁；改開在另一層，關掉就回到電視 ---------- */
  if (IOS && APP) document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('#tv-remote a[href*="/download?name="]');
    if (a) { a.target = "_blank"; e.stopImmediatePropagation(); }
  }, true);
})();
