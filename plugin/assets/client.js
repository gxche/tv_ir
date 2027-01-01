(function () {
  "use strict";
  if (window.__tvRemoteLoaded) return;
  window.__tvRemoteLoaded = true;

  /* ---------- 語言：跟 Owncast 一樣看瀏覽器的首選語言，網址加 ?lang=en 可指定；中文以外都用英文 ---------- */
  var EN = !/^zh/i.test(new URLSearchParams(location.search).get("lang") || (navigator.languages || [])[0] || navigator.language || "");
  var ENGLISH = {   // 以中文原文為鍵，服務端回傳的錯誤也從這裡查
    "數位電視": "Digital TV", "目前頻道": "Current channel", "休息中": "Off air", "開機": "Turn on", "遙控器": "Remote control",
    "頻道": "Channels", "按鍵": "Keypad", "聊天": "Chat", "關機": "Turn off", "確定關機": "Confirm", "關閉": "Close",
    "全部頻道": "All channels", "遙控器按鍵": "Remote control keys", "上鍵": "Up", "下鍵": "Down",
    "OK，開啟電視上的頻道列表或確定": "OK, opens the channel list on the TV or confirms", "清除": "Clear", "選台": "Go",
    "返回": "Back", "資訊": "Info", "節目表": "Guide", "聲音": "Audio", "更多按鍵": "More keys",
    "聊天，{0} 則新訊息": "Chat, new messages: {0}",
    "開機中，約半分鐘後開播": "Starting up, live in about 30 seconds",
    "目前沒有訊號，機上盒可能關著": "No signal. The set-top box may be off", "目前沒有訊號": "No signal",
    "轉台中，畫面約十幾秒後跟上": "Changing channel, the picture follows in 10 to 15 seconds",
    "已送出，畫面約十幾秒後跟上": "Sent, the picture follows in 10 to 15 seconds",
    "轉台中": "Changing channel", "已送出": "Sent", "即時畫面，沒有聲音": "Live view, no sound", "切回直播": "Back to stream",
    "{0} 人在看": "{0} watching", "第 {0} 台": "Channel {0}", "目前頻道不明": "Channel unknown",
    "下一台": "Next channel", "上一台": "Previous channel", "下一台：{0}": "Next channel: {0}", "上一台：{0}": "Previous channel: {0}",
    "輸入台號": "Enter a channel number", "指令沒有送出，請再試一次": "The command was not sent. Please try again",
    "所有人的直播都會中斷，再按一次關機": "This stops the stream for everyone. Press again to turn off",
    "正在關機": "Turning off", "約十幾秒後完成": "This takes 10 to 15 seconds", "沒有關掉，請再試一次": "It did not turn off. Please try again",
    "聊天室目前隱藏，按 C 鍵打開": "Chat is hidden. Press C to show it",
    "登入": "Sign in", "登出": "Sign out", "帳號": "Account", "錄影與預約": "Recordings and schedule",
    "登入後可以轉台、錄影和聊天": "Sign in to change channel, record and chat", "登入後可以開機": "Sign in to turn on the TV",
    "登入後才能轉台": "Sign in to change channel", "登入已過期，請重新登入": "Your sign-in has expired. Please sign in again",
    "放開轉到 {0}": "Release for {0}", "再滑一點，{0}": "Keep swiping for {0}", "現在不能轉台": "Can't change channel right now",
    "遙控器暫時沒有回應": "The remote control is not responding",
    "遙控服務沒有回應": "The remote control service is not responding",
    "遙控器忙碌中，請稍候": "The remote control is busy, please wait",
    "電源指令剛送出，請稍等": "The power command was just sent, please wait",
    "紅外線發射器沒有回應，請檢查 USB 線": "The infrared transmitter is not responding. Check its USB cable",
    "紅外線發射失敗": "The infrared signal could not be sent",
    "這個按鍵還沒學習，請到後台設定": "This key has not been learned yet. Set it up on the admin page",
    "頻道號碼不正確": "Invalid channel number",
    "錄影": "Record", "錄影中": "Recording", "錄影中，到 {0}": "Recording until {0}", "{0} 將自動轉台錄影": "Channel changes at {0} for a recording",
    "錄影中，不能轉台或關機": "Recording. You can't change channel or turn off"
  };
  function t(s, v) { return ((EN && ENGLISH[s]) || s).replace("{0}", v); }

  var API = "/plugins/tv-remote/api", DEFAULT_NAMES = ["New Owncast Server", "數位電視"];
  var WAIT = 15000;        // 編碼加 HLS 緩衝，換台後畫面約十幾秒才跟上
  var SWIPE = 90;          // 直滑超過這個距離（px）放開才換台
  var html = document.documentElement;
  var state = null, online = null, viewers = 0, busy = false, failed = false, site = t("數位電視");
  var typed = "", typedTimer, confirming = false, confirmTimer, msgTimer, idleTimer;
  var waitUntil = 0, waitTimer, unread = 0, bootUntil = 0, sheet = "", chat = false, opener = null;
  var askSso = true;   // 還沒問過 SSO 是否已登入
  var KEEP = 4 * 3600 * 1000, keptAt = 0;   // 多久回報一次使用中、上次回報的時間
  var user, recorder = null;   // user：登入的帳號；"" 是訪客，undefined 是還不知道

  var icon = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  var UP = icon("M5 15l7-7 7 7"), DOWN = icon("M5 9l7 7 7-7");

  var root = document.createElement("div");
  root.id = "tv-remote";
  // Owncast 的 <base target="_blank"> 讓連結預設開新分頁；登入、登出要留在原分頁，看錄影（rec.js）照舊開新分頁
  root.innerHTML =
    '<div class="kt-top"><h1 class="kt-site"></h1><span class="kt-viewers"></span>' +
      '<button type="button" class="kt-me" data-open="me" aria-expanded="false" hidden>' + icon("M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20a7.5 7.5 0 0 1 15 0") + '<span></span></button></div>' +
    '<section class="kt-now" aria-label="' + t("目前頻道") + '">' +
      '<button type="button" class="kt-step" data-step="down">' + UP + '<span></span></button>' +
      '<div class="kt-ch" aria-live="polite"><b class="kt-num"></b><strong class="kt-name"></strong></div>' +
      '<button type="button" class="kt-step" data-step="up">' + DOWN + '<span></span></button>' +
      '<div class="kt-guest"><p>' + t("登入後可以轉台、錄影和聊天") + '</p><a target="_self" class="kt-login">' + t("登入") + '</a></div>' +
      '<p class="kt-msg" role="status"></p>' +
    '</section>' +
    '<section class="kt-off"><h2></h2><p role="status"></p><button type="button" class="kt-boot">' + t("開機") + '</button>' +
      '<button type="button" class="kt-plan" data-open="rec" aria-expanded="false" hidden>' + t("錄影與預約") + '</button>' +
      '<a target="_self" class="kt-login kt-boot">' + t("登入") + '</a></section>' +
    '<nav class="kt-rail" aria-label="' + t("遙控器") + '">' +
      '<button type="button" data-open="list" aria-expanded="false">' + icon("M4 6h16M4 12h16M4 18h16") + '<span>' + t("頻道") + '</span></button>' +
      '<button type="button" data-open="pad" aria-expanded="false">' + icon("M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01") + '<span>' + t("按鍵") + '</span></button>' +
      '<button type="button" class="kt-chat" aria-pressed="false">' + icon("M4 5h16v11H11l-5 4v-4H4z") + '<span>' + t("聊天") + '</span><b class="kt-badge" hidden></b></button>' +
      '<button type="button" class="kt-rec" data-open="rec" aria-expanded="false" hidden>' + icon("M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z") + '<span>' + t("錄影") + '</span></button>' +
      '<button type="button" class="kt-power">' + icon("M12 3v9M6.3 7a8 8 0 1 0 11.4 0") + '<span>' + t("關機") + '</span></button>' +
    '</nav>' +
    '<div class="kt-hint" aria-hidden="true"></div>' +
    '<div class="kt-shade" hidden></div>' +
    '<section class="kt-sheet" role="dialog" tabindex="-1" hidden>' +
      '<header><h2></h2><button type="button" class="kt-close" aria-label="' + t("關閉") + '">' + icon("M6 6l12 12M18 6L6 18") + '</button></header>' +
      '<div class="kt-list" role="group" aria-label="' + t("全部頻道") + '"></div>' +
      '<div class="kt-pad"><output class="kt-typed"></output>' +
        '<div class="kt-keys" role="group" aria-label="' + t("遙控器按鍵") + '"></div>' +
        '<div class="kt-more" role="group" aria-label="' + t("更多按鍵") + '"></div></div>' +
      '<div class="kt-recbox"></div>' +
      '<div class="kt-acct"><a target="_self" class="kt-logout">' + t("登出") + '</a></div>' +
    '</section>';
  var $ = function (s) { return root.querySelector(s); };
  var list = $(".kt-list"), msg = $(".kt-msg"), power = $(".kt-power"), boot = $("button.kt-boot"), me = $(".kt-me"),
      panel = $(".kt-sheet"), shade = $(".kt-shade"), hint = $(".kt-hint"), chatBtn = $(".kt-chat"), rec = $(".kt-rec");

  [["nav_up", UP, "上鍵"], "1", "2", "3", ["ok", "OK", "OK，開啟電視上的頻道列表或確定"], "4", "5", "6",
   ["nav_down", DOWN, "下鍵"], "7", "8", "9", "清除", "0", "選台"].forEach(function (k) {
    var b = document.createElement("button");
    b.type = "button";
    if (typeof k === "string") { b.textContent = t(k); b.dataset.pad = k; }
    else { b.innerHTML = k[1]; b.dataset.key = k[0]; b.setAttribute("aria-label", t(k[2])); }
    $(".kt-keys").appendChild(b);
  });

  // 學過才顯示（見 render）。掃描、省電、畫面、左右與音量（同一個訊號）、靜音刻意不放，外掛也不接受，原因見 plugin.js
  [["back", "返回"], ["info", "資訊"], ["guide", "節目表"], ["audio", "聲音"]].forEach(function (k) {
    var b = document.createElement("button");
    b.type = "button"; b.dataset.key = k[0]; b.hidden = true; b.textContent = t(k[1]);
    $(".kt-more").appendChild(b);
  });

  /* ---------- 狀態 ---------- */
  function link(k) { var u = (state && state.links || {})[k] || ""; return /^(https?:|\/)/.test(u) ? u : ""; }
  function allowed() { return !!state && (!link("login") || !!user); }   // 真正的把關在反向代理，這裡只決定顯示什麼
  function has(k) { return !!state && state.learned.indexOf(k) >= 0; }
  function locked() { return !!state && !!state.recording; }   // 錄影中，服務端也會拒絕
  function canTune() { return allowed() && !locked() && "0123456789".split("").every(has); }
  function find(n) { return state && state.channels.filter(function (c) { return c.number === n; })[0]; }
  function neighbour(dir) {   // up＝台號往上加；不知道目前頻道時回傳 null
    var list = state ? state.channels : [], i = list.indexOf(find(state && state.current));
    return i < 0 || list.length < 2 ? null : list[(i + (dir === "up" ? 1 : -1) + list.length) % list.length];
  }
  function canStep(dir) { return allowed() && !busy && airing() && !locked() && (has(dir) || (canTune() && !!neighbour(dir))); }

  function text(el, s) { if (el.textContent !== s) el.textContent = s; }   // 沒變就不動，避免螢幕閱讀器重念

  function say(s, bad, ms) {
    clearTimeout(msgTimer);
    text(msg, s); msg.classList.toggle("bad", !!bad);
    text($(".kt-off p"), s || offText());
    if (s) msgTimer = setTimeout(function () { say(""); }, ms || 8000);
  }
  function offText() {
    if (stopping) return t("約十幾秒後完成");
    if (state && !allowed()) return t("登入後可以開機");
    if (online) return t("目前沒有訊號");   // 看到彩條，伺服器還沒確認離線
    return Date.now() < bootUntil ? t("開機中，約半分鐘後開播") : t(has("power") ? "目前沒有訊號，機上盒可能關著" : "目前沒有訊號");
  }
  function waiting() {   // 換台後到畫面跟上之前
    waitUntil = Date.now() + WAIT;
    if (live.on) say(t("轉台中"), false, 4000); else say(t("轉台中，畫面約十幾秒後跟上"), false, WAIT);
    html.classList.add("kt-wait");
    clearTimeout(waitTimer);
    waitTimer = setTimeout(function () { html.classList.remove("kt-wait"); wake(); }, WAIT);
    wake();
  }

  function render() {
    text($(".kt-site"), site);
    if (document.title !== site) document.title = site;
    var off = !!stopping || (online === false ? !draining : bars && Date.now() - barsAt > 3000);   // 彩條可能只是訊號閃一下，先蓋黑（kt-dark），久了才換頁
    text($(".kt-off h2"), t(stopping ? "正在關機" : "休息中"));
    if (off !== html.classList.contains("kt-offline")) {
      html.classList.toggle("kt-offline", off);
      if (off) leaveVideo();
      wake();   // 控制可能正收起，不叫醒的話「開機」第一下會點不到
    }
    if (recorder && told !== dimmed()) recorder.draw();   // 錄影面板開著時，正在關機就停在「稍後」，沒關成馬上恢復
    told = dimmed();
    if (!state) return;
    var ok = allowed(), acct = ok && !!user;
    html.classList.toggle("kt-in", ok); html.classList.toggle("kt-out", !ok);
    root.querySelectorAll(".kt-login").forEach(function (a) { a.href = link("login"); });
    me.hidden = !acct; text(me.lastChild, user || ""); me.setAttribute("aria-label", t("帳號") + " " + (user || ""));
    $(".kt-logout").hidden = !link("logout"); $(".kt-logout").href = link("logout");
    if (sheet && (!ok || !airing() && (sheet === "list" || sheet === "pad"))) open("");
    var n = state.current, ch = find(n);
    var clock = function (at, offset) {   // 錄影服務有給時區就用它的，不看觀看裝置的
      var o = typeof offset === "number", d = new Date((at + (o ? offset : 0)) * 1000);
      return [o ? d.getUTCHours() : d.getHours(), o ? d.getUTCMinutes() : d.getMinutes()].map(function (n) { return String(n).padStart(2, "0"); }).join(":");
    };
    var until = locked() && clock(state.recording.end, state.recording.utc_offset), next = state.upcoming && state.upcoming.number !== n && t("{0} 將自動轉台錄影", clock(state.upcoming.start, state.upcoming.utc_offset));
    text($(".kt-viewers"), [until && "● " + t("錄影中，到 {0}", until), next, airing() && viewers && t("{0} 人在看", viewers)].filter(Boolean).join("　"));
    rec.hidden = $(".kt-plan").hidden = !link("rec");
    text(rec.lastChild, t(locked() ? "錄影中" : "錄影"));
    text($(".kt-num"), n ? String(n) : "");
    text($(".kt-name"), ch ? ch.name : n ? t("第 {0} 台", n) : t("目前頻道不明"));
    root.querySelectorAll("[data-step]").forEach(function (b) {
      var c = neighbour(b.dataset.step), way = b.dataset.step === "up" ? "下一台" : "上一台";
      text(b.lastChild, c ? c.number + " " + c.name : t(way));
      b.setAttribute("aria-label", c ? t(way + "：{0}", c.name) : t(way));
      b.disabled = !canStep(b.dataset.step);
    });
    var key = JSON.stringify(state.channels);
    if (list.dataset.key !== key) {
      list.dataset.key = key; list.textContent = "";
      state.channels.forEach(function (c) {
        var b = document.createElement("button"), i = document.createElement("b"), s = document.createElement("span");
        b.type = "button"; b.dataset.tune = c.number; i.textContent = c.number; s.textContent = c.name;
        b.append(i, s); list.appendChild(b);
      });
    }
    list.querySelectorAll("button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(+b.dataset.tune === n));
      b.disabled = busy || !airing() || !canTune();
    });
    root.querySelectorAll("[data-key]").forEach(function (b) { b.disabled = busy || !airing() || locked() || !has(b.dataset.key); });
    root.querySelectorAll(".kt-more button").forEach(function (b) { b.hidden = !has(b.dataset.key); });
    $(".kt-more").hidden = !$(".kt-more button:not([hidden])");
    root.querySelectorAll("[data-pad]").forEach(function (b) { b.disabled = !airing() || !canTune(); });
    var hit = typed && find(+typed);
    text($(".kt-typed"), typed ? typed + (hit ? "  " + hit.name : "") : t("輸入台號"));
    root.querySelectorAll("[data-open]").forEach(function (b) {
      b.disabled = !airing() && /list|pad/.test(b.dataset.open); b.setAttribute("aria-expanded", String(sheet === b.dataset.open));
    });
    power.disabled = busy || !airing() || locked() || !has("power") || Date.now() - darkAt < OFF_LIMIT;   // 緩衝還在播時機上盒已經關了，再按會變成開機
    power.classList.toggle("confirm", confirming);
    text(power.lastChild, t(confirming ? "確定關機" : "關機"));
    var mark = chatBtn.lastChild;
    mark.hidden = !unread;
    text(mark, unread > 99 ? "99+" : String(unread));
    if (unread) chatBtn.setAttribute("aria-label", t("聊天，{0} 則新訊息", unread)); else chatBtn.removeAttribute("aria-label");
    boot.hidden = !ok || !has("power");
    boot.disabled = busy || locked() || Date.now() < bootUntil || !!stopping || online && Date.now() - barsAt < OFF_LIMIT * 3;   // 伺服器確認離線前不能按
    if (!msg.textContent) text($(".kt-off p"), offText());
  }

  /* ---------- 即時畫面（live.js）：操作時蓋在直播上面，沒設定 LIVE_URL 就什麼都不做 ---------- */
  var live = window.__tvLive({
    t: t, url: function () { return link("live"); },
    can: function () { return allowed() && airing() && !draining && !locked() && !document.hidden && !root.querySelector("dialog[open]"); },
    dark: function () { darkAt = Date.now(); render(); },
    changed: function (on) { if (on && msg.textContent && !msg.classList.contains("bad")) say(""); }   // 「約十幾秒後跟上」已經不成立
  });

  /* ---------- 指令 ---------- */
  function call(path, done, fail) {   // fail：只有關機給，這時也不打開即時畫面
    if (busy) return;
    if (!fail) live.touch(0);
    busy = true; render();
    fetch(API + path, { method: "POST", headers: { "X-TV-Remote": "1" } })
      .then(function (r) {
        if (r.status === 401) { user = ""; askSso = true; throw new Error("登入已過期，請重新登入"); }
        return r.json().catch(function () { throw new Error(); }).then(function (d) { if (!r.ok) throw new Error(d.error); state = d; if (!fail) live.touch(/tune|up|down/.test(path) ? 4000 : 2000); done(); });
      })
      .catch(function (e) { if (fail) fail(); say(t(e.name !== "TypeError" && e.message || "指令沒有送出，請再試一次"), true); wake(); })   // TypeError：連不上，訊息是瀏覽器的英文
      .then(function () { busy = false; render(); });
  }
  function tune(n) { open(""); call("/tune/" + n, waiting); }
  function step(dir) {
    if (!canStep(dir)) return;
    var c = canTune() && neighbour(dir);   // 知道目前頻道就直接指定台號，否則送實體上下鍵
    if (c) tune(c.number); else call("/key/" + dir, waiting);
  }
  function submitTyped() {
    clearTimeout(typedTimer);
    var n = +typed; typed = "";
    if (n) tune(n); else render();
  }
  function onPad(k) {
    live.touch();
    clearTimeout(typedTimer);
    if (k === "選台") return submitTyped();
    if (k === "清除") typed = "";
    else {
      typed += k;
      if (typed.length === 3) return submitTyped();
      typedTimer = setTimeout(submitTyped, 2500);
    }
    render();
  }
  function onPower() {   // 關機會中斷所有人的直播，再按一次才送出
    clearTimeout(confirmTimer);
    if (!confirming) {
      confirming = true;
      say(t("所有人的直播都會中斷，再按一次關機"), true, 4000);
      confirmTimer = setTimeout(function () { confirming = false; render(); }, 4000);
      return render();
    }
    confirming = false;
    if (busy) return render();
    var save = function () { if (stopping) localStorage.setItem(OFF_KEY, JSON.stringify(stopping)); };
    leaveLive({ at: Date.now(), conn: connected });
    save();   // 送出前就記下，這時重新整理也接得上
    call("/key/power", function () { if (stopping) { stopping.at = Date.now(); save(); } }, function () {
      localStorage.removeItem(OFF_KEY);
      if (stopping) backToLive();
    });
  }

  /* ---------- 關機：確認後馬上換成離線頁，直播留在底下靜音播，沒關成就能立刻回來 ---------- */
  // 期限的根據：機上盒反應 1～3 秒；tv_stream.py 每 2 秒取樣、連續 5 次彩條才停，最多 10 秒；停止推流最多 5 秒；這裡每秒問一次
  var OFF_LIMIT = 20000, OFF_KEY = "tv-remote:stopping";   // 記在這台裝置：重新整理、其他分頁都接得上。"" 是已經有結果，沒有這一項是沒送出去
  var stopping = savedStop(localStorage.getItem(OFF_KEY)), connected = null, hushed = false, resume = false;   // connected：這次開播的時間；hushed：聲音是這裡關的；resume：關機前正在播
  var told = "", bars = false, barsAt = 0, darkAt = 0, eyed = null;   // 主要直播正在播彩條、從何時開始；即時畫面看到彩條的時間；正在逐格看的影片
  function savedStop(s) {
    try { var o = JSON.parse(s || "null"); return o && Math.abs(Date.now() - o.at) < OFF_LIMIT ? o : null; } catch (e) { return null; }
  }
  // 給錄影面板：沒有節目了，但錄影服務還說有訊號。它看最後一段錄到何時，離線後最多再 20 秒才會改口
  function dimmed() { return stopping ? "stopping" : bars || online === false && (!offAt || Date.now() - offAt < 25000) ? "dark" : ""; }
  function airing() { return !!online && !stopping && !bars; }   // 有節目可以操作
  function video() { return document.querySelector("#player video"); }
  function hush() { if (stopping) hushed = window.__tvMuteLive(true) || hushed; }
  function leaveVideo() {   // 離開全螢幕與子母畫面，不然看不到離線頁
    var v = video();
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    if (document.pictureInPictureElement) document.exitPictureInPicture().catch(function () {});
    if (v && v.webkitDisplayingFullscreen) v.webkitExitFullscreen();   // iPhone
  }
  function leaveLive(s) {
    var v = video();
    stopping = s; playUntil = 0; resume = !!v && !v.paused;
    live.stop(); hush();
    say(""); render();
  }
  function backToLive(why) {
    var v = video(), go = !!v && (resume || !v.paused);
    stopping = null; resume = false;
    if (hushed) window.__tvMuteLive(false);
    hushed = false;
    if (go) setTimeout(function () {   // 藏著時可能被瀏覽器暫停；有些瀏覽器不准自動開聲音，startPlaying 會改成靜音播
      var box = document.querySelector("#player .video-js");
      if (box && box.player && v.paused && !starting) startPlaying(box.player);
    }, 100);
    waitUntil = Date.now() + 8000;   // 橫式的控制先不要收起，才看得到原因
    render();
    if (why) say(t(why), true);
  }
  function settle() {   // 每次問到伺服器狀態時看關機有沒有結果
    if (!stopping) return;
    var v = video(), age = Date.now() - stopping.at, dark = !!v && isBars(v);
    if (online && !(stopping.conn && connected !== stopping.conn)) {   // conn 變了：已經關掉又開了
      if (age < OFF_LIMIT || dark && age < OFF_LIMIT * 3) return;
      localStorage.setItem(OFF_KEY, "");
      return backToLive(dark ? "" : "沒有關掉，請再試一次");
    }
    localStorage.setItem(OFF_KEY, "");
    if (!online) { resume = false; if (v) v.pause(); }   // 剩下的緩衝不播；停下來 Owncast 才會收掉播放器
    backToLive();
  }
  addEventListener("storage", function (e) {   // 同一台裝置的其他分頁
    if (e.key !== OFF_KEY) return;
    var s = savedStop(e.newValue);
    if (s) { if (stopping) stopping = s; else leaveLive(s); }
    else if (e.newValue === null && stopping) backToLive();
  });

  /* ---------- 抽屜與聊天 ---------- */
  function open(name) {
    if (name === sheet) return;
    if (!sheet) opener = document.activeElement;
    var was = panel.contains(document.activeElement);
    if (sheet === "rec" && recorder) recorder.hide();
    sheet = name;
    live.panel(name === "pad");
    panel.hidden = shade.hidden = !name;
    html.classList.toggle("kt-open", !!name); html.classList.toggle("kt-open-me", name === "me");
    typed = ""; clearTimeout(typedTimer);
    render();
    if (!name) { if (was && opener && opener.focus) opener.focus({ preventScroll: true }); return wake(); }
    panel.dataset.show = name;
    var title = name === "me" ? user : t({ list: "頻道", pad: "按鍵", rec: "錄影" }[name]);
    panel.setAttribute("aria-label", title);
    text($(".kt-sheet h2"), title);
    if (name === "rec") {
      recorder = recorder || window.__tvRec($(".kt-recbox"), { en: EN, api: link("rec"), library: link("library"), changed: refresh, off: dimmed, root: root, close: function () { open(""); },
        expired: function () { user = ""; askSso = true; render(); say(t("登入已過期，請重新登入"), true); } });
      recorder.show(airing());
    }
    var on = name === "list" && list.querySelector('[aria-pressed="true"]');
    if (on) list.scrollTop = on.offsetTop - list.offsetTop - list.clientHeight / 2;
    (on && !on.disabled ? on : panel).focus({ preventScroll: true });
  }
  function toggleChat() {
    var small = document.getElementById("mobile-chat-button");   // 手機版沿用 Owncast 自己的聊天視窗
    if (small) { small.click(); return watchChat(); }
    if (!document.getElementById("chat-container")) return say(t("聊天室目前隱藏，按 C 鍵打開"));
    chat = !chat;
    html.classList.toggle("kt-chat-on", chat);
    chatBtn.setAttribute("aria-pressed", String(chat));
    checkChat(true);
  }

  // 手機聊天視窗由 Owncast 開關（關閉時整個移除），這裡只跟著切換版面：電視頂到最上面，聊天填滿下方
  var chatTimer;
  function watchChat() {
    clearInterval(chatTimer);
    var tries = 0, seen = false;
    chatTimer = setInterval(function () {
      var on = !!document.querySelector('.ant-modal-wrap[class*="ChatModal"]');
      seen = seen || on;
      if (!on && !seen && ++tries < 20) return;
      if (on !== html.classList.contains("kt-mchat")) { html.classList.toggle("kt-mchat", on); checkChat(true); }
      if (!on) { clearInterval(chatTimer); wake(); }
    }, 100);
  }
  // 未讀訊息：只算觀眾發的（CHAT），改名、加入等系統訊息不算；讀到哪裡記在這台裝置上
  var SEEN = "tv-remote:chat-seen";
  // 聊天名稱用登入的帳號：註冊時由伺服器帶入，這裡只負責丟掉別人或登入前留下的聊天身分
  var NAME = "tv-remote:chat-user", wanted = new URLSearchParams(location.search).get("open");
  function setOpen(v) { var u = new URL(location.href); if (v) u.searchParams.set("open", v); else u.searchParams.delete("open"); history.replaceState(null, "", u); }
  if (wanted) setOpen("");
  function syncChatName() {
    var last = localStorage.getItem(NAME) || "";
    if (last === user) return false;
    localStorage.setItem(NAME, user);
    if (!localStorage.getItem("accessToken")) return false;
    localStorage.removeItem("accessToken");
    if (!user) return false;
    if (wanted) setOpen(wanted);
    location.reload();
    return true;
  }
  function closeChat() {
    if (chat) toggleChat();
    var x = document.querySelector('[class*="ChatModal"] .ant-modal-close');
    if (x) x.click();
  }
  function checkChat(read) {   // read：剛打開或剛關閉聊天，現有的都算看過
    var token = localStorage.getItem("accessToken");
    if (!token || chatBtn.hidden || !allowed()) return;
    fetch("/api/chat?accessToken=" + encodeURIComponent(token)).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (all) {
      var times = (all || []).filter(function (m) { return m.type === "CHAT"; }).map(function (m) { return Date.parse(m.timestamp); });
      var seen = localStorage.getItem(SEEN), old = unread;
      if (read || chat || html.classList.contains("kt-mchat") || seen === null)
        localStorage.setItem(SEEN, seen = Math.max.apply(null, times.concat(+seen)));
      unread = times.filter(function (at) { return at > +seen; }).length;
      if (unread > old) wake();   // 橫式的按鈕可能已收起，叫出來才看得到
      if (unread !== old) render();
    }).catch(function () {});
  }

  // 鍵盤彈出時可見範圍會變矮、也可能被往上推，聊天高度與電視位置跟著可見範圍走
  var vv = window.visualViewport;
  function fitViewport() {
    html.style.setProperty("--kt-vh", vv.height + "px");
    html.style.setProperty("--kt-vt", Math.max(0, vv.offsetTop) + "px");
    var kb = Math.max(0, innerHeight - vv.height - vv.offsetTop);
    html.style.setProperty("--kt-kb", kb + "px"); html.classList.toggle("kt-kb", kb > 120 && vv.scale < 1.05);
  }
  if (vv) { fitViewport(); vv.addEventListener("resize", fitViewport); vv.addEventListener("scroll", fitViewport); }

  root.addEventListener("click", function (e) {
    if (e.target === shade) return open("");
    var b = e.target.closest("button");
    // 錄影面板自己處理點擊；按鈕可能一點就被重畫、已不在頁面上，所以看事件路徑而不是 closest
    if (!b || b.disabled || e.composedPath().indexOf($(".kt-recbox")) >= 0) return;
    if (b.dataset.tune) tune(b.dataset.tune);
    else if (b.dataset.step) step(b.dataset.step);
    else if (b.dataset.key) call("/key/" + b.dataset.key, function () { say(t(live.on ? "已送出" : "已送出，畫面約十幾秒後跟上")); });
    else if (b.dataset.pad) onPad(b.dataset.pad);
    else if (b.dataset.open) open(sheet === b.dataset.open ? "" : b.dataset.open);
    else if (b === power) onPower();
    else if (b === chatBtn) toggleChat();
    else if (b === boot) call("/key/power", function () { bootUntil = Date.now() + 60000; playUntil = Date.now() + 120000; say(""); });
    else open("");
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sheet) { e.stopPropagation(); return open(""); }
    if (e.key === "Tab" && sheet && !root.querySelector("dialog[open]")) {   // 焦點留在抽屜內；剪片段的視窗由瀏覽器自己處理
      var f = [].filter.call(panel.querySelectorAll("button:not(:disabled), input:not(:disabled), a[href]"), function (b) { return b.offsetParent && b.tabIndex >= 0; });
      var edge = e.shiftKey ? f[0] : f[f.length - 1];
      if (document.activeElement === edge || document.activeElement === panel && e.shiftKey || !panel.contains(document.activeElement)) {
        e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus();
      }
    }
  }, true);

  /* ---------- 直滑換台 ---------- */
  var drag = null;
  function endDrag() {
    drag = null; hint.className = "kt-hint";
    root.style.removeProperty("--kt-drag"); html.classList.remove("kt-dragging");
  }
  document.addEventListener("touchstart", function (e) {
    if (drag) return endDrag();   // 第二根手指：取消
    if (sheet || !airing() || e.touches.length > 1 || document.fullscreenElement ||
        !e.target.closest || !e.target.closest("#tv-remote, #player") || e.target.closest(".vjs-control-bar, .vjs-menu")) return;
    drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, dir: "", on: false };
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!drag) return;
    var dx = e.touches[0].clientX - drag.x, dy = e.touches[0].clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) return endDrag();
      if (Math.abs(dy) < 14) return;
      drag.on = true; html.classList.add("kt-dragging");
    }
    drag.dir = dy < 0 ? "up" : "down";
    drag.ready = Math.abs(dy) >= SWIPE && canStep(drag.dir);
    var c = neighbour(drag.dir), to = c ? c.number + " " + c.name : t(drag.dir === "up" ? "下一台" : "上一台");
    root.style.setProperty("--kt-drag", Math.max(-60, Math.min(60, dy * .4)) + "px");
    text(hint, canStep(drag.dir) ? t(drag.ready ? "放開轉到 {0}" : "再滑一點，{0}", to) : t(!allowed() ? "登入後才能轉台" : locked() ? "錄影中，不能轉台或關機" : "現在不能轉台"));
    hint.className = "kt-hint show" + (drag.ready ? " ready" : "");
  }, { passive: true });
  document.addEventListener("touchend", function () {
    if (!drag) return;
    var go = drag.ready && drag.dir; endDrag();
    if (go) step(go);
  });
  document.addEventListener("touchcancel", endDrag);

  /* ---------- 靜止時收起浮在畫面上的控制（只在橫式版面有作用，見 CSS） ---------- */
  function wake() {
    html.classList.remove("kt-idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      var v = video(), f = root.querySelector(":focus-visible");
      if (!v || v.paused || html.classList.contains("kt-offline") || sheet || f || Date.now() < waitUntil || confirming) return wake();
      html.classList.add("kt-idle");
    }, 4000);
  }
  ["pointermove", "pointerdown", "keydown", "focusin"].forEach(function (n) { document.addEventListener(n, wake, { passive: true }); });

  /* ---------- 播放器：開機後自動播放、卡住時重新載入、關機後播完緩衝 ---------- */
  var playUntil = 0, starting = false, movedAt = 0, movedTo = -1, draining = false, offAt = 0, seenAt = 0, isBars = window.__tvBars;   // seenAt：從何時開始一直是彩條
  function checkBars(v) {   // 彩條一出現就蓋掉；正在播剩下的緩衝時，到這裡就是播完了
    var b = !!v && isBars(v), now = Date.now();
    seenAt = b ? seenAt || now : 0;
    if (online && !stopping && now - seenAt > OFF_LIMIT) b = false;   // 真的關機，伺服器早就離線了：這是電視台收播的條紋，照常播
    if (b === bars) return;
    bars = b; barsAt = b ? Date.now() : 0;
    html.classList.toggle("kt-dark", b);
    if (b && document.pictureInPictureElement) document.exitPictureInPicture().catch(function () {});
    if (b && draining) watchVideo(); else render();
  }
  function look(v) {   // 每一格都看，彩條才不會露出來；不支援或影片藏著時，靠 watchVideo 每秒看一次
    checkBars(v);
    if (!v || v === eyed || !v.requestVideoFrameCallback) return;
    eyed = v;
    v.requestVideoFrameCallback(function next() {
      if (v !== video()) { if (eyed === v) eyed = null; return; }
      checkBars(v); v.requestVideoFrameCallback(next);
    });
  }
  ["loadeddata", "play", "volumechange"].forEach(function (n) {
    document.addEventListener(n, function (e) { if (e.target === video()) { hush(); look(e.target); } }, true);
  });
  function checkPoster(img) { if (img.closest && img.closest("#player")) img.style.visibility = isBars(img) ? "hidden" : ""; }   // 還沒按播放時的預覽圖，Owncast 每 20 秒換一張
  document.addEventListener("load", function (e) { if (e.target.tagName === "IMG") checkPoster(e.target); }, true);
  function startPlaying(p) {
    starting = true;
    var done = function () { if (!p.paused()) playUntil = 0; };
    Promise.resolve(p.play()).then(done, function (e) {
      if (!e || e.name !== "NotAllowedError") return;   // 還沒載好：下一秒再試
      var volume = localStorage.getItem("owncast_volume");
      p.muted(true);
      return Promise.resolve(p.play()).then(function () {
        done(); if (!p.paused()) p.trigger("autoplay-success");   // Owncast 收到後會顯示取消靜音的按鈕
        setTimeout(function () { if (volume === null) localStorage.removeItem("owncast_volume"); else localStorage.setItem("owncast_volume", volume); }, 500);   // 不要把靜音記成觀眾的音量
      });
    }).catch(function () {}).then(function () { starting = false; });
  }
  function watchVideo() {
    var v = video(), box = document.querySelector("#player .video-js"), p = box && box.player, now = Date.now();
    var playing = !!v && !v.paused && !v.ended;
    if (!playing || v.currentTime !== movedTo) { movedAt = now; movedTo = v ? v.currentTime : -1; }
    if (online && p) {
      if (v.paused && now < playUntil && !starting) startPlaying(p);
      else if (playing && !stopping && now - movedAt > 12000) {   // 顯示播放中卻沒有前進：只重載串流，不必重新整理整頁
        movedAt = now; starting = false; playUntil = now + 60000;
        p.src(p.currentSources());
      }
    }
    if (online !== false) offAt = 0; else if (!offAt) offAt = now;
    hush(); look(v);
    var was = draining;
    draining = online === false && playing && now - movedAt < 4000 && now - offAt < 40000 && (was || now - offAt < 1500) && !bars;
    if (online === false && playing && !draining) v.pause();   // 後面只剩彩條；停下來 Owncast 才會收掉播放器
    if (was !== draining) render();
  }
  setInterval(watchVideo, 1000);

  /* ---------- 輪詢 ---------- */
  // 訪客也能看，所以頁面不會轉去登入；改在背景走一次登入流程。SSO 已登入就直接完成（refresh 發現後會重新載入），
  // 沒登入時會停在 SSO 登入頁，它禁止嵌入，所以什麼都不會發生。每次開頁、登入失效、切回分頁各試一次
  function silentLogin() {
    if (user || !askSso) return;
    askSso = false;
    var u = new URL(link("login"), location.href), f = document.createElement("iframe");
    if (u.origin !== location.origin) return;
    u.searchParams.set("rd", location.origin + "/api/status");
    f.hidden = true; f.src = u.href;
    f.onload = function () { f.remove(); refresh(); };
    document.body.appendChild(f);
  }
  // 登入系統只把打開它自己的頁面算成「有在用」，所以由這裡代為回報，只看電視的人才不會被登出。
  // 不讀回應，也不需要對方開放 CORS；失敗就等下一次
  function keepSignedIn() {
    if (!link("keepalive") || Date.now() - keptAt < KEEP) return;
    keptAt = Date.now();
    fetch(link("keepalive"), { mode: "no-cors", credentials: "include", cache: "no-store" }).catch(function () {});
  }
  var asked = 0, answered = 0, pending = 0;
  function refresh(quick) {   // quick：等關機結果時每秒一次，上一次還沒回來就跳過
    if (document.hidden || busy && !stopping || drag || quick && pending) return;
    if (!quick) checkChat();
    var who = "", no = ++asked;
    pending++;
    Promise.all([fetch(API + "/state", { cache: "no-store" }), fetch("/api/status")].map(function (p, i) {
      return p.then(function (r) { if (!r.ok) throw new Error(); if (!i) who = r.headers.get("X-TV-User") || ""; return r.json(); });
    })).then(function (r) {
      if (busy && !stopping || drag || no < answered) return;   // 晚到的舊回應不算；直滑到一半不要換掉預告的目的台
      var first = user === undefined, was = user;
      var old = state && state.current;
      state = r[0]; online = !!r[1].online; viewers = r[1].viewerCount || 0;
      answered = no; connected = r[1].lastConnectTime;
      settle();
      watchVideo();
      user = who;
      keepSignedIn();
      if (link("login")) {
        if (syncChatName()) return;
        if (!first && !was !== !user) { if (!user) closeChat(); else return location.reload(); }   // 在別的分頁登入了：重新載入才會有聊天
        if (was && !user) askSso = true;
        silentLogin();
        if (first && user && wanted === "rec" && link("rec")) setTimeout(open, 0, "rec");
      }
      if (failed) { failed = false; say(""); }
      document.dispatchEvent(new Event("tv-remote:ok"));   // pwa.js 用來判斷連線是否中斷
      if (online) bootUntil = 0;
      if (online && old && state.current && old !== state.current && !state.observed) waiting();   // 別人換了台；從畫面認出來的不用等
      render();
    }).catch(function () { failed = true; say(t("遙控器暫時沒有回應"), true); }).then(function () { pending--; });
  }

  fetch("/api/config").then(function (r) { return r.json(); }).then(function (c) {
    if (c.name && DEFAULT_NAMES.indexOf(c.name) < 0) site = c.name;   // 後台設了站名就用後台的
    chatBtn.hidden = !!c.chatDisabled;
    render();
  }).catch(function () {});

  /* ---------- Owncast 有些字寫死英文，中文介面時換掉 ---------- */
  var CHINESE = {
    "Send a message to chat": "傳送訊息", "Chat is disabled": "聊天室已關閉"
  };
  function toChinese(s) { return CHINESE[(s || "").replace(/\.$/, "")] || ""; }
  function translate() {   // 只看這幾塊，並跳過觀眾的名稱與訊息
    document.querySelectorAll(".ant-modal-root, #chat-input").forEach(function (box) {
      var walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), n, zh;
      while ((n = walk.nextNode())) {
        zh = toChinese(n.nodeValue);
        if (zh && !n.parentNode.closest('[data-testid="virtuoso-item-list"], #chat-input-content-editable, [class*="__username"]')) n.nodeValue = zh;
      }
      box.querySelectorAll("[placeholder]").forEach(function (el) {
        zh = toChinese(el.getAttribute("placeholder"));
        if (zh) el.setAttribute("placeholder", zh);
      });
    });
  }
  if (!EN) {
    translate();
    new MutationObserver(translate).observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["placeholder"] });
  }

  html.lang = EN ? "en" : "zh-Hant";
  html.classList.toggle("kt-en", EN);
  html.classList.add("kt");
  document.body.appendChild(root);
  render(); refresh(); wake();
  document.querySelectorAll("#player img").forEach(checkPoster);
  setInterval(refresh, 5000);
  setInterval(function () { if (stopping || bars) refresh(true); }, 1000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) askSso = true; refresh(); });
})();
