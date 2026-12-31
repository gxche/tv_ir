/* 錄影面板，放在觀看頁的抽屜裡；由 client.js 呼叫 window.__tvRec(容器, 設定) 建立 */
window.__tvRec = function (box, ctx) {
  "use strict";
  const EN = ctx.en;
  const ENGLISH = {   // 以中文原文為鍵，服務端回傳的錯誤也從這裡查
    "現在錄": "Record now", "預約": "Schedule", "清單": "List", "讀取中": "Loading", "名稱": "Name", "留空就用頻道名稱": "Leave blank to use the channel name",
    "開始": "Start", "結束": "End", "現在": "Now", "開始時間": "Start time", "結束時間": "End time", "錄影長度": "Length",
    "開始錄影": "Start recording", "停止並存檔": "Stop and save", "更改結束時間": "Change end time", "頻道": "Channel", "輸入台號或台名": "Channel number or name",
    "日期": "Date", "重複": "Repeat", "預約錄影": "Schedule recording", "已預約": "Scheduled", "已存的錄影": "Saved recordings", "看錄影": "Watch recordings",
    "頻道不明": "Channel unknown", "目前沒有訊號": "No signal", "目前頻道": "Current channel", "要先開機才能錄，或改用預約": "Turn the box on first, or schedule instead",
    "錄影中，{0} 開始，由 {1} 錄影": "Recording since {0}, started by {1}", "{0}前": "{0} ago", "{0}後": "in {0}", "還沒有可回溯的畫面": "Nothing to go back to yet",
    "共 {0}，約 {1} GB。": "{0} total, about {1} GB. ", "錄影中不能從網頁轉台或關機。": "Nobody can change channel or turn off while recording.",
    "已用 {0}。滿 {1} GB 會自動刪除最舊的，在 Jellyfin 按愛心的會保留。": "{0} used. The oldest are deleted after {1} GB. Favourites in Jellyfin are kept.",
    "存檔中": "Saving", "{0} 的預約沒有錄成：{1}": "Scheduled for {0} but not recorded: {1}", "存檔失敗：{0}": "Could not be saved: {0}",
    "錄好的節目會出現在這裡。": "Finished recordings appear here.", "目前沒有預約。": "Nothing scheduled.", "由 {0} 預約": "scheduled by {0}",
    "只錄一次": "Once", "每天": "Every day", "週一到週五": "Weekdays", "每週{0}": "Every {0}", "今天": "Today", "明天": "Tomorrow",
    "找不到這個頻道": "No such channel", "已經過了": "Already past", "隔天，共 {0}": "Next day, {0} total", "共 {0}": "{0} total",
    "約 {0} GB。時間到會自動開機、轉台，正在看的人也會一起換台。": "About {0} GB. The box turns on and changes channel by itself, for everyone watching.",
    "編輯": "Edit", "編輯預約": "Edit schedule", "編輯預約 {0}": "Edit {0}", "儲存變更": "Save changes", "放棄編輯": "Discard", "即將開始": "starting soon",
    "只有預約的人可以編輯": "Only the person who scheduled it can edit it", "預約快開始了，不能再編輯": "It starts soon and can no longer be edited",
    "取消": "Cancel", "確定取消": "Confirm", "取消預約 {0}": "Cancel {0}", "確定取消預約 {0}": "Confirm cancelling {0}",
    "時間請輸入像 22:30 或 2230": "Enter a time like 22:30 or 2230", "單次最長 6 小時，結束時間要在開始之後": "Up to 6 hours, ending after the start",
    "請選擇頻道": "Choose a channel", "開始時間已經過了，請改時間或日期": "The start time has passed. Change the time or date",
    "最早只能從 {0} 開始": "The earliest start is {0}", "最晚只能錄到 {0}": "The latest end is {0}", "最晚只能錄到 {0}，之後有預約錄影": "The latest end is {0}, before the next scheduled recording",
    "登入已過期，請重新登入": "Your sign-in has expired. Please sign in again", "沒有送出，請檢查網路後再試一次": "Not sent. Check your connection and try again",
    "連不上錄影服務，會自動重試": "The recorder is not responding. Retrying", "無法讀取": "Unavailable",
    "已經在錄影了": "Already recording", "目前沒有訊號，無法錄影": "No signal, nothing to record", "目前沒有在錄影": "Nothing is being recorded",
    "硬碟空間不足，請管理員先到 Jellyfin 刪除舊的錄影": "The disk is full. An administrator has to delete old recordings in Jellyfin",
    "只有開始錄影的人或管理員可以操作": "Only the person who started it or an administrator can do this",
    "只有預約的人或管理員可以取消": "Only the person who scheduled it or an administrator can cancel", "找不到這個預約": "This schedule no longer exists",
    "開始時間至少要在兩分鐘後": "The start must be at least two minutes from now", "單次錄影最長 8 小時": "A recording can last 8 hours at most",
    "時間不正確": "Invalid time", "內容格式不正確": "Invalid request", "剪片段": "Clip", "預覽": "Preview", "停止預覽": "Stop preview", "剪下來": "Save clip", "剪輯中，{0}": "Cutting, {0}", "下載": "Download", "下載 {0}": "Download {0}",
    "開頭的畫面，{0}": "Picture at the start, {0}", "結尾的畫面，{0}": "Picture at the end, {0}", "片段長度": "Clip length", "{0} 秒": "{0} s", "開頭往前或往後": "Move the start", "結尾往前或往後": "Move the end",
    "時間以電視畫面上的時鐘為準。": "Times match the clock shown on TV. ", "約 {0}。": "About {0}. ", "{0} 沒有畫面，會直接跳過。": "No picture {0}; the clip skips it. ", "{0} 等 {1} 段沒有畫面，會直接跳過。": "No picture {0} and more ({1} gaps); the clip skips them. ",
    "這個時間沒有畫面": "No picture at this time", "畫面沒有載入，請再試一次": "The picture did not load. Try again", "這個瀏覽器不能預覽，仍然可以剪下來": "This browser cannot preview. You can still save the clip",
    "暫存裡還沒有畫面，開機播出後就能剪。": "Nothing to clip yet. Turn the box on first.", "時間請輸入像 23:04:15、23:04 或 230415": "Enter a time like 23:04:15, 23:04 or 230415",
    "結束要在開始之後，至少 5 秒": "The end must be at least 5 seconds after the start", "片段最長 3 小時": "A clip can be 3 hours at most", "最晚只能到 {0}": "The latest end is {0}", "開頭多 {0} 秒": "starts {0} s early",
    "暫存裡沒有畫面": "Nothing to clip yet", "這段時間沒有畫面": "There is no picture in this period", "已經有幾個片段在剪了，請等它們完成": "Several clips are already being cut. Wait for them to finish",
    "這段時間的畫面剛被清掉，請改晚一點開始": "This part has just been deleted. Choose a later start", "找不到這個片段": "This clip no longer exists",
    "機上盒沒有開機": "the box did not turn on", "遙控器沒有回應": "the remote control did not respond",
    "已經有其他錄影在進行": "another recording was running", "錄影服務當時沒有在執行": "the recorder was not running"
  };
  const t = (s, ...v) => ((EN && ENGLISH[s]) || s).replace(/\{(\d)\}/g, (_, i) => v[i]);
  const fromServer = s => {   // 帶有時間、名稱的錯誤
    if (!EN || !s) return s || "";
    const edge = /^(最早只能從|最晚只能到) (\S+)/.exec(s);
    if (edge) return t(edge[1] === "最晚只能到" ? "最晚只能到 {0}" : "最早只能從 {0} 開始", edge[2]);
    const m = /^和「(.*)」（(.*)）時間重疊$/.exec(s) || /^(\d\d:\d\d) 有預約錄影/.exec(s);
    return !m ? t(s) : m[2] ? `Overlaps with "${m[1].replace("正在錄的節目", "the current recording")}" (${m[2]})` : `A recording is scheduled at ${m[1]}. End before that`;
  };

  const clock = (id, hint, attrs, low, high, label) => `
    <div class="kr-time" id="kr-${id}Row"><label for="kr-${id}Text">${t(label)}<span class="kr-dim" id="kr-${id}Hint"></span></label>
    <input class="kr-clock" id="kr-${id}Text" inputmode="numeric" maxlength="5" autocomplete="off">
    <input type="range" id="kr-${id}" ${attrs} aria-label="${t(hint)}">
    <div class="kr-ends kr-dim"><span id="kr-${id}Min">${low}</span><span id="kr-${id}Max">${high}</span></div></div>`;
  const nudge = id => `<div class="kr-nudge" id="kr-${id}By" role="group" aria-label="${t(id === "cStart" ? "開頭往前或往後" : "結尾往前或往後")}">${[-10, -1, 1, 10].map(n =>
    `<button type="button" data-by="${n}">${t("{0} 秒", (n < 0 ? "−" : "+") + Math.abs(n))}</button>`).join("")}</div>`;
  const span = m => { m = Math.round(m); const h = Math.floor(m / 60); return [h && h + (EN ? " h" : " 小時"), (m % 60 || !h) && m % 60 + (EN ? " min" : " 分鐘")].filter(Boolean).join(" "); };
  const name = id => `<div class="kr-field"><label for="kr-${id}">${t("名稱")}</label><input class="kr-text" id="kr-${id}" maxlength="60" autocomplete="off" placeholder="${t("留空就用頻道名稱")}"></div>`;
  box.innerHTML = `
  <div class="kr-tabs" role="tablist">${[["now", "現在錄"], ["clip", "剪片段"], ["plan", "預約"], ["list", "清單"]].map(([k, s]) =>
    `<button type="button" role="tab" id="kr-tab-${k}" data-tab="${k}" aria-controls="kr-${k}">${t(s)}</button>`).join("")}</div>
  <form id="kr-now" class="kr-panel" role="tabpanel" aria-labelledby="kr-tab-now" novalidate>
    <div class="kr-head"><i id="kr-live" hidden></i><b id="kr-name">${t("讀取中")}</b><span class="kr-dim" id="kr-info"></span></div>
    ${clock("start", "開始時間", 'max="0" step="1"', "", t("現在"), "開始")}
    ${clock("end", "結束時間", 'min="1" max="72" step="1"', t("{0}後", span(5)), "", "結束")}
    <div id="kr-titleRow">${name("title")}</div>
    <div class="kr-foot"><p class="kr-dim" id="kr-sum"></p><p class="kr-msg" id="kr-msg" role="alert"></p>
      <button class="kr-main" id="kr-go" disabled>${t("開始錄影")}</button>
      <div class="kr-actions" id="kr-actions" hidden><button type="button" id="kr-stop">${t("停止並存檔")}</button><button id="kr-change">${t("更改結束時間")}</button></div></div>
  </form>
  <form id="kr-clip" class="kr-panel" role="tabpanel" aria-labelledby="kr-tab-clip" novalidate hidden>
    <p class="kr-dim" id="kr-cNone" hidden>${t("暫存裡還沒有畫面，開機播出後就能剪。")}</p>
    <div id="kr-cBody">
      <div class="kr-shot" id="kr-shot"><img id="kr-img" alt="" hidden><p class="kr-dim" id="kr-noShot"></p><span id="kr-tag"></span></div>
      ${clock("cStart", "開始時間", 'min="0" step="1"', "", "", "開始")}${nudge("cStart")}
      ${clock("cEnd", "片段長度", 'min="1" step="1"', span(1), "", "結束")}${nudge("cEnd")}
      ${name("cTitle")}
      <div class="kr-foot"><p class="kr-dim" id="kr-cSum"></p><p class="kr-msg" id="kr-cMsg" role="alert"></p>
        <div class="kr-actions"><button type="button" id="kr-cPlay">${t("預覽")}</button><button class="kr-main" id="kr-cGo">${t("剪下來")}</button></div></div>
    </div>
  </form>
  <form id="kr-plan" class="kr-panel" role="tabpanel" aria-labelledby="kr-tab-plan" novalidate hidden>
    <div class="kr-field"><label for="kr-ch">${t("頻道")}</label><input class="kr-text" id="kr-ch" autocomplete="off" placeholder="${t("輸入台號或台名")}">
      <div class="kr-chips kr-chs" id="kr-chs" role="group" aria-label="${t("頻道")}"></div></div>
    <fieldset><legend>${t("日期")}</legend><div class="kr-chips" id="kr-days"></div></fieldset>
    ${clock("pStart", "開始時間", 'min="0" max="1435" step="5"', "00:00", "23:55", "開始")}
    ${clock("pEnd", "錄影長度", 'min="5" max="360" step="5"', span(5), span(360), "結束")}
    <fieldset><legend>${t("重複")}</legend><div class="kr-chips" id="kr-repeat"></div></fieldset>
    ${name("pTitle")}
    <div class="kr-foot"><p class="kr-dim" id="kr-pSum"></p><p class="kr-msg" id="kr-pMsg" role="alert"></p>
      <div class="kr-actions"><button type="button" id="kr-pDrop" hidden>${t("放棄編輯")}</button><button class="kr-main" id="kr-pGo">${t("預約錄影")}</button></div></div>
  </form>
  <div id="kr-list" class="kr-panel" role="tabpanel" aria-labelledby="kr-tab-list" hidden>
    <p class="kr-msg" id="kr-lMsg" role="alert"></p>
    <h3>${t("已預約")}</h3><ul id="kr-plans"></ul>
    <div class="kr-row"><h3>${t("已存的錄影")}</h3><a id="kr-watch" class="kr-link">${t("看錄影")}</a></div>
    <p class="kr-dim" id="kr-used"></p><ul id="kr-jobs"></ul><ul id="kr-files"></ul>
  </div>`;

  const $ = id => box.querySelector("#kr-" + id), MAX_AFTER = 360, MAX_TOTAL = 480;
  let S = null, skew = 0, start = null, end = null, busy = false, offline = false, tab = "", timer;
  // start／end 是使用者選的時間（Unix 秒）；null 表示還沒動過：從現在開始、錄兩小時
  const now = () => Date.now() / 1000 + skew;
  const two = n => String(n).padStart(2, "0");
  const hm = s => { const d = new Date(s * 1000); return two(d.getHours()) + ":" + two(d.getMinutes()); };
  const mm = m => two(Math.floor(m / 60) % 24) + ":" + two(m % 60);
  const gb = n => (n / 1e9).toFixed(1) + " GB";
  const perMin = r => (r || 7e5) * 60 / 1e9;   // 每分鐘幾 GB：服務端照暫存的實際大小算；還沒有暫存時先用一般節目的 5–6 Mbps
  const snap = s => Math.round(s / 300) * 300;
  const put = (el, s) => { if (el.textContent !== s) el.textContent = s; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rec = () => S && S.jobs.find(j => j.status === "recording");
  const back = () => S && S.oldest ? clamp(Math.floor((now() - S.oldest) / 60), 0, 120) : 0;   // 最多能回溯幾分鐘
  const nextPlan = () => S && S.schedules.length ? S.schedules[0].start : Infinity;   // 手動錄影不能蓋到預約
  const latest = () => { const r = rec(); return Math.min(now() + MAX_AFTER * 60, r ? r.start + MAX_TOTAL * 60 : Infinity, nextPlan()); };
  const WEEK = EN ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : [..."日一二三四五六"];
  const py = d => (d + 6) % 7;   // 服務端的星期從週一＝0 起算
  const day = s => { const d = new Date(s * 1000), md = `${d.getMonth() + 1}/${d.getDate()}`; return EN ? `${WEEK[d.getDay()]} ${md}` : `${md}（${WEEK[d.getDay()]}）`; };
  const and = EN ? ", " : "，";

  function parse(s) {   // 2230、22:30、9:05、9 都可以
    s = s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[：.\s]/g, ":").trim();
    const m = /^(\d{1,2}):(\d{1,2})$/.exec(s) || /^(\d{1,2})(\d{2})$/.exec(s) || /^(\d{1,2})$/.exec(s);
    return m && +m[1] <= 24 && +(m[2] || 0) < 60 ? [m[1] % 24, +(m[2] || 0)] : null;
  }
  function near(hhmm, future) {   // 最接近現在的那個過去／未來時刻，自動跨日
    const d = new Date(now() * 1000); d.setHours(hhmm[0], hhmm[1], 0, 0);
    if (future && d / 1000 <= now()) d.setDate(d.getDate() + 1);
    if (!future && d / 1000 > now()) d.setDate(d.getDate() - 1);
    return d / 1000;
  }
  function el(tag, text, cls) { const e = document.createElement(tag); e.textContent = text === undefined ? "" : text; if (cls) e.className = cls; return e; }
  function item(title, detail) { const li = el("li"), d = el("div", title); d.append(el("div", detail, "kr-dim")); li.append(d); return li; }

  /* ---------- 現在錄 ---------- */
  function drawNow() {
    const r = rec(), mine = r && (S.admin || r.owner === S.user), at = now(), m = back(), can = !!r || S.signal;
    $("live").hidden = !r; $("titleRow").hidden = $("startRow").hidden = !!r || !can; $("go").hidden = !!r;
    $("actions").hidden = !r; $("endRow").hidden = $("sum").hidden = !can;
    put($("name"), r ? r.title : S.signal ? S.channel || t("頻道不明") : t("目前沒有訊號"));
    put($("info"), r ? t("錄影中，{0} 開始，由 {1} 錄影", hm(r.start), r.owner) : t(S.signal ? "目前頻道" : "要先開機才能錄，或改用預約"));
    if (start !== null) start = clamp(start, at - m * 60, at);
    const from = start === null ? at : start, ago = Math.round((at - from) / 60);
    const to = clamp(end !== null ? end : r ? r.end : snap(at + 7200), at + 60, latest());
    if (!r) {
      if (!$("startText").dataset.dirty) $("startText").value = hm(from);
      put($("startHint"), ago ? t("{0}前", span(ago)) : t("現在"));
      $("start").min = -Math.max(m, 1); $("start").value = -ago; $("start").disabled = !m;
      $("start").style.setProperty("--a", 100 - ago / Math.max(m, 1) * 100 + "%");
      $("start").setAttribute("aria-valuetext", hm(from));
      put($("startMin"), m ? t("{0}前", span(m)) : t("還沒有可回溯的畫面"));
    }
    if (!$("endText").dataset.dirty) $("endText").value = hm(to);
    const left = (to - at) / 60, max = Math.max(1, Math.floor((latest() - at) / 300));
    put($("endHint"), t("{0}後", span(left)));
    $("end").max = max; $("end").value = Math.round(left / 5);
    $("end").style.setProperty("--b", clamp((left / 5 - 1) / Math.max(1, max - 1), 0, 1) * 100 + "%");
    $("end").setAttribute("aria-valuetext", hm(to));
    put($("endMax"), t("{0}後", span(max * 5)));
    const total = (to - (r ? r.start : from)) / 60;
    put($("sum"), t("共 {0}，約 {1} GB。", span(total), (total * perMin(S.rate)).toFixed(1)) + (r ? "" : t("錄影中不能從網頁轉台或關機。")));
    $("go").disabled = busy || !S.signal || latest() - at < 60;
    $("stop").disabled = $("end").disabled = $("endText").disabled = !!r && !mine || busy;
    $("change").disabled = busy || !mine || end === null || Math.abs(to - r.end) < 30;
  }

  /* ---------- 剪片段：時間都是電視畫面上的時鐘，單位是秒 ---------- */
  const C = { start: null, end: 0, len: 600, fixed: false, at: "start" };   // fixed＝結尾是使用者指定的，移動開頭時不跟著動
  const CLIP_MIN = 5, CLIP_MAX = 10800;
  let shown = "", shotTimer, shotStop, preview = null;
  const hms = s => hm(s) + ":" + two(new Date(s * 1000).getSeconds());
  const spanS = s => { const m = Math.floor(s / 60), r = Math.round(s % 60); return [m && span(m), (r || !m) && t("{0} 秒", r)].filter(Boolean).join(" "); };
  const first = () => Math.ceil(S.clip.from), last = () => Math.floor(S.clip.to);
  const overlap = (a, b) => Math.max(0, Math.min(b, C.end) - Math.max(a, C.start));
  function setStart(v) {
    C.start = clamp(v, first(), last() - CLIP_MIN); C.at = "start";
    const n = C.end - C.start;
    if (!C.fixed || n < CLIP_MIN || n > CLIP_MAX) { C.fixed = false; C.end = Math.min(C.start + C.len, last()); }
  }
  function setEnd(v) { C.end = clamp(v, C.start + CLIP_MIN, Math.min(C.start + CLIP_MAX, last())); C.len = C.end - C.start; C.fixed = true; C.at = "end"; }
  function drawClip() {
    const on = !!S.clip && last() - first() > CLIP_MIN; $("cNone").hidden = on; $("cBody").hidden = !on;
    if (!on) return stopPreview();
    if (C.start === null) { setStart(last() - C.len); }
    if (C.start < first()) setStart(first());   // 開著頁面的期間，最舊的被清掉了
    const base = Math.ceil(first() / 60) * 60, most = Math.min(CLIP_MAX, last() - C.start);
    if (!$("cStartText").dataset.dirty) $("cStartText").value = hms(C.start);
    if (!$("cEndText").dataset.dirty) $("cEndText").value = hms(C.end);
    put($("cStartHint"), day(C.start)); put($("cEndHint"), t(day(C.end) !== day(C.start) ? "隔天，共 {0}" : "共 {0}", spanS(C.end - C.start)));
    const max = Math.max(1, Math.floor((last() - base) / 60)), at = clamp((C.start - base) / 60, 0, max);
    $("cStart").max = max; $("cStart").value = Math.round(at); $("cStart").style.setProperty("--a", at / max * 100 + "%"); $("cStart").setAttribute("aria-valuetext", day(C.start) + " " + hms(C.start));
    put($("cStartMin"), day(first()) + " " + hm(first())); put($("cStartMax"), day(last()) + " " + hm(last()));
    const long = Math.max(1, Math.floor(most / 60)), len = (C.end - C.start) / 60;
    $("cEnd").max = long; $("cEnd").value = Math.round(len); $("cEnd").style.setProperty("--b", clamp((len - 1) / Math.max(1, long - 1), 0, 1) * 100 + "%"); $("cEnd").setAttribute("aria-valuetext", spanS(C.end - C.start));
    put($("cEndMax"), span(long));
    const bytes = S.clip.sizes.reduce((n, [a, size]) => { const lo = Math.max(a, S.clip.from), hi = Math.min(a + 600, S.clip.to); return n + size * overlap(lo, hi) / Math.max(1, hi - lo); }, 0);
    const gaps = S.clip.gaps.filter(([a, b]) => overlap(a, b) > 0), list = gaps.slice(0, 2).map(([a, b]) => hms(a) + "–" + hms(b)).join(EN ? ", " : "、");
    put($("cSum"), t("約 {0}。", bytes < 1e8 ? Math.max(1, Math.round(bytes / 1e6)) + " MB" : gb(bytes)) + t("時間以電視畫面上的時鐘為準。") +
      (gaps.length ? t(gaps.length > 2 ? "{0} 等 {1} 段沒有畫面，會直接跳過。" : "{0} 沒有畫面，會直接跳過。", list, gaps.length) : ""));
    $("cGo").disabled = busy; put($("cPlay"), t(preview ? "停止預覽" : "預覽"));
    if (preview && preview.key !== C.start + "-" + C.end) stopPreview();
    if (tab === "clip") shot();
  }
  function shot() {   // 顯示開頭或結尾那一格；連續移動時只抓最後停下來的
    const at = C[C.at], start = C.at === "start", key = C.at + at;
    if (key === shown) return;
    shown = key; clearTimeout(shotTimer); if (shotStop) shotStop.abort();
    put($("tag"), t(start ? "開始" : "結束") + " " + hms(at)); $("shot").classList.add("kr-wait");
    shotTimer = setTimeout(async () => {
      const stop = shotStop = new AbortController(); let url = "", bad = "";
      try {
        const r = await fetch(`${ctx.api}/clip/frame?t=${at}`, { signal: stop.signal });
        if (r.status === 401) { ctx.expired(); bad = "登入已過期，請重新登入"; } else if (r.ok) url = URL.createObjectURL(await r.blob()); else bad = r.status === 404 ? "這個時間沒有畫面" : "畫面沒有載入，請再試一次";
      } catch (e) { if (stop.signal.aborted) return; bad = "畫面沒有載入，請再試一次"; }
      if (stop.signal.aborted) return;
      URL.revokeObjectURL($("img").src); $("img").hidden = !url; if (url) $("img").src = url; else { $("img").removeAttribute("src"); if (bad !== "這個時間沒有畫面") shown = ""; }
      $("img").alt = t(start ? "開頭的畫面，{0}" : "結尾的畫面，{0}", hms(at)); put($("noShot"), t(bad)); $("shot").classList.remove("kr-wait");
    }, 150);
  }
  function muteLive(on) {   // 預覽時直播先靜音，結束後恢復；不要讓 Owncast 把靜音記成觀眾的音量
    const v = document.querySelector("#player video"), volume = localStorage.getItem("owncast_volume");
    if (!v || on && v.muted) return false;
    v.muted = on;
    setTimeout(() => { if (volume === null) localStorage.removeItem("owncast_volume"); else localStorage.setItem("owncast_volume", volume); }, 500);
    return true;
  }
  function stopPreview() {
    if (!preview) return;
    const p = preview; preview = null;
    if (p.player) p.player.dispose(); else { p.video.pause(); p.video.removeAttribute("src"); p.video.load(); p.video.remove(); }
    if (p.muted) muteLive(false);
    $("shot").classList.remove("kr-playing"); put($("cPlay"), t("預覽"));
  }
  async function play() {
    const url = `${ctx.api}/clip/list.m3u8?start=${C.start}&end=${C.end}`, type = "application/vnd.apple.mpegurl", v = document.createElement("video");
    const live = document.querySelector("#player .video-js"), Player = live && live.player && live.player.constructor, native = v.canPlayType(type);
    if (!native && !Player) return put($("cMsg"), t("這個瀏覽器不能預覽，仍然可以剪下來"));
    const me = preview = { key: C.start + "-" + C.end, video: v }; let from = 0, to = 0;
    const fail = s => { if (preview !== me) return; stopPreview(); put($("cMsg"), s); };
    v.controls = v.playsInline = true; v.className = "video-js"; $("shot").append(v); $("shot").classList.add("kr-playing"); put($("cMsg"), ""); put($("cPlay"), t("停止預覽"));
    me.muted = muteLive(true);
    v.onloadedmetadata = () => { if (v.currentTime < from) v.currentTime = from; };
    v.ontimeupdate = () => { if (to && v.currentTime >= to && !v.paused) v.pause(); };
    v.onplay = () => { if (to && v.currentTime >= to - .1) v.currentTime = from; };
    v.onerror = () => fail(t("這個瀏覽器不能預覽，仍然可以剪下來"));
    try {
      const r = await fetch(url), text = await r.text();
      if (r.status === 401) { ctx.expired(); throw new Error("登入已過期，請重新登入"); }
      if (!r.ok) throw new Error(JSON.parse(text).error);
      if (preview !== me) return;
      [from, to] = /# play (\S+) (\S+)/.exec(text).slice(1).map(Number);   // 播放清單從整段開始，實際要播的是這個範圍
      if (native) v.src = url; else { me.player = new Player(v, { controls: true, fill: true }, () => {}); me.player.src({ src: url, type }); }
      await (me.player || v).play();
    } catch (e) { if (e.name !== "NotAllowedError" && e.name !== "AbortError") fail(e instanceof TypeError ? t("沒有送出，請檢查網路後再試一次") : e instanceof DOMException ? t("這個瀏覽器不能預覽，仍然可以剪下來") : fromServer(e.message)); }
  }
  function parseS(s) {   // 23:04:15、230415，沒有秒就是 0 秒
    const v = s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[：.\s]/g, ":").trim(), m = /^(\d{1,2}):?(\d\d):?(\d\d)$/.exec(v);
    if (m) return +m[1] <= 24 && +m[2] < 60 && +m[3] < 60 ? [m[1] % 24, +m[2], +m[3]] : null;
    const p = parse(s); return p && [...p, 0];
  }
  function typedStart(v) {   // 最近一次出現這個時刻，自動跨日
    const d = new Date(last() * 1000); d.setHours(...v, 0);
    if (d / 1000 > last() + 120) d.setDate(d.getDate() - 1);
    if (d / 1000 > last() - CLIP_MIN) return t("最晚只能到 {0}", hms(last()));
    if (d / 1000 < first()) return t("最早只能從 {0} 開始", day(first()) + " " + hms(first()));
    setStart(d / 1000);
  }
  function typedEnd(v) {
    const d = new Date(C.start * 1000); d.setHours(...v, 0); if (d / 1000 <= C.start) d.setDate(d.getDate() + 1);
    const n = d / 1000 - C.start;
    if (n > 43200 || n < CLIP_MIN) return t("結束要在開始之後，至少 5 秒");
    if (n > CLIP_MAX) return t("片段最長 3 小時");
    if (d / 1000 > last()) return t("最晚只能到 {0}", hms(last()));
    setEnd(d / 1000);
  }

  /* ---------- 預約 ---------- */
  const REPEAT = [["只錄一次", () => []], ["每天", () => [0, 1, 2, 3, 4, 5, 6]], ["週一到週五", () => [0, 1, 2, 3, 4]], ["每週{0}", d => [py(d)]]];
  const P = { id: "", number: null, day: 0, at: 0, len: 60, repeat: 0 };
  let cancel = "", cancelTimer;
  function planDate(offset) { const d = new Date(now() * 1000); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return d; }
  function planStart() { const d = planDate(P.day); d.setMinutes(P.at); return d / 1000; }
  function resetPlan() {   // 預設下一個半點
    const d = new Date(now() * 1000), m = Math.ceil((d.getHours() * 60 + d.getMinutes() + 5) / 30) * 30;
    Object.assign(P, { id: "", number: null, day: m >= 1440 ? 1 : 0, at: m % 1440, len: 60, repeat: 0 }); $("ch").value = $("pTitle").value = "";
  }
  function editPlan(x) {   // 把預約填回表單，送出時改掉原本那筆
    const d = new Date(x.start * 1000), c = S.channels.find(c => c.number === x.number);
    Object.assign(P, { id: x.id, number: c ? x.number : null, day: Math.round((new Date(d).setHours(0, 0, 0, 0) - planDate(0)) / 864e5), at: d.getHours() * 60 + d.getMinutes(),
      len: x.minutes, repeat: !x.days.length ? 0 : x.days.length === 7 ? 1 : x.days.length === 5 ? 2 : 3 });
    $("ch").value = c ? `CH${c.number} ${c.name}` : ""; $("pTitle").value = x.title;
    delete $("pStartText").dataset.dirty; delete $("pEndText").dataset.dirty; put($("pMsg"), "");
    pick("plan"); $("plan").scrollTop = 0; $("tab-plan").focus({ preventScroll: true });
    const on = $("chs").querySelector('[aria-pressed="true"]'); if (on) $("chs").scrollTop = on.offsetTop - $("chs").offsetTop - 3;
  }
  function chip(text, on, click) { const b = el("button", text); b.type = "button"; b.setAttribute("aria-pressed", on); b.onclick = click; return b; }
  function keep(parent, nodes) {   // 重畫後把焦點放回同一顆
    const i = [...parent.children].indexOf(document.activeElement); parent.replaceChildren(...nodes); if (i >= 0 && nodes[i]) nodes[i].focus({ preventScroll: true });
  }
  function drawChannels() {
    const q = $("ch").value.trim().toLowerCase().replace(/^ch\s*/, ""), picked = S.channels.find(c => c.number === P.number);
    const rows = picked ? S.channels : S.channels.filter(c => !q || String(c.number).startsWith(q) || c.name.toLowerCase().includes(q));
    const key = JSON.stringify([rows, P.number]); if ($("chs").dataset.key === key) return; $("chs").dataset.key = key;
    keep($("chs"), rows.map(c => {
      const b = chip("", c.number === P.number, () => { P.number = c.number; $("ch").value = `CH${c.number} ${c.name}`; put($("pMsg"), ""); drawPlan(); });
      b.append(el("b", c.number), el("span", c.name)); return b;
    }));
    if (!rows.length) $("chs").append(el("span", t("找不到這個頻道"), "kr-dim"));
  }
  function drawPlan() {
    drawChannels();
    const key = [planDate(0) / 1000, P.day, P.repeat].join();
    if ($("days").dataset.key !== key) {
      $("days").dataset.key = key;
      keep($("days"), [0, 1, 2, 3, 4, 5, 6, ...P.day > 6 ? [P.day] : []].map(i => chip(i < 2 ? t(["今天", "明天"][i]) : day(planDate(i) / 1000), P.day === i, () => { P.day = i; put($("pMsg"), ""); drawPlan(); })));
      keep($("repeat"), REPEAT.map(([s], i) => chip(t(s, WEEK[planDate(P.day).getDay()]), P.repeat === i, () => { P.repeat = i; drawPlan(); })));
    }
    const ch = S.channels.find(c => c.number === P.number), at = planStart();
    if (!$("pStartText").dataset.dirty) $("pStartText").value = mm(P.at);
    if (!$("pEndText").dataset.dirty) $("pEndText").value = mm(P.at + P.len);
    $("pStart").value = P.at; $("pStart").style.setProperty("--b", P.at / 1435 * 100 + "%"); $("pStart").setAttribute("aria-valuetext", mm(P.at));
    $("pEnd").value = P.len; $("pEnd").style.setProperty("--b", (P.len - 5) / 355 * 100 + "%"); $("pEnd").setAttribute("aria-valuetext", span(P.len));
    put($("pStartHint"), at < now() + 120 ? t("已經過了") : day(at)); put($("pEndHint"), t(P.at + P.len >= 1440 ? "隔天，共 {0}" : "共 {0}", span(P.len)));
    put($("pSum"), (ch ? `CH${ch.number} ${ch.name}${and}` : "") + t("約 {0} GB。時間到會自動開機、轉台，正在看的人也會一起換台。", (P.len * perMin(S.rate_day)).toFixed(1)));
    $("pGo").disabled = $("pDrop").disabled = busy; $("pDrop").hidden = !P.id;
    put($("pGo"), t(P.id ? "儲存變更" : "預約錄影")); put($("tab-plan"), t(P.id ? "編輯預約" : "預約"));
  }

  /* ---------- 清單 ---------- */
  function drawPlans() {
    const soon = x => x.start < now() + S.edit_lock;   // 快開始了，服務端也會拒絕
    const key = JSON.stringify([S.schedules, S.schedules.map(soon), cancel, busy, S.channels.length]); if ($("plans").dataset.key === key) return; $("plans").dataset.key = key;
    $("plans").replaceChildren(...S.schedules.map(x => {
      const c = S.channels.find(c => c.number === x.number), ch = `CH${x.number}${c ? " " + c.name : ""}`, title = x.title || ch;
      const rep = !x.days.length ? "" : and + (x.days.length === 7 ? t("每天") : x.days.join() === "0,1,2,3,4" ? t("週一到週五") : t("每週{0}", x.days.map(n => WEEK[(n + 1) % 7]).join(EN ? ", " : "、")));
      const li = item(title, `${day(x.start)} ${hm(x.start)}–${hm(x.start + x.minutes * 60)}${x.title ? and + ch : ""}${rep}${and}${t("由 {0} 預約", x.owner)}${soon(x) ? and + t("即將開始") : ""}`);
      if (x.owner === S.user && !soon(x)) {
        const b = el("button", "", "kr-edit"); b.type = "button"; b.disabled = busy; b.title = t("編輯"); b.setAttribute("aria-label", t("編輯預約 {0}", title));
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19zM14.5 6l3.5 3.5"/></svg>';
        b.onclick = () => editPlan(x); li.append(b);
      }
      if (S.admin || x.owner === S.user) {
        const on = cancel === x.id, b = el("button", t(on ? "確定取消" : "取消"), on ? "kr-sure" : ""); b.type = "button"; b.disabled = busy;
        b.setAttribute("aria-label", t(on ? "確定取消預約 {0}" : "取消預約 {0}", title));
        b.onclick = () => {
          clearTimeout(cancelTimer);
          if (on) { cancel = ""; return post("unschedule", { id: x.id }, "lMsg"); }
          cancel = x.id; cancelTimer = setTimeout(() => { cancel = ""; drawPlans(); }, 4000); drawPlans(); $("plans").querySelector(".kr-sure").focus();
        };
        li.append(b);
      }
      return li;
    }));
    if (!S.schedules.length) $("plans").append(el("li", t("目前沒有預約。"), "kr-dim"));
  }
  function drawFiles() {
    const key = JSON.stringify([S.files, S.jobs]);
    if ($("files").dataset.key === key) return;   // 沒變就不重畫
    $("files").dataset.key = key;
    put($("used"), t("已用 {0}。滿 {1} GB 會自動刪除最舊的，在 Jellyfin 按愛心的會保留。", gb(S.used), Math.round(S.quota / 1e9)));
    $("jobs").replaceChildren(...S.jobs.filter(j => j.status !== "recording").map(j => item(j.title, j.status === "saving" ? j.clip ? t("剪輯中，{0}", `${day(j.start)} ${hms(j.start)}–${hms(j.end)}`) : t("存檔中")
      : j.status === "missed" ? t("{0} 的預約沒有錄成：{1}", day(j.start) + " " + hm(j.start), fromServer(j.error)) : t("存檔失敗：{0}", fromServer(j.error)))));
    $("jobs").hidden = !$("jobs").children.length;
    $("files").replaceChildren(...S.files.map(f => {
      const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d)(\d\d) (.*)\.mp4$/.exec(f.name);
      const li = item(m ? m[6] : f.name, (m ? day(new Date(m[1], m[2] - 1, m[3]) / 1000) + ` ${m[4]}:${m[5]}${and}` : "") + (f.size < 1e8 ? Math.round(f.size / 1e6) + " MB" : gb(f.size)) + (f.early ? and + t("開頭多 {0} 秒", f.early) : ""));
      if (f.clip) {
        const a = el("a", t("下載"), "kr-link"); a.href = `${ctx.api}/clip/file?name=${encodeURIComponent(f.name)}`; a.download = f.name; a.setAttribute("aria-label", t("下載 {0}", m ? m[6] : f.name)); li.append(a);
      }
      return li;
    }));
    if (!S.files.length) $("files").append(el("li", t("錄好的節目會出現在這裡。"), "kr-dim"));
  }

  function draw() { if (S) { drawNow(); drawClip(); drawPlan(); drawPlans(); drawFiles(); } }
  const TABS = ["now", "clip", "plan", "list"];
  function pick(k) {
    const sheet = box.parentElement, from = S && tab && k !== tab && !matchMedia("(prefers-reduced-motion: reduce)").matches ? sheet.offsetHeight : 0;
    tab = sheet.dataset.tab = k; if (k !== "clip") stopPreview();
    TABS.forEach(x => { $(x).hidden = x !== k; $("tab-" + x).setAttribute("aria-selected", x === k); $("tab-" + x).tabIndex = x === k ? 0 : -1; });
    draw();
    // 各分頁高度不同，換頁時平滑過渡，不要跳動
    if (from) sheet.animate([{ height: from + "px" }, { height: sheet.offsetHeight + "px" }], { duration: 220, easing: "cubic-bezier(.16, 1, .3, 1)" });
  }

  /* ---------- 送出 ---------- */
  function take(s) { const first = !S; S = s; skew = s.now - Date.now() / 1000; if (first) resetPlan(); }
  async function call(path, opt) {
    const r = await fetch(ctx.api + "/" + path, opt);
    if (r.status === 401) { ctx.expired(); throw new Error("登入已過期，請重新登入"); }
    const d = await r.json().catch(() => { throw new TypeError(); });
    if (!r.ok) throw new Error(d.error);
    return d;
  }
  async function post(path, body, out = "msg") {
    if (busy) return;
    busy = true; draw(); let ok = false;
    try {
      take(await call(path, { method: "POST", headers: { "X-TV-Rec": "1", "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }));
      put($(out), ""); ok = true; if (out === "msg") { start = end = null; $("title").value = ""; }
    } catch (e) { put($(out), e instanceof TypeError ? t("沒有送出，請檢查網路後再試一次") : fromServer(e.message)); }
    busy = false; draw(); ctx.changed(); return ok;
  }
  async function poll() {
    if (document.hidden || busy) return;
    try {
      const s = await call("state"); if (busy) return; take(s);
      if (offline) { offline = false; ["msg", "cMsg", "pMsg", "lMsg"].forEach(i => put($(i), "")); } draw();
    } catch (e) { offline = true; ["msg", "cMsg", "pMsg", "lMsg"].forEach(i => put($(i), t("連不上錄影服務，會自動重試"))); if (!S) put($("name"), t("無法讀取")); }
  }

  box.querySelector(".kr-tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) pick(b.dataset.tab); });
  box.querySelector(".kr-tabs").addEventListener("keydown", e => {
    const step = { ArrowRight: 1, ArrowLeft: TABS.length - 1 }[e.key]; if (!step) return;
    pick(TABS[(TABS.indexOf(tab) + step) % TABS.length]); $("tab-" + tab).focus();
  });
  $("start").oninput = e => { start = +e.target.value ? now() + e.target.value * 60 : null; put($("msg"), ""); draw(); };
  $("end").oninput = e => { end = snap(now() + e.target.value * 300); put($("msg"), ""); draw(); };
  $("pStart").oninput = e => { P.at = +e.target.value; put($("pMsg"), ""); draw(); };
  $("pEnd").oninput = e => { P.len = +e.target.value; put($("pMsg"), ""); draw(); };
  $("cStart").oninput = e => { setStart(Math.ceil(first() / 60) * 60 + e.target.value * 60); put($("cMsg"), ""); drawClip(); };
  $("cEnd").oninput = e => { setEnd(C.start + e.target.value * 60); put($("cMsg"), ""); drawClip(); };
  ["cStart", "cEnd"].forEach(id => {
    const start = id === "cStart";
    $(id + "By").onclick = e => {
      const b = e.target.closest("button"); if (!b || !S || !S.clip) return;
      const by = +b.dataset.by; if (start) setStart(C.start + by); else setEnd(C.end + by); put($("cMsg"), ""); drawClip();
    };
  });
  $("cPlay").onclick = () => { if (preview) stopPreview(); else if (S && typed("cStartText") && typed("cEndText")) play(); };
  $("clip").onsubmit = async e => {
    e.preventDefault();
    if (!S || !S.clip || !typed("cStartText") || !typed("cEndText")) return;
    stopPreview();
    if (await post("clip/new", { start: C.start, end: C.end, title: $("cTitle").value }, "cMsg")) { $("cTitle").value = ""; pick("list"); $("tab-list").focus({ preventScroll: true }); }
  };
  $("ch").onfocus = e => e.target.select();
  $("ch").oninput = e => {
    const q = e.target.value.trim().replace(/^ch\s*/i, ""), hit = S ? S.channels.filter(c => String(c.number) === q || c.name === q) : [];
    P.number = hit.length === 1 ? hit[0].number : null; draw();
  };
  const ask = "時間請輸入像 22:30 或 2230";
  function typedNow(future) {
    return v => {
      const at = near(v, future), low = now() - back() * 60;
      if (!future && at < low - 60) return t("最早只能從 {0} 開始", hm(low));
      if (future && at > latest() + 60) return t(latest() === nextPlan() ? "最晚只能錄到 {0}，之後有預約錄影" : "最晚只能錄到 {0}", hm(latest()));
      if (future) end = at; else start = at;
    };
  }
  const FIELDS = {   // 欄位：[錯誤顯示在哪, 套用時間並回傳錯誤]
    startText: ["msg", typedNow(false)], endText: ["msg", typedNow(true)],
    cStartText: ["cMsg", typedStart], cEndText: ["cMsg", typedEnd],
    pStartText: ["pMsg", v => { P.at = v[0] * 60 + v[1]; }],
    pEndText: ["pMsg", v => { const n = (v[0] * 60 + v[1] - P.at + 1440) % 1440; if (!n || n > 360) return t("單次最長 6 小時，結束時間要在開始之後"); P.len = n; }]
  };
  function typed(id) {
    if (!S || !$(id).dataset.dirty) return true;
    delete $(id).dataset.dirty;
    const secs = id[0] === "c", v = (secs ? parseS : parse)($(id).value), bad = v ? FIELDS[id][1](v) : t(secs ? "時間請輸入像 23:04:15、23:04 或 230415" : ask);
    put($(FIELDS[id][0]), bad || ""); draw(); return !bad;
  }
  Object.keys(FIELDS).forEach(id => {
    $(id).oninput = e => { e.target.dataset.dirty = "1"; }; $(id).onfocus = e => { e.target.select(); if (id[0] === "c" && S && S.clip) { C.at = id === "cEndText" ? "end" : "start"; drawClip(); } }; $(id).onblur = () => typed(id);
  });
  $("now").onsubmit = e => {
    e.preventDefault();
    if (!S || !typed("endText") || !rec() && !typed("startText")) return;
    const at = now(), r = rec(), to = clamp(end !== null ? end : r ? r.end : snap(at + 7200), at + 60, latest());
    const length = clamp(Math.round((to - at) / 60), 1, MAX_AFTER);
    if (r) return post("end", { length });
    if (S.signal) post("start", { title: $("title").value, before: start === null ? 0 : Math.round((at - start) / 60), length });
  };
  $("stop").onclick = () => post("stop");
  $("plan").onsubmit = async e => {
    e.preventDefault();
    if (!S || !typed("pStartText") || !typed("pEndText")) return;
    if (!P.number) { put($("pMsg"), t("請選擇頻道")); return $("ch").focus(); }
    const days = REPEAT[P.repeat][1](planDate(P.day).getDay());
    if (!days.length && planStart() < now() + 120) return put($("pMsg"), t("開始時間已經過了，請改時間或日期"));
    if (await post(P.id ? "reschedule" : "schedule", { id: P.id, number: P.number, start: Math.round(planStart()), length: P.len, days, title: $("pTitle").value }, "pMsg")) {
      resetPlan(); pick("list"); $("tab-list").focus({ preventScroll: true });
    }
  };
  $("pDrop").onclick = () => { resetPlan(); put($("pMsg"), ""); pick("list"); $("tab-list").focus({ preventScroll: true }); };
  document.addEventListener("visibilitychange", () => { if (timer) poll(); });

  if (ctx.library) $("watch").href = ctx.library; else $("watch").hidden = true;
  ["cStartText", "cEndText"].forEach(id => { $(id).maxLength = 8; $(id).classList.add("kr-secs"); });
  pick("now");
  return {
    show(online) { if (!S && !online) pick("plan"); clearInterval(timer); poll(); timer = setInterval(poll, 5000); },
    hide() { clearInterval(timer); timer = 0; stopPreview(); }
  };
};
