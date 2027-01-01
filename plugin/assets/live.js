/* 即時畫面：操作機上盒時，把低延遲的 MJPEG 畫在主要直播上面；操作完等主要直播追上才收起。要排在 clip.js、client.js 前面
   主要直播一直在底下播，這裡只蓋住它、暫時靜音，不停止也不重新載入 */
(function () {
  "use strict";
  var IDLE = 30000;    // 面板開著但這麼久沒操作，就準備切回
  var STALL = 3000;    // 這麼久沒有新畫面就放棄，回到主要直播
  var LAG = 1500;      // 比最快的時候慢這麼多，而且持續 1 秒：網路不夠快，積了舊畫面
  var RETRY = 1500;    // 後端還沒準備好（503）時多久再試
  var SLOW = 1000;     // 主要直播的時間記在收到的時候，比實際畫面晚一點，多等這麼久
  var BLIND = 25000;   // 讀不到主要直播的時間時，操作後固定等這麼久
  var LIMIT = 60000;   // 主要直播一直追不上時，最多等這麼久
  var video = function () { return document.querySelector("#player video"); };

  /* ---------- 直播暫時靜音：不要讓 Owncast 把它記成觀眾的音量。剪片段工作區也用這個 ---------- */
  var KEY = "owncast_volume", keep = 0, volume = null;
  function restoreVolume() {
    clearTimeout(keep); keep = 0;
    if (volume === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, volume);
  }
  function muteLive(on) {   // 回傳有沒有動到；觀眾原本就靜音時不動
    var v = video();
    if (!v || v.muted === on) return false;
    if (keep) restoreVolume();
    if (on) { volume = localStorage.getItem(KEY); keep = setTimeout(restoreVolume, 500); }   // 取消靜音時 Owncast 會自己記下正確的音量
    v.muted = on;
    return true;
  }
  window.__tvMuteLive = muteLive;

  /* ---------- 彩條：機上盒關機後擷取卡輸出八色彩條。影片、圖片都能看
     電視台收播的條紋也是這八色，但經過機上盒會偏一點：實測擷取卡最多差 9，電視台至少差 25。顏色剛好一樣的，由 client.js 看伺服器是不是一直在線上 ---------- */
  var BARS = [[255, 255, 255], [255, 255, 0], [0, 255, 255], [0, 255, 0], [255, 0, 255], [255, 0, 0], [0, 0, 255], [0, 0, 0]], probe;
  function isBars(v) {
    try {
      if (v.readyState < 2) return false;   // 影片還沒有畫面
      if (!probe) { var c = document.createElement("canvas"); c.width = 8; c.height = 4; probe = c.getContext("2d", { willReadFrequently: false }); }   // 每一格都看：留在 GPU 縮小只讀 32 點，比整格轉到 CPU 快兩倍以上
      probe.drawImage(v, 0, 0, 8, 4);
      var d = probe.getImageData(0, 0, 8, 4).data;
      for (var i = 0; i < 32; i++) for (var k = 0; k < 3; k++) if (Math.abs(d[i * 4 + k] - BARS[i % 8][k]) >= 16) return false;
      return true;
    } catch (e) { return false; }
  }
  window.__tvBars = isBars;

  /* ---------- 主要直播播到哪個時刻（伺服器時間，毫秒）；讀不到是 null ---------- */
  function playedTo(v) {
    try {
      if (v.getStartDate) { var d = +v.getStartDate(); if (d > 0) return d + v.currentTime * 1000; }   // Safari 自己播 HLS
      var segs = document.querySelector("#player .video-js").player.tech(true).vhs.playlists.media().segments, hit = null;
      segs.forEach(function (s) { if (s.dateTimeObject && typeof s.start === "number" && (!hit || s.start <= v.currentTime)) hit = s; });
      return hit && +hit.dateTimeObject + (v.currentTime - hit.start) * 1000;
    } catch (e) { return null; }
  }

  /* ---------- 讀 multipart 串流 ---------- */
  // 不用 <img>：拿不到 401、503，也關不掉連線。WebKit 的 fetch 讀不了 multipart/x-mixed-replace，所以帶 raw=1 請後端改成一般的內容類型
  function frames(reader, each) {
    var buf = new Uint8Array(1 << 18), n = 0, text = new TextDecoder("latin1");
    function parse() {
      var at = 0;
      for (;;) {
        var end = -1;
        for (var i = at; i + 3 < n; i++) if (buf[i] === 13 && buf[i + 1] === 10 && buf[i + 2] === 13 && buf[i + 3] === 10) { end = i + 4; break; }
        if (end < 0) { if (n - at > 4096) throw new Error("bad stream"); break; }
        var head = text.decode(buf.subarray(at, end)), size = /content-length:\s*(\d+)/i.exec(head), ts = /x-timestamp:\s*([\d.]+)/i.exec(head);
        if (!size || +size[1] > 8e6) throw new Error("bad stream");
        if (n < end + +size[1]) break;
        each(new Blob([buf.slice(end, end + +size[1])], { type: "image/jpeg" }), ts ? ts[1] * 1000 : 0);
        at = end + +size[1];
      }
      if (at) { buf.copyWithin(0, at, n); n -= at; }
    }
    return reader.read().then(function next(r) {
      if (r.done) return;
      if (n + r.value.length > buf.length) { var b = new Uint8Array(Math.max(buf.length * 2, n + r.value.length)); b.set(buf.subarray(0, n)); buf = b; }
      buf.set(r.value, n); n += r.value.length;
      parse();
      return reader.read().then(next);
    });
  }

  /* ---------- k：url()、can()（現在能不能操作）、changed(on)、dark()（機上盒已經關了）、t ---------- */
  window.__tvLive = function (k) {
    var canvas = document.createElement("canvas"), tag = document.createElement("div"), back = document.createElement("button"), ctx = canvas.getContext("2d");
    canvas.className = "kl-view"; canvas.setAttribute("aria-hidden", "true");
    tag.className = "kl-tag"; back.type = "button"; back.textContent = k.t("切回直播");
    var name = document.createElement("span"); name.textContent = k.t("即時畫面，沒有聲音"); name.setAttribute("role", "status");
    tag.append(name, back);
    var want = false, shown = false, panel = false, muted = false, conn = null, timer = 0;
    var acted = 0, sent = 0, settle = 0, tryAt = 0, frameAt = 0, off = null, best = Infinity, slow = 0, barsAt = 0;   // acted：最後一次操作；sent：最後一次送出按鍵；off：這台裝置的時鐘比伺服器快多少（含傳輸時間）

    function drop() { if (conn) { var c = conn; conn = null; c.abort(); } }
    function show() {
      var v = video();
      if (!v) return stop();
      shown = true;
      v.after(canvas, tag);   // 放進播放器裡，位置、大小、全螢幕都跟著影片
      document.documentElement.classList.add("kt-live");
      muted = muteLive(true);
      k.changed(true);
    }
    function stop() {
      want = false; drop(); clearInterval(timer); timer = 0;
      if (!shown) return;
      shown = false;
      canvas.remove(); tag.remove(); canvas.width = canvas.height = 1;   // 留著的點陣圖很占記憶體
      document.documentElement.classList.remove("kt-live");
      var v = video(), playing = v && !v.paused;
      if (muted) muteLive(false);
      muted = false;
      if (playing) setTimeout(function () {   // 有些瀏覽器不准自動開聲音，會直接暫停；寧可靜音也要繼續播
        if (v.paused && !v.muted) v.play().catch(function () { v.muted = true; v.play().catch(function () {}); });
      }, 100);
      k.changed(false);
    }
    function connect() {
      var me = conn = new AbortController(), next = null, drawing = false, lagAt = 0;
      tryAt = Date.now();
      if (!shown) frameAt = tryAt;
      var draw = function () {   // 解碼趕不上時只畫最新的一格
        if (drawing || !next || conn !== me) return;
        var blob = next; next = null; drawing = true;
        createImageBitmap(blob).then(function (img) {
          if (conn === me && isBars(img)) {   // 彩條不畫，停在上一格；持續下去就由 tick 當成沒有新畫面，回到主要直播
            barsAt = barsAt || Date.now();
            if (Date.now() - barsAt > 1000) k.dark();
          } else if (conn === me) {
            barsAt = 0;
            if (!shown) show();
            if (canvas.width !== img.width || canvas.height !== img.height) { canvas.width = img.width; canvas.height = img.height; }
            ctx.drawImage(img, 0, 0);
            frameAt = Date.now();
          }
          img.close();
        }).catch(function () {}).then(function () { drawing = false; draw(); });   // 壞掉的一格跳過
      };
      var over = function (again) {   // again：值得自己再試；不然等下一次操作
        if (conn !== me) return;
        drop();
        if (!again) stop();
      };
      fetch(k.url() + (k.url().indexOf("?") < 0 ? "?" : "&") + "raw=1", { cache: "no-store", redirect: "error", signal: me.signal }).then(function (r) {
        if (conn !== me) return;
        if (!r.ok || !/octet-stream|multipart/.test(r.headers.get("Content-Type") || "") || !r.body) { r.body && r.body.cancel().catch(function () {}); return over(r.status === 503); }
        var date = Date.parse(r.headers.get("Date"));
        if (off === null && date) off = Date.now() - date;
        return frames(r.body.getReader(), function (blob, ts) {
          if (conn !== me) return;
          var late = ts ? Date.now() - ts : 0;
          if (ts) { best = Math.min(best, late); off = best; }
          if (!ts || late - best < LAG) lagAt = 0;
          else if (!lagAt) lagAt = Date.now();
          else if (Date.now() - lagAt > 1000) return slow++ ? stop() : over(true);   // 先重開一次丟掉積著的，又慢就回主要直播
          next = blob; draw();
        }).then(function () { over(true); });   // 後端每條連線有時間上限，正常結束就由 tick 再開一條，期間停在最後一格
      }).catch(function () { over(false); });
    }
    function caughtUp(now) {
      if (!sent || now - sent > LIMIT) return true;   // 只打開面板、沒送過按鍵：不必等
      var v = video(), since = now - sent - settle;
      if (!v || v.paused || v.ended) return since > SLOW * 4;   // 觀眾自己暫停的：沒有「追上」可等
      var at = off === null ? null : playedTo(v);
      return at === null ? since > BLIND : at >= sent - off + settle + SLOW;
    }
    function tick() {
      var now = Date.now();
      if (!k.can() || shown && !canvas.isConnected) return stop();
      if ((!panel || now - acted > IDLE) && (shown ? caughtUp(now) : now - acted > STALL * 2)) return stop();
      if ((conn || shown) && now - frameAt > STALL) return stop();
      if (!conn && now - tryAt > RETRY) connect();
    }
    function touch(ms) {   // 有操作。送出按鍵時才給 ms：機上盒多久才反應完
      acted = Date.now();
      if (ms !== undefined) { sent = acted; settle = ms; }
      if (want || !k.url() || !k.can() || !window.createImageBitmap || !window.ReadableStream) return;
      want = true; best = Infinity; slow = barsAt = 0;
      timer = setInterval(tick, 250);
      connect();
    }
    back.onclick = function (e) { e.stopPropagation(); stop(); };
    document.addEventListener("volumechange", function (e) { if (muted && e.target === video() && !e.target.muted) muted = false; }, true);   // 觀眾自己開了聲音：切回時不再動它
    document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); });
    document.addEventListener("tv-remote:clip", stop);   // 要打開剪片段工作區
    addEventListener("pagehide", stop);
    return { touch: touch, stop: stop, panel: function (on) { panel = on; if (on) touch(); }, get on() { return shown; } };
  };
})();
