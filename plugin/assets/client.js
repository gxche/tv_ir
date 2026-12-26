(function () {
  "use strict";
  if (window.__tvRemoteLoaded) return;
  window.__tvRemoteLoaded = true;

  var API = "/plugins/tv-remote/api", DEFAULT_NAME = "New Owncast Server";
  var WAIT = 15000;        // 編碼加 HLS 緩衝，換台後畫面約十幾秒才跟上
  var SWIPE = 90;          // 直滑超過這個距離（px）放開才換台
  var html = document.documentElement;
  var state = null, online = null, viewers = 0, busy = false, failed = false, site = "數位電視";
  var typed = "", typedTimer, confirming = false, confirmTimer, msgTimer, idleTimer;
  var waitUntil = 0, waitTimer, bootUntil = 0, sheet = "", chat = false, opener = null;

  var icon = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  var UP = icon("M5 15l7-7 7 7"), DOWN = icon("M5 9l7 7 7-7");

  var root = document.createElement("div");
  root.id = "tv-remote";
  root.innerHTML =
    '<div class="kt-top"><h1 class="kt-site"></h1><span class="kt-viewers"></span></div>' +
    '<section class="kt-now" aria-label="目前頻道">' +
      '<button type="button" class="kt-step" data-step="down">' + UP + '<span></span></button>' +
      '<div class="kt-ch" aria-live="polite"><b class="kt-num"></b><strong class="kt-name"></strong></div>' +
      '<button type="button" class="kt-step" data-step="up">' + DOWN + '<span></span></button>' +
      '<p class="kt-msg" role="status"></p>' +
    '</section>' +
    '<section class="kt-off"><h2>休息中</h2><p></p><button type="button" class="kt-boot">開機</button></section>' +
    '<nav class="kt-rail" aria-label="遙控器">' +
      '<button type="button" data-open="list" aria-expanded="false">' + icon("M4 6h16M4 12h16M4 18h16") + '<span>頻道</span></button>' +
      '<button type="button" data-open="pad" aria-expanded="false">' + icon("M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01") + '<span>按鍵</span></button>' +
      '<button type="button" class="kt-chat" aria-pressed="false">' + icon("M4 5h16v11H11l-5 4v-4H4z") + '<span>聊天</span></button>' +
      '<button type="button" class="kt-power">' + icon("M12 3v9M6.3 7a8 8 0 1 0 11.4 0") + '<span>關機</span></button>' +
    '</nav>' +
    '<div class="kt-hint" aria-hidden="true"></div>' +
    '<div class="kt-shade" hidden></div>' +
    '<section class="kt-sheet" role="dialog" tabindex="-1" hidden>' +
      '<header><h2></h2><button type="button" class="kt-close" aria-label="關閉">' + icon("M6 6l12 12M18 6L6 18") + '</button></header>' +
      '<div class="kt-list" role="group" aria-label="全部頻道"></div>' +
      '<div class="kt-pad"><output class="kt-typed"></output>' +
        '<div class="kt-keys" role="group" aria-label="遙控器按鍵"></div></div>' +
    '</section>';
  var $ = function (s) { return root.querySelector(s); };
  var list = $(".kt-list"), msg = $(".kt-msg"), power = $(".kt-power"), boot = $(".kt-boot"),
      panel = $(".kt-sheet"), shade = $(".kt-shade"), hint = $(".kt-hint"), chatBtn = $(".kt-chat");

  [["nav_up", UP, "上鍵"], "1", "2", "3", ["ok", "OK", "OK，開啟電視上的頻道列表或確定"], "4", "5", "6",
   ["nav_down", DOWN, "下鍵"], "7", "8", "9", "清除", "0", "選台"].forEach(function (k) {
    var b = document.createElement("button");
    b.type = "button";
    if (typeof k === "string") { b.textContent = k; b.dataset.pad = k; }
    else { b.innerHTML = k[1]; b.dataset.key = k[0]; b.setAttribute("aria-label", k[2]); }
    $(".kt-keys").appendChild(b);
  });

  /* ---------- 狀態 ---------- */
  function has(k) { return !!state && state.learned.indexOf(k) >= 0; }
  function canTune() { return "0123456789".split("").every(has); }
  function find(n) { return state && state.channels.filter(function (c) { return c.number === n; })[0]; }
  function neighbour(dir) {   // up＝台號往上加；不知道目前頻道時回傳 null
    var list = state ? state.channels : [], i = list.indexOf(find(state && state.current));
    return i < 0 || list.length < 2 ? null : list[(i + (dir === "up" ? 1 : -1) + list.length) % list.length];
  }
  function canStep(dir) { return !!state && !busy && !!online && (has(dir) || (canTune() && !!neighbour(dir))); }

  function text(el, s) { if (el.textContent !== s) el.textContent = s; }   // 沒變就不動，避免螢幕閱讀器重念

  function say(s, bad, ms) {
    clearTimeout(msgTimer);
    text(msg, s); msg.classList.toggle("bad", !!bad);
    text($(".kt-off p"), s || offText());
    if (s) msgTimer = setTimeout(function () { say(""); }, ms || 8000);
  }
  function offText() {
    return Date.now() < bootUntil ? "開機中，約半分鐘後開播" : has("power") ? "目前沒有訊號，機上盒可能關著" : "目前沒有訊號";
  }
  function waiting() {   // 換台後到畫面跟上之前
    waitUntil = Date.now() + WAIT;
    say("轉台中，畫面約十幾秒後跟上", false, WAIT);
    html.classList.add("kt-wait");
    clearTimeout(waitTimer);
    waitTimer = setTimeout(function () { html.classList.remove("kt-wait"); wake(); }, WAIT);
    wake();
  }

  function render() {
    text($(".kt-site"), site);
    if (document.title !== site) document.title = site;
    html.classList.toggle("kt-offline", online === false);
    if (!state) return;
    var n = state.current, ch = find(n);
    text($(".kt-viewers"), online && viewers ? viewers + " 人在看" : "");
    text($(".kt-num"), n ? String(n) : "");
    text($(".kt-name"), ch ? ch.name : n ? "第 " + n + " 台" : "目前頻道不明");
    root.querySelectorAll("[data-step]").forEach(function (b) {
      var c = neighbour(b.dataset.step), way = b.dataset.step === "up" ? "下一台" : "上一台";
      text(b.lastChild, c ? c.number + " " + c.name : way);
      b.setAttribute("aria-label", c ? way + "：" + c.name : way);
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
      b.disabled = busy || !online || !canTune();
    });
    root.querySelectorAll("[data-key]").forEach(function (b) { b.disabled = busy || !online || !has(b.dataset.key); });
    root.querySelectorAll("[data-pad]").forEach(function (b) { b.disabled = !online || !canTune(); });
    var t = typed && find(+typed);
    text($(".kt-typed"), typed ? typed + (t ? "  " + t.name : "") : "輸入台號");
    root.querySelectorAll("[data-open]").forEach(function (b) {
      b.disabled = !online; b.setAttribute("aria-expanded", String(sheet === b.dataset.open));
    });
    if (!online && sheet) open("");
    power.disabled = busy || !has("power");
    power.classList.toggle("confirm", confirming);
    text(power.lastChild, confirming ? "確定關機" : "關機");
    boot.hidden = !has("power");
    boot.disabled = busy || Date.now() < bootUntil;
    if (!msg.textContent) text($(".kt-off p"), offText());
  }

  /* ---------- 指令 ---------- */
  function call(path, done) {
    if (busy) return;
    busy = true; render();
    fetch(API + path, { method: "POST", headers: { "X-TV-Remote": "1" } })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error); state = d; done(); }); })
      .catch(function (e) { say(e.message || "指令沒有送出，請再試一次", true); wake(); })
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
      say("所有人的直播都會中斷，再按一次關機", true, 4000);
      confirmTimer = setTimeout(function () { confirming = false; render(); }, 4000);
      return render();
    }
    confirming = false;
    call("/key/power", function () { say("已送出關機，直播稍後結束"); });
  }

  /* ---------- 抽屜與聊天 ---------- */
  function open(name) {
    if (name === sheet) return;
    if (!sheet) opener = document.activeElement;
    var was = panel.contains(document.activeElement);
    sheet = name;
    panel.hidden = shade.hidden = !name;
    html.classList.toggle("kt-open", !!name);
    typed = ""; clearTimeout(typedTimer);
    render();
    if (!name) { if (was && opener && opener.focus) opener.focus({ preventScroll: true }); return wake(); }
    panel.dataset.show = name;
    panel.setAttribute("aria-label", name === "list" ? "頻道" : "按鍵");
    text($(".kt-sheet h2"), name === "list" ? "頻道" : "按鍵");
    var on = name === "list" && list.querySelector('[aria-pressed="true"]');
    if (on) list.scrollTop = on.offsetTop - list.offsetTop - list.clientHeight / 2;
    (on && !on.disabled ? on : panel).focus({ preventScroll: true });
  }
  function toggleChat() {
    var small = document.getElementById("mobile-chat-button");   // 手機版沿用 Owncast 自己的聊天視窗
    if (small) { small.click(); return watchChat(); }
    if (!document.getElementById("chat-container")) return say("聊天室目前隱藏，可從右上角選單打開");
    chat = !chat;
    html.classList.toggle("kt-chat-on", chat);
    chatBtn.setAttribute("aria-pressed", String(chat));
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
      html.classList.toggle("kt-mchat", on);
      if (!on) { clearInterval(chatTimer); wake(); }
    }, 100);
  }
  // 鍵盤彈出時可見範圍會變矮、也可能被往上推，聊天高度與電視位置跟著可見範圍走
  var vv = window.visualViewport;
  function fitViewport() {
    html.style.setProperty("--kt-vh", vv.height + "px");
    html.style.setProperty("--kt-vt", Math.max(0, vv.offsetTop) + "px");
  }
  if (vv) { fitViewport(); vv.addEventListener("resize", fitViewport); vv.addEventListener("scroll", fitViewport); }

  root.addEventListener("click", function (e) {
    if (e.target === shade) return open("");
    var b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.tune) tune(b.dataset.tune);
    else if (b.dataset.step) step(b.dataset.step);
    else if (b.dataset.key) call("/key/" + b.dataset.key, function () { say("已送出，畫面約十幾秒後跟上"); });
    else if (b.dataset.pad) onPad(b.dataset.pad);
    else if (b.dataset.open) open(sheet === b.dataset.open ? "" : b.dataset.open);
    else if (b === power) onPower();
    else if (b === chatBtn) toggleChat();
    else if (b === boot) call("/key/power", function () { bootUntil = Date.now() + 60000; say(""); });
    else open("");
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sheet) { e.stopPropagation(); return open(""); }
    if (e.key === "Tab" && sheet) {   // 焦點留在抽屜內
      var f = [].filter.call(panel.querySelectorAll("button:not(:disabled)"), function (b) { return b.offsetParent; });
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
    if (sheet || !online || e.touches.length > 1 || document.fullscreenElement ||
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
    var c = neighbour(drag.dir), to = c ? c.number + " " + c.name : drag.dir === "up" ? "下一台" : "上一台";
    root.style.setProperty("--kt-drag", Math.max(-60, Math.min(60, dy * .4)) + "px");
    text(hint, canStep(drag.dir) ? (drag.ready ? "放開轉到 " : "再滑一點，") + to : "現在不能轉台");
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
      var v = document.querySelector("#player video"), f = root.querySelector(":focus-visible");
      if (!v || v.paused || sheet || f || Date.now() < waitUntil || confirming) return wake();
      html.classList.add("kt-idle");
    }, 4000);
  }
  ["pointermove", "pointerdown", "keydown", "focusin"].forEach(function (n) { document.addEventListener(n, wake, { passive: true }); });

  /* ---------- 輪詢 ---------- */
  function refresh() {
    if (document.hidden || busy) return;
    Promise.all([fetch(API + "/state"), fetch("/api/status")].map(function (p) {
      return p.then(function (r) { if (!r.ok) throw new Error(); return r.json(); });
    })).then(function (r) {
      if (busy) return;
      var old = state && state.current;
      state = r[0]; online = !!r[1].online; viewers = r[1].viewerCount || 0;
      if (failed) { failed = false; say(""); }
      if (online) bootUntil = 0;
      if (online && old && state.current && old !== state.current) waiting();   // 別人換了台
      render();
    }).catch(function () { failed = true; say("遙控器暫時沒有回應", true); });
  }

  fetch("/api/config").then(function (r) { return r.json(); }).then(function (c) {
    if (c.name && c.name !== DEFAULT_NAME) site = c.name;   // 後台設了站名就用後台的
    chatBtn.hidden = !!c.chatDisabled;
    render();
  }).catch(function () {});

  html.classList.add("kt");
  document.body.appendChild(root);
  render(); refresh(); wake();
  setInterval(refresh, 5000);
  document.addEventListener("visibilitychange", refresh);
})();
