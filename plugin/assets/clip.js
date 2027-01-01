/* 剪片段的工作區：蓋滿整個視窗，邊看邊設開頭與結尾；由 rec.js 呼叫 window.__tvClip(共用工具) 建立。
   時間都是主機時間（Unix 秒）。畫面平常是單張圖，按播放才載入影片，手機上找時間才不會一直下載。 */
window.__tvClip = function (k) {
  "use strict";
  Object.assign(k.english, {
    "剪片段": "Clip", "關閉": "Close", "播放": "Play", "暫停": "Pause", "音量": "Volume", "靜音": "Mute", "取消靜音": "Unmute", "目前": "Now at", "目前時間": "Current position", "設為開始": "Set start", "設為結束": "Set end",
    "整天": "All day", "1 小時": "1 hour", "10 分鐘": "10 min", "1 分鐘": "1 min", "5 分鐘": "5 min", "30 分鐘": "30 min", "選取範圍": "Selection", "時間軸範圍": "Timeline range", "長度": "Length", "開頭": "Start", "結尾": "End",
    "預覽選取範圍": "Preview selection", "停止預覽": "Stop preview", "剪下來": "Save clip", "移動 {0} 秒": "Move {0} seconds", "開始{0} 秒": "Start {0} s", "結束{0} 秒": "End {0} s", "{0} 秒": "{0} s",
    "時間以主機時間為準，實際內容請看畫面。": "Times follow the recorder's clock; check the picture for the exact moment. ", "約 {0}。": "About {0}. ",
    "{0} 沒有畫面，會直接跳過。": "No picture {0}; the clip skips it. ", "{0} 等 {1} 段沒有畫面，會直接跳過。": "No picture {0} and more ({1} gaps); the clip skips them. ",
    "這個時間沒有畫面": "No picture at this time", "畫面沒有載入，請再試一次": "The picture did not load. Try again", "這個瀏覽器不能預覽，仍然可以剪下來": "This browser cannot preview. You can still save the clip",
    "時間請輸入像 23:04:15、23:04 或 230415": "Enter a time like 23:04:15, 23:04 or 230415", "結束要在開始之後，至少 5 秒": "The end must be at least 5 seconds after the start",
    "片段最長 3 小時": "A clip can be 3 hours at most", "最晚只能到 {0}": "The latest is {0}", "這個時間還在開始之前，請先移到後面": "This is before the start. Move further on first"
  });
  const { t, now, two, hm, day, span, clamp, gb, put } = k, S = k.state;
  const MIN = 5, MAX = 10800, ZOOM = [[0, "整天"], [3600, "1 小時"], [600, "10 分鐘"], [-1, "選取範圍"]], LENGTHS = [[60, "1 分鐘"], [300, "5 分鐘"], [600, "10 分鐘"], [1800, "30 分鐘"], [3600, "1 小時"]];
  const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 14400, 21600];
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, PLAY = svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'), PAUSE = svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>');
  const speaker = d => svg('<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z" fill="currentColor"/>' + d), LOUD = speaker('<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>'), SOFT = speaker('<path d="M15.5 9a4.2 4.2 0 0 1 0 6"/>'), SILENT = speaker('<path d="M16 9.5l5 5M21 9.5l-5 5"/>');
  const by = (n, label) => `<button type="button" data-by="${n}" aria-label="${t(label, (n < 0 ? "−" : "+") + Math.abs(n))}">${(n < 0 ? "−" : "+") + Math.abs(n)}</button>`;
  const field = (id, label, aria) => `<label for="kc-${id}">${t(label)}<span class="kr-dim" id="kc-${id}Day"></span></label><input class="kc-clock" id="kc-${id}" inputmode="numeric" maxlength="8" autocomplete="off" aria-label="${t(aria)}">`;
  const row = (id, label, move) => `<div class="kc-row" data-edge="${id}">${field(id, label, label + "時間")}<div class="kc-by" role="group">${[-10, -1, 1, 10].map(n => by(n, move)).join("")}</div></div>`;

  const D = document.createElement("dialog"); D.className = "kc"; D.tabIndex = -1; D.setAttribute("aria-label", t("剪片段"));
  D.innerHTML = `
    <header class="kc-head"><h2>${t("剪片段")}</h2><button type="button" class="kc-x" id="kc-x" aria-label="${t("關閉")}">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button></header>
    <div class="kc-stage" id="kc-stage"><img id="kc-img" alt="" hidden><p id="kc-none"></p><i class="kc-spin" aria-hidden="true"></i></div>
    <div class="kc-ctrl">
      <div class="kc-move">${by(-10, "移動 {0} 秒")}${by(-1, "移動 {0} 秒")}<button type="button" class="kc-play" id="kc-play"></button>${by(1, "移動 {0} 秒")}${by(10, "移動 {0} 秒")}</div>
      <div class="kc-vol" id="kc-vol"><button type="button" id="kc-mute"></button><input type="range" id="kc-level" min="0" max="100" step="5" aria-label="${t("音量")}"></div>
      <div class="kc-at">${field("at", "目前", "目前時間")}</div>
      <div class="kc-marks"><button type="button" id="kc-in">${t("設為開始")}<kbd>I</kbd></button><button type="button" id="kc-out">${t("設為結束")}<kbd>O</kbd></button></div>
    </div>
    <div class="kc-time">
      <div class="kc-zoom" role="group" aria-label="${t("時間軸範圍")}">${ZOOM.map(([n, s]) => `<button type="button" data-zoom="${n}">${t(s)}</button>`).join("")}</div>
      <div class="kc-lane"><b id="kc-len"></b></div>
      <div class="kc-track" id="kc-track"><div class="kc-film" id="kc-film"></div><div class="kc-gaps" id="kc-gaps"></div><div class="kc-off" id="kc-offL"></div><div class="kc-off" id="kc-offR"></div><div class="kc-sel" id="kc-sel"></div></div>
      <div class="kc-grip kc-gripL" id="kc-gripL" role="slider" tabindex="0" aria-label="${t("開頭")}"></div><div class="kc-grip kc-gripR" id="kc-gripR" role="slider" tabindex="0" aria-label="${t("結尾")}"></div>
      <div class="kc-ruler" id="kc-ruler"></div><div class="kc-head-line" id="kc-line"></div>
      <div class="kc-map" id="kc-map"><div id="kc-mapIn"></div></div>
    </div>
    <form class="kc-side" id="kc-side" novalidate>
      ${row("start", "開始", "開始{0} 秒")}${row("end", "結束", "結束{0} 秒")}
      <div class="kc-lens" role="group" aria-label="${t("長度")}"><span>${t("長度")}</span>${LENGTHS.map(([n, s]) => `<button type="button" data-len="${n}">${t(s)}</button>`).join("")}</div>
      <div class="kc-name"><label for="kc-title">${t("名稱")}</label><input class="kc-text" id="kc-title" maxlength="60" autocomplete="off" placeholder="${t("留空就用頻道名稱")}"></div>
      <p class="kr-dim" id="kc-sum"></p>
    </form>
    <div class="kc-foot"><p class="kr-msg" id="kc-msg" role="alert"></p><div><button type="button" id="kc-test">${t("預覽選取範圍")}</button><button type="submit" form="kc-side" class="kc-main" id="kc-go">${t("剪下來")}</button></div></div>`;
  k.root.append(D);

  const $ = id => D.querySelector("#kc-" + id);
  const C = { start: null, end: 0, len: 60, fixed: false }, view = { a: 0, span: 600 };   // fixed＝結尾是使用者指定的，另外設開頭時不跟著動
  let at = 0, stopAt = 0, V = null, dragging = false, muted = false, raf = 0;
  const first = () => Math.ceil(S().clip.from), last = () => Math.floor(S().clip.to * 10) / 10;
  const hms = s => { s = Math.floor(s + .001); return hm(s) + ":" + two(((s % 60) + 60) % 60); };
  const spanS = s => { s = Math.round(s); const m = Math.floor(s / 60), r = s % 60; return [m && span(m), (r || !m) && t("{0} 秒", r)].filter(Boolean).join(" "); };
  const gapAt = s => S().clip.gaps.find(([a, b]) => s > a + .1 && s < b - .1);
  const say = s => put($("msg"), s || "");

  /* ---------- 選取範圍 ---------- */
  function setEdge(edge, v) {   // 直接移動一邊，另一邊不動
    if (edge === "start") { C.start = clamp(v, Math.max(first(), C.end - MAX), C.end - MIN); at = C.start; }
    else { C.end = clamp(v, C.start + MIN, Math.min(last(), C.start + MAX)); C.fixed = true; at = C.end; }
    C.len = C.end - C.start;
  }
  function setStart(v) {   // 重新決定開頭：還沒指定結尾，或原本的結尾已經不合理，就維持原來的長度
    C.start = clamp(v, first(), last() - MIN);
    const n = C.end - C.start;
    if (!C.fixed || n < MIN || n > MAX) { C.fixed = false; C.end = Math.min(C.start + C.len, last()); }
    at = C.start;
  }
  function setLength(n) { C.len = n; C.end = C.start + n; C.fixed = false; if (C.end > last()) { C.end = last(); C.start = Math.max(first(), C.end - n); } }
  function markEnd() {
    if (at < C.start + MIN) return say(t(at <= C.start ? "這個時間還在開始之前，請先移到後面" : "結束要在開始之後，至少 5 秒"));
    if (at > C.start + MAX) return say(t("片段最長 3 小時"));
    pause(); setEdge("end", at); say(); draw();
  }
  function markStart() { pause(); setStart(at); say(); draw(); }

  /* ---------- 畫面：單張圖 ---------- */
  let want = "", shown = "", loading = null;
  async function still() {   // 一次只抓一張；拖曳途中只抓最新的位置
    want = at.toFixed(1);
    if (loading || want === shown) return;
    const key = want; let url = "", bad = "";
    loading = setTimeout(() => D.classList.add("kc-wait"), 250);
    try {
      const r = gapAt(+key) ? { status: 404 } : await fetch(`${k.api}/clip/frame?t=${key}`);
      if (r.status === 401) { k.expired(); bad = "登入已過期，請重新登入"; } else if (r.ok) url = URL.createObjectURL(await r.blob()); else bad = r.status === 404 ? "這個時間沒有畫面" : "畫面沒有載入，請再試一次";
    } catch (e) { bad = "畫面沒有載入，請再試一次"; }
    clearTimeout(loading); loading = null; D.classList.remove("kc-wait");
    URL.revokeObjectURL($("img").src); shown = bad && bad !== "這個時間沒有畫面" ? "" : key;
    $("img").hidden = !url; if (url) $("img").src = url; else $("img").removeAttribute("src");
    $("img").alt = hms(+key); put($("none"), t(bad));
    if (D.open && want !== key) still();
  }

  /* ---------- 畫面：影片 ---------- */
  const wall = m => { let p = V.map[0]; for (const x of V.map) if (m >= x[2]) p = x; return p[0] + Math.min(m - p[2], p[1]); };
  const media = w => { for (const [a, n, m] of V.map) if (w < a + n) return m + Math.max(0, w - a); const p = V.map[V.map.length - 1]; return p[2] + p[1]; };
  const playing = () => !!V && (V.starting || !V.el.paused);
  function drop() {
    if (!V) return;
    const p = V; V = null; D.classList.remove("kc-live", "kc-wait");
    if (p.player) p.player.dispose(); else { p.el.pause(); p.el.removeAttribute("src"); p.el.load(); p.el.remove(); }
  }
  function muteLive(on) {   // 開著工作區時直播先靜音，關閉後恢復；不要讓 Owncast 把靜音記成觀眾的音量
    const v = document.querySelector("#player video"), volume = localStorage.getItem("owncast_volume");
    if (!v || on && v.muted) return false;
    v.muted = on;
    setTimeout(() => { if (volume === null) localStorage.removeItem("owncast_volume"); else localStorage.setItem("owncast_volume", volume); }, 500);
    return true;
  }
  /* 預覽的音量：只有電腦版看得到（client.css），只改這裡的影片，不碰直播 */
  const VOLUME = "tv-remote:clip-volume", adjustable = () => $("vol").offsetWidth > 0;
  let level = 1, loud = 1;   // level＝現在的音量，0 是靜音；loud＝取消靜音後要回到的音量
  function readSound() {   // 沒調過就跟直播的音量一樣
    const v = document.querySelector("#player video"); level = loud = v && v.volume || 1;
    try { const [a, b] = JSON.parse(localStorage.getItem(VOLUME)); if (a >= 0 && a <= 1 && b > 0 && b <= 1) { level = +a; loud = +b; } } catch (e) { /* 沒存過或不能讀 */ }
  }
  function setSound() { if (V && adjustable()) { V.el.volume = level; V.el.muted = !level; } }
  function drawSound() {
    const n = Math.round(level * 100), b = $("mute"), r = $("level");
    b.innerHTML = !n ? SILENT : n < 50 ? SOFT : LOUD; b.setAttribute("aria-label", t(n ? "靜音" : "取消靜音"));
    r.value = n; r.style.setProperty("--b", n + "%"); r.setAttribute("aria-valuetext", n ? n + "%" : t("靜音"));
  }
  function keepSound(v) { level = v; setSound(); drawSound(); try { localStorage.setItem(VOLUME, JSON.stringify([level, loud])); } catch (e) { /* 不能存就只用這一次 */ } }
  $("level").oninput = e => keepSound(e.target.value / 100);
  $("level").onchange = () => { if (level) { loud = level; keepSound(level); } };   // 放開才算數，一路拖到 0 也能回到拖之前的音量
  $("level").onpointerup = () => D.focus({ preventScroll: true });   // 滑鼠調完，方向鍵還給移動時間
  $("mute").onclick = () => { if (level) loud = level; keepSound(level ? 0 : loud); };
  { const v = document.createElement("video"); v.volume = .5; setTimeout(() => { $("vol").hidden = v.volume !== .5; }); }   // iOS 不讓網頁改音量，接了滑鼠的 iPad 也一樣

  async function load(until) {   // 載入目前位置前後的影片；一次最多半小時，播完再接下一段
    drop();
    const b = Math.min(last(), Math.max(at + 1800, until || 0)), a = Math.max(first(), Math.min(at - 15, b - MIN - 1), b - MAX);
    const url = `${k.api}/clip/list.m3u8?start=${a.toFixed(1)}&end=${b.toFixed(1)}`, type = "application/vnd.apple.mpegurl", el = document.createElement("video");
    const live = document.querySelector("#player .video-js"), Player = live && live.player && live.player.constructor || window.videojs, native = !Player && el.canPlayType(type);
    if (!native && !Player) throw new Error("這個瀏覽器不能預覽，仍然可以剪下來");
    const sound = document.querySelector("#player video"), me = V = { el, map: null, to: b, starting: true };
    el.playsInline = true; el.className = "video-js"; if (sound && sound.volume) el.volume = sound.volume; $("stage").prepend(el); D.classList.add("kc-wait");
    const fail = s => { if (V !== me) return; drop(); say(t(s)); draw(); };
    el.onerror = () => fail("這個瀏覽器不能預覽，仍然可以剪下來");
    el.onplaying = el.onseeked = () => { if (V === me && !el.seeking && el.readyState > 1) { D.classList.add("kc-live"); D.classList.remove("kc-wait"); shown = ""; } };
    el.onwaiting = () => D.classList.add("kc-wait");
    el.onplay = el.onpause = () => drawPlay();
    el.onended = () => { if (V !== me) return; at = Math.min(wall(el.duration || 1e9), last()); if (!stopAt && last() - me.to > 6) { at = me.to; play(); } else { stopAt = 0; draw(); } };
    const r = await fetch(url), text = await r.text();
    if (V !== me) return null;
    if (r.status === 401) { k.expired(); throw new Error("登入已過期，請重新登入"); }
    if (!r.ok) { let m = ""; try { m = JSON.parse(text).error; } catch (e) { /* 不是 JSON */ } throw new Error(m || "畫面沒有載入，請再試一次"); }
    let m = 0; me.map = /# map (.*)/.exec(text)[1].split(" ").map(x => { const [w, n] = x.split("+").map(Number), p = [w, n, m]; m += n; return p; });
    const ready = new Promise(ok => { el.onloadedmetadata = ok; });
    if (native) el.src = url; else { me.player = new Player(el, { controls: false, fill: true, userActions: { click: false, doubleClick: false } }, () => {}); me.player.src({ src: url, type }); }
    await ready; setSound();   // video.js 載入時會把音量設回 1
    return V === me ? me : null;
  }
  async function play(until) {
    say(); stopAt = until || 0;
    const g = gapAt(at); if (g) at = g[1] + .1;
    if (at > last() - 1) at = Math.max(first(), last() - 10);
    try {
      let v = V && V.map && at >= V.map[0][0] - .1 && at < V.to - 1 && (until || 0) <= V.to + .2 ? V : null;
      drawPlay();
      if (!v) { const p = load(until); drawPlay(); v = await p; if (!v) return; }
      if (Math.abs(v.el.currentTime - media(at)) > .05) v.el.currentTime = media(at);
      v.starting = true; await v.el.play(); v.starting = false;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    } catch (e) {
      if (e.name === "AbortError") { if (V) V.starting = false; return drawPlay(); }
      const m = e instanceof TypeError ? t("沒有送出，請檢查網路後再試一次") : e instanceof DOMException ? t("這個瀏覽器不能預覽，仍然可以剪下來") : k.fromServer(e.message);
      stopAt = 0; drop(); say(m); draw();
    }
    drawPlay();
  }
  function pause() { stopAt = 0; if (!V) return; if (!V.map || V.starting && V.el.paused) drop(); else { V.starting = false; V.el.pause(); } drawPlay(); }
  function tick() {
    if (!V || !V.map || V.el.paused) return;
    if (!V.el.seeking) {
      at = clamp(wall(V.el.currentTime), first(), last());
      if (stopAt && at >= stopAt - .03) { at = stopAt; pause(); draw(); return; }
      if (at > view.a + view.span) { view.a = at - view.span * .1; draw(); } else drawAt();
    }
    raf = requestAnimationFrame(tick);
  }
  function seek(v, keep) {   // 移到某個時間；正在播就接著播
    at = clamp(v, first(), last()); if (!keep) stopAt = 0; say();
    if (playing()) { if (V.map && at >= V.map[0][0] && at < V.to - 1 && !gapAt(at)) V.el.currentTime = media(at); else play(); }
    else {
      const m = V && V.map && at >= V.map[0][0] && at < V.to && !gapAt(at) ? media(at) : -1, b = V && V.el.buffered;
      let has = false; for (let i = 0; b && m >= 0 && i < b.length; i++) has = has || m >= b.start(i) && m < b.end(i) - .1;
      if (has) V.el.currentTime = m; else D.classList.remove("kc-live");
    }
    draw();
  }

  /* ---------- 時間軸 ---------- */
  const track = $("track"), width = () => track.clientWidth || 1, X = s => (s - view.a) / view.span * width(), T = x => view.a + x / width() * view.span;
  const round = s => view.span / width() > .5 ? Math.round(s) : Math.round(s * 10) / 10;
  function fit() { const all = last() - first(); view.span = clamp(view.span, Math.min(30, all), all); view.a = clamp(view.a, first(), last() - view.span); }
  function zoom(n, center) {   // 0＝整天，-1＝選取範圍
    if (n === -1) { const pad = Math.max(3, (C.end - C.start) * .12); view.span = C.end - C.start + 2 * pad; view.a = C.start - pad; }
    else { view.span = n || 1e9; fit(); view.a = center - view.span / 2; }
    draw();
  }
  const place = (el, a, b) => { const l = clamp(X(a), 0, width()), r = clamp(X(b), 0, width()); el.style.left = l + "px"; el.style.width = Math.max(0, r - l) + "px"; };
  const thumbs = new Map(); let thumbTimer, thumbStop = null, filmKey = "";
  function drawFilm() {   // 沿時間軸的縮圖：停下來才抓，一次一張，抓過的留在記憶體
    const w = width(), step = STEPS.find(n => n / view.span * w >= 96) || 21600, off = S().utc_offset, slots = [];
    for (let s = Math.floor((view.a + off) / step) * step - off; s < view.a + view.span; s += step) slots.push(s);
    $("film").replaceChildren(...slots.map(s => { const i = document.createElement("i"); i.style.left = X(s) + "px"; i.style.width = step / view.span * w + "px"; if (thumbs.has(s)) i.style.backgroundImage = `url(${thumbs.get(s)})`; return i; }));
    const key = slots.join(); if (key === filmKey) return; filmKey = key;
    clearTimeout(thumbTimer); if (thumbStop) thumbStop.abort();
    thumbTimer = setTimeout(async () => {
      const stop = thumbStop = new AbortController();
      for (const s of slots) {
        const p = Math.max(s, first() + 1); if (thumbs.has(s) || gapAt(p) || p > last() - 1) continue;
        try {
          const r = await fetch(`${k.api}/clip/frame?t=${p}&w=256`, { signal: stop.signal }); if (stop.signal.aborted || r.status === 401) return;
          if (!r.ok) continue;
          thumbs.set(s, URL.createObjectURL(await r.blob())); if (thumbs.size > 240) { const [old, url] = thumbs.entries().next().value; URL.revokeObjectURL(url); thumbs.delete(old); }
          drawFilm();
        } catch (e) { return; }
      }
    }, 300);
  }
  function drawTime() {
    fit();
    const c = S().clip, w = width(), off = S().utc_offset, a = view.a, b = a + view.span;
    drawFilm();
    $("gaps").replaceChildren(...c.gaps.filter(([x, y]) => y > a && x < b).map(([x, y]) => { const i = document.createElement("i"); place(i, x, y); return i; }));
    place($("offL"), a, C.start); place($("offR"), C.end, b); place($("sel"), C.start, C.end); $("sel").hidden = C.end < a || C.start > b;
    [["gripL", C.start, first(), C.end - MIN], ["gripR", C.end, C.start + MIN, last()]].forEach(([id, v, lo, hi]) => {
      const g = $(id), x = X(v); g.hidden = x < -1 || x > w + 1; g.style.left = x + "px";
      g.setAttribute("aria-valuemin", Math.round(lo)); g.setAttribute("aria-valuemax", Math.round(hi)); g.setAttribute("aria-valuenow", Math.round(v)); g.setAttribute("aria-valuetext", day(v) + " " + hms(v));
    });
    put($("len"), spanS(C.end - C.start)); const half = $("len").offsetWidth / 2 + 2; $("len").style.left = clamp((clamp(X(C.start), 0, w) + clamp(X(C.end), 0, w)) / 2, half, w - half) + "px";
    const step = STEPS.find(n => n / view.span * w >= 76) || 21600, ticks = [];
    for (let s = Math.ceil((a + off) / step) * step - off; s <= b; s += step) { const e = document.createElement("span"), x = X(s); if (x < 18 || x > w - 18) continue; e.textContent = step < 60 ? hms(s) : hm(s); e.style.left = x + "px"; ticks.push(e); }
    $("ruler").replaceChildren(...ticks);
    const all = last() - first(), P = s => (s - first()) / all * 100 + "%", bar = (cls, x, y) => { const i = document.createElement("i"); i.className = cls; i.style.left = P(x); i.style.width = (y - x) / all * 100 + "%"; return i; }, every = all < 7200 ? 900 : all < 21600 ? 3600 : $("mapIn").clientWidth < 600 ? 21600 : 10800, marks = [];
    for (let s = Math.ceil((first() + off) / every) * every - off; s < last(); s += every) { const x = (s - first()) / all; if (x < .03 || x > .97) continue; const e = document.createElement("span"); e.textContent = hm(s); e.style.left = x * 100 + "%"; marks.push(e); }
    $("mapIn").replaceChildren(...c.gaps.map(([x, y]) => bar("kc-gap", x, y)), ...marks, bar("kc-win", a, b), bar("kc-pick", C.start, C.end));
    D.querySelectorAll("[data-zoom]").forEach(z => { const n = +z.dataset.zoom; z.setAttribute("aria-pressed", String(n > 0 ? Math.abs(view.span - n) < 1 : !n && view.span > all - 1)); });
  }
  function drawAt() {
    const x = X(at); $("line").hidden = x < -1 || x > width() + 1; $("line").style.left = x + "px";
    if (!$("at").dataset.dirty) $("at").value = hms(at); put($("atDay"), day(at));
  }
  function drawPlay() {
    const on = playing(), b = $("play"); if (b.dataset.on === String(on) && b.firstChild) return; b.dataset.on = on; b.innerHTML = on ? PAUSE : PLAY; b.setAttribute("aria-label", t(on ? "暫停" : "播放"));
    put($("test"), t(on && stopAt ? "停止預覽" : "預覽選取範圍"));
  }
  function draw() {
    if (!D.open || !S() || !S().clip) return;
    if (C.start < first()) setStart(first());   // 開著的期間，最舊的被清掉了
    at = clamp(at, first(), last());
    if (!$("start").dataset.dirty) $("start").value = hms(C.start); if (!$("end").dataset.dirty) $("end").value = hms(C.end);
    put($("startDay"), day(C.start)); put($("endDay"), day(C.end));
    D.querySelectorAll("[data-len]").forEach(b => b.setAttribute("aria-pressed", String(Math.abs(C.end - C.start - b.dataset.len) < .5)));
    const c = S().clip, over = (a, b) => Math.max(0, Math.min(b, C.end) - Math.max(a, C.start));
    const bytes = c.sizes.reduce((n, [a, size]) => { const lo = Math.max(a, c.from), hi = Math.min(a + 600, c.to); return n + size * over(lo, hi) / Math.max(1, hi - lo); }, 0);
    const gaps = c.gaps.filter(([a, b]) => over(a, b) > 0), names = gaps.slice(0, 2).map(([a, b]) => hms(a) + "–" + hms(b)).join(k.en ? ", " : "、");
    put($("sum"), t("約 {0}。", bytes < 1e8 ? Math.max(1, Math.round(bytes / 1e6)) + " MB" : gb(bytes)) + t("時間以主機時間為準，實際內容請看畫面。") + (gaps.length ? t(gaps.length > 2 ? "{0} 等 {1} 段沒有畫面，會直接跳過。" : "{0} 沒有畫面，會直接跳過。", names, gaps.length) : ""));
    $("go").disabled = k.busy(); $("play").dataset.on = ""; drawPlay(); drawTime(); drawAt();
    if (!playing() && !D.classList.contains("kc-live")) still();
  }

  /* 拖曳：把手改範圍、尺規移動目前位置、時間軸左右平移、兩指縮放、下面整天那條跳過去 */
  function drag(el, begin) {
    el.addEventListener("pointerdown", e => {
      if (e.button) return;
      const move = begin(e); if (!move) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId); dragging = true; const was = { ...C }; let x = e.clientX, timer;
      const step = () => move(x), on = v => { if (v.pointerId === e.pointerId) { x = v.clientX; step(); } };
      const off = v => { if (v.pointerId !== e.pointerId) return; clearInterval(timer); dragging = false; D.removeEventListener("pointerdown", second, true); ["pointermove", "pointerup", "pointercancel"].forEach((n, i) => el.removeEventListener(n, i ? off : on)); if (v.type === "pointerup") move(v.clientX, true); draw(); };
      const second = v => { if (v.pointerId !== e.pointerId) { off({ pointerId: e.pointerId }); Object.assign(C, was); draw(); } };   // 兩指縮放時有一指剛好按在把手上：還原，不要改到範圍
      D.addEventListener("pointerdown", second, true); ["pointermove", "pointerup", "pointercancel"].forEach((n, i) => el.addEventListener(n, i ? off : on)); timer = setInterval(() => { const r = track.getBoundingClientRect(); if (el !== $("map") && (x < r.left - 4 || x > r.right + 4)) step(); }, 50);
    });
  }
  const edgePan = x => { const r = track.getBoundingClientRect(), over = x < r.left ? x - r.left : x > r.right ? x - r.right : 0; if (over) { view.a += clamp(over / 60, -1, 1) * view.span * .03; fit(); } return clamp(x - r.left, 0, r.width); };   // 拖到邊緣就捲動
  ["start", "end"].forEach(edge => {
    const g = $(edge === "start" ? "gripL" : "gripR");
    drag(g, e => { pause(); D.classList.remove("kc-live"); g.focus({ preventScroll: true }); const from = e.clientX - track.getBoundingClientRect().left - X(C[edge]); let moved = false; const x0 = e.clientX; return (x, up) => { moved = moved || Math.abs(x - x0) > 2; if (moved && !up) { setEdge(edge, round(T(edgePan(x - from)))); say(); draw(); } }; });
    g.addEventListener("keydown", e => { const n = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key]; if (!n) return; e.preventDefault(); e.stopPropagation(); nudge(edge, n * (e.shiftKey ? 10 : 1)); });
  });
  drag($("ruler"), e => { const f = x => seek(round(T(edgePan(x)))); f(e.clientX); return (x, up) => { if (!up) f(x); }; });
  drag($("map"), e => { const f = x => { const r = $("mapIn").getBoundingClientRect(), s = first() + clamp((x - r.left) / r.width, 0, 1) * (last() - first()); if (view.span > 3600.5) view.span = 3600; view.a = s - view.span / 2; fit(); seek(Math.round(s)); }; f(e.clientX); return (x, up) => { if (!up) f(x); }; });
  const fingers = new Map(); let pan = null;
  const grab = () => { const [p, q] = [...fingers.values()], r = track.getBoundingClientRect(); pan = { x: q ? (p + q) / 2 : p, d: q ? Math.max(20, Math.abs(p - q)) : 0, a: view.a, span: view.span, left: r.left, moved: !!q || !!pan && pan.moved }; };
  track.addEventListener("pointerdown", e => { if (e.button) return; if (!fingers.size) pan = null; fingers.set(e.pointerId, e.clientX); track.setPointerCapture(e.pointerId); if (fingers.size < 3) grab(); });
  track.addEventListener("pointermove", e => {
    if (!fingers.has(e.pointerId) || fingers.size > 2) return; fingers.set(e.pointerId, e.clientX);
    const [p, q] = [...fingers.values()], x = q ? (p + q) / 2 : p;
    if (!pan.moved && Math.abs(x - pan.x) < 6) return; pan.moved = true;
    if (q) { view.span = pan.span * pan.d / Math.max(20, Math.abs(p - q)); const all = last() - first(); view.span = clamp(view.span, Math.min(30, all), all); }
    view.a = pan.a + (pan.x - pan.left) / width() * pan.span - (x - pan.left) / width() * view.span; drawTime(); drawAt();
  });
  const lift = e => { if (!fingers.delete(e.pointerId)) return; if (fingers.size) return grab(); if (e.type === "pointerup" && !pan.moved) seek(round(T(e.clientX - pan.left))); };
  track.addEventListener("pointerup", lift); track.addEventListener("pointercancel", lift);
  D.querySelector(".kc-time").addEventListener("wheel", e => {
    e.preventDefault(); const x = clamp(e.clientX - track.getBoundingClientRect().left, 0, width()), px = e.deltaMode ? 30 : 1;
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) view.a += (e.deltaX || e.deltaY) * px / width() * view.span;
    else { const c = T(x), all = last() - first(); view.span = clamp(view.span * Math.exp(clamp(e.deltaY * px, -200, 200) * .0025), Math.min(30, all), all); view.a = c - x / width() * view.span; }
    drawTime(); drawAt();
  }, { passive: false });

  /* ---------- 輸入 ---------- */
  function parse(s) {   // 23:04:15、230415，沒有秒就是 0 秒
    const v = s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[：.\s]/g, ":").trim(), m = /^(\d{1,2}):?(\d\d):?(\d\d)$/.exec(v);
    if (m) return +m[1] <= 24 && +m[2] < 60 && +m[3] < 60 ? m[1] % 24 * 3600 + m[2] * 60 + +m[3] : null;
    const p = k.parse(s); return p && p[0] * 3600 + p[1] * 60;
  }
  const recent = v => { let s = k.midnight(last()) + v; if (s > last() + 120) s -= 86400; return s; };   // 最近一次出現這個時刻，自動跨日
  const outside = s => s > last() ? t("最晚只能到 {0}", hms(last())) : s < first() ? t("最早只能從 {0} 開始", day(first()) + " " + hms(first())) : "";
  const FIELDS = {
    at: v => { const s = recent(v), bad = outside(s); if (bad) return bad; if (view.span > 3600.5) view.span = 3600; if (s < view.a || s > view.a + view.span || view.span === 3600) view.a = s - view.span / 2; seek(s); },
    start: v => { const s = recent(v); if (s > last() - MIN) return t("最晚只能到 {0}", hms(last() - MIN)); const bad = outside(s); if (bad) return bad; pause(); setStart(s); reveal(); },
    end: v => {
      let s = k.midnight(C.start) + v; if (s <= C.start) s += 86400; const n = s - C.start;
      if (n > 43200 || n < MIN) return t("結束要在開始之後，至少 5 秒"); if (n > MAX) return t("片段最長 3 小時"); const bad = outside(s); if (bad) return bad; pause(); setEdge("end", s); reveal();
    }
  };
  function reveal() { D.classList.remove("kc-live"); if (C.start < view.a || C.end > view.a + view.span) zoom(-1); }
  function typed(id) {
    const f = $(id); if (!f.dataset.dirty) return true;
    delete f.dataset.dirty; const v = parse(f.value), bad = v === null ? t("時間請輸入像 23:04:15、23:04 或 230415") : FIELDS[id](v); draw(); say(bad); return !bad;
  }
  Object.keys(FIELDS).forEach(id => {
    const f = $(id); f.oninput = () => { f.dataset.dirty = "1"; }; f.onfocus = () => { if (id === "at") pause(); f.select(); }; f.onblur = () => typed(id);
    f.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); if (typed(id)) D.focus({ preventScroll: true }); else f.select(); } };
  });
  function nudge(edge, n) { pause(); D.classList.remove("kc-live"); setEdge(edge, C[edge] + n); say(); if (at < view.a || at > view.a + view.span) view.a = at - view.span / 2; draw(); }
  const toggle = () => playing() ? (pause(), draw()) : play();
  const test = () => { if (playing() && stopAt) { pause(); return draw(); } if (!typed("start") || !typed("end")) return; at = C.start; reveal(); play(C.end); };
  D.querySelector(".kc-move").onclick = e => { const b = e.target.closest("[data-by]"); if (b) seek(at + +b.dataset.by); };
  D.querySelectorAll(".kc-row").forEach(r => { r.onclick = e => { const b = e.target.closest("[data-by]"); if (b) nudge(r.dataset.edge, +b.dataset.by); }; });
  D.querySelector(".kc-lens").onclick = e => { const b = e.target.closest("[data-len]"); if (!b) return; pause(); setLength(+b.dataset.len); say(); reveal(); draw(); };
  D.querySelector(".kc-zoom").onclick = e => { const b = e.target.closest("[data-zoom]"); if (b) zoom(+b.dataset.zoom, at); };
  $("play").onclick = toggle; $("in").onclick = markStart; $("out").onclick = markEnd; $("test").onclick = test;
  $("stage").onclick = toggle;
  $("side").onsubmit = async e => {
    e.preventDefault(); if (!typed("start") || !typed("end")) return; pause();
    if (await k.post("clip/new", { start: C.start, end: C.end, title: $("title").value }, $("msg"))) { $("title").value = ""; C.start = null; C.len = 60; C.fixed = false; hide(); k.done(); }
  };
  const onKey = e => {
    e.stopPropagation();   // 電視頁和 Owncast 自己的快速鍵不可一起動作
    if (e.target.closest && e.target.closest("input") && (e.target.type !== "range" || /^(Arrow|Page|Home|End)/.test(e.key)) || e.ctrlKey || e.metaKey || e.altKey) return;
    const on = e.target.closest("button"); if (on && (e.key === "Enter" || e.key === " " && on.matches(":focus-visible") && !on.dataset.mouse)) return;
    const act = { " ": toggle, k: toggle, ArrowLeft: () => seek(at - (e.shiftKey ? 10 : 1)), ArrowRight: () => seek(at + (e.shiftKey ? 10 : 1)), i: markStart, "[": markStart, o: markEnd, "]": markEnd, p: test,
      Home: () => seek(C.start), End: () => seek(C.end), "+": () => zoom(view.span / 2, at), "=": () => zoom(view.span / 2, at), "-": () => zoom(Math.min(view.span * 2, 1e6), at) }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (act) { e.preventDefault(); if (!e.repeat || /Arrow|[-+=]/.test(e.key)) act(); }
  };
  D.addEventListener("keydown", onKey);
  document.addEventListener("keydown", e => { if (D.open && !D.contains(e.target) && e.key !== "Escape" && e.key !== "Tab") onKey(e); }, true);   // 點過空白處後焦點會跑到外面
  D.addEventListener("keyup", e => { if (e.key === " " && !e.target.closest("input") && e.target.dataset.mouse) e.preventDefault(); });
  D.addEventListener("pointerdown", e => { const b = e.target.closest("button"); if (b) b.dataset.mouse = "1"; });   // 用滑鼠按過的按鈕，空白鍵仍然是播放
  D.addEventListener("focusout", e => { if (e.target.dataset) delete e.target.dataset.mouse; });
  ["click", "touchstart", "touchmove", "touchend"].forEach(n => D.addEventListener(n, e => e.stopPropagation(), { passive: true }));   // 不可觸發直滑換台
  D.addEventListener("cancel", e => { e.preventDefault(); close(); });
  $("x").onclick = close;
  new ResizeObserver(() => { if (D.open) draw(); }).observe(D);

  function hide() { if (!D.open) return; drop(); stopAt = 0; clearTimeout(thumbTimer); if (thumbStop) thumbStop.abort(); filmKey = ""; if (muted) muteLive(false); muted = false; D.close(); }
  function close() { hide(); k.close(); }
  return {
    get open() { return D.open; }, draw: () => { if (!dragging) draw(); }, hide,
    say,
    show() {
      if (D.open) return;
      if (C.start === null || C.start < first()) { C.start = last() - C.len; C.end = last(); setLength(C.len); at = C.start; view.span = 600; view.a = last(); }
      shown = ""; D.showModal(); muted = muteLive(true); readSound(); drawSound(); say(); draw(); $("play").focus({ preventScroll: true });
    }
  };
};
