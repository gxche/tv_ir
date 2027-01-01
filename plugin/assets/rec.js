/* 錄影面板，放在觀看頁的抽屜裡；由 client.js 呼叫 window.__tvRec(容器, 設定) 建立 */
window.__tvRec = function (box, ctx) {
  "use strict";
  const EN = ctx.en;
  const ENGLISH = {   // 以中文原文為鍵，服務端回傳的錯誤也從這裡查
    "錄影": "Record", "什麼時候開始": "When to start", "往前補": "From earlier", "稍後": "Later", "預約下一個": "Schedule the next one", "清單": "List", "讀取中": "Loading", "名稱": "Name", "留空就用頻道名稱": "Leave blank to use the channel name",
    "開始": "Start", "結束": "End", "現在": "Now", "開始時間": "Start time", "結束時間": "End time", "錄影長度": "Length",
    "開始錄影": "Start recording", "停止並存檔": "Stop and save", "更改結束時間": "Change end time", "頻道": "Channel", "輸入台號或台名": "Channel number or name",
    "日期": "Date", "重複": "Repeat", "預約錄影": "Schedule recording", "已預約": "Scheduled", "已存的錄影": "Saved recordings", "看錄影": "Watch recordings",
    "頻道不明": "Channel unknown", "目前沒有訊號": "No signal", "目前頻道": "Current channel",
    "現在沒有訊號，機上盒可能關著，所以不能馬上錄。可以先預約，時間到會自動開機。": "There is no signal, the box may be off, so you can't record right now. Schedule it instead: the box turns on by itself.",
    "正在關機，所以不能馬上錄。可以先預約，時間到會自動開機。": "The TV is turning off, so you can't record right now. Schedule it instead: the box turns on by itself.",
    "還在播、想從前面錄到播完，用這個。已經播完、只留一段，用「剪片段」。": "For a show that is still on: records from earlier until it ends. Already over and you only want a part? Use Clip.",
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
    "時間不正確": "Invalid time", "內容格式不正確": "Invalid request", "剪片段": "Clip", "剪輯中，{0}": "Cutting, {0}", "下載": "Download", "下載 {0}": "Download {0}",
    "暫存裡還沒有畫面，開機播出後就能剪。": "Nothing to clip yet. Turn the box on first.", "最晚只能到 {0}": "The latest end is {0}", "開頭多 {0} 秒": "starts {0} s early",
    "Jellyfin 還在掃描，稍後就能下載": "Jellyfin is still scanning; download soon", "正在縮小檔案，仍可下載": "being compressed; you can still download",
    "你的帳號不能下載": "your account cannot download", "第一次下載前，請先按「看錄影」登入一次": "Open Watch recordings once before your first download", "Jellyfin 沒有回應，暫時不能下載": "Jellyfin is not responding; no downloads for now",
    "Jellyfin 還在掃描這個錄影，請過一分鐘再試": "Jellyfin has not scanned this recording yet. Try again in a minute", "你的 Jellyfin 帳號不能下載這個錄影": "Your Jellyfin account is not allowed to download this recording",
    "第一次下載前，要先在「錄影」的清單按「看錄影」登入一次": "Before your first download, open Watch recordings once to sign in", "Jellyfin 沒有回應，請稍後再試": "Jellyfin is not responding. Try again later",
    "檔案正在更新，請再試一次": "The file is being updated. Try again", "找不到這個檔案，可能已經刪除": "This file no longer exists", "準備中": "Preparing", "忙碌中，請再試一次": "Busy right now. Try again",
    "錄影服務沒有回應，請稍後再試": "The recorder is not responding. Try again later", "暫時無法使用，請稍後再試": "Temporarily unavailable. Try again later",
    "暫存裡沒有畫面": "Nothing to clip yet", "這段時間沒有畫面": "There is no picture in this period", "已經有幾個片段在剪了，請等它們完成": "Several clips are already being cut. Wait for them to finish",
    "這段時間的畫面剛被清掉，請改晚一點開始": "This part has just been deleted. Choose a later start",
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
  const span = m => { m = Math.round(m); const h = Math.floor(m / 60); return [h && h + (EN ? " h" : " 小時"), (m % 60 || !h) && m % 60 + (EN ? " min" : " 分鐘")].filter(Boolean).join(" "); };
  const name = id => `<div class="kr-field"><label for="kr-${id}">${t("名稱")}</label><input class="kr-text" id="kr-${id}" maxlength="60" autocomplete="off" placeholder="${t("留空就用頻道名稱")}"></div>`;
  box.innerHTML = `
  <div class="kr-tabs" role="tablist">${[["rec", "錄影"], ["clip", "剪片段"], ["list", "清單"]].map(([k, s]) =>
    `<button type="button" role="tab" id="kr-tab-${k}" data-tab="${k}" aria-controls="kr-${k}">${t(s)}</button>`).join("")}</div>
  <div id="kr-rec" class="kr-panel" role="tabpanel" aria-labelledby="kr-tab-rec">
   <div class="kr-head" id="kr-head"><i id="kr-live" hidden></i><b id="kr-name">${t("讀取中")}</b><span class="kr-dim" id="kr-info"></span></div>
   <fieldset id="kr-when"><legend>${t("什麼時候開始")}</legend><div class="kr-chips kr-modes">${[["now", "現在"], ["back", "往前補"], ["later", "稍後"]].map(([k, s]) =>
     `<button type="button" data-mode="${k}">${t(s)}</button>`).join("")}</div><p class="kr-dim" id="kr-why"></p></fieldset>
   <form id="kr-now" novalidate>
    ${clock("start", "開始時間", 'max="0" step="1"', "", t("現在"), "開始")}
    ${clock("end", "結束時間", 'min="1" max="72" step="1"', t("{0}後", span(5)), "", "結束")}
    <div id="kr-titleRow">${name("title")}</div>
    <div class="kr-foot"><p class="kr-dim" id="kr-sum"></p><p class="kr-msg" id="kr-msg" role="alert"></p>
      <button class="kr-main" id="kr-go" disabled>${t("開始錄影")}</button>
      <div class="kr-actions" id="kr-actions" hidden><button type="button" id="kr-stop">${t("停止並存檔")}</button><button id="kr-change">${t("更改結束時間")}</button></div></div>
   </form>
   <form id="kr-plan" novalidate hidden>
    <h3 id="kr-next" hidden></h3>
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
  </div>
  <form id="kr-clip" class="kr-panel" role="tabpanel" aria-labelledby="kr-tab-clip" novalidate hidden>
    <p class="kr-dim" id="kr-cNone" hidden>${t("暫存裡還沒有畫面，開機播出後就能剪。")}</p>
    <p class="kr-msg" id="kr-cMsg" role="alert"></p>
  </form>
  <div id="kr-list" class="kr-panel" role="tabpanel" aria-labelledby="kr-tab-list" hidden>
    <p class="kr-msg" id="kr-lMsg" role="alert"></p>
    <h3>${t("已預約")}</h3><ul id="kr-plans"></ul>
    <div class="kr-row"><h3>${t("已存的錄影")}</h3><a id="kr-watch" class="kr-link">${t("看錄影")}</a></div>
    <p class="kr-dim" id="kr-used"></p><ul id="kr-jobs"></ul><ul id="kr-files"></ul>
  </div>`;

  const $ = id => box.querySelector("#kr-" + id), MAX_AFTER = 360, MAX_TOTAL = 480;
  let S = null, seen = 0, start = null, end = null, busy = false, offline = false, tab = "", timer;
  let mode = "now", guess = "now", shown = "", job = "";   // 選的開始方式、還沒讀到狀態時先顯示哪一種、畫面上是哪一種、正在錄哪一個
  // start／end 是使用者選的時間（Unix 秒）；null 表示還沒動過：往前補從最近的整點或半點開始、錄兩小時
  const now = () => S.now + (performance.now() - seen) / 1000;   // 主機的現在；觀看裝置的時鐘與時區可能不對，一律不用
  const two = n => String(n).padStart(2, "0");
  const local = s => new Date((s + S.utc_offset) * 1000);   // 主機的當地時間，只能用 getUTC… 讀
  const midnight = s => Math.floor((s + S.utc_offset) / 86400) * 86400 - S.utc_offset;
  const hm = s => { const d = local(s); return two(d.getUTCHours()) + ":" + two(d.getUTCMinutes()); };
  const hms = s => hm(s) + ":" + two(Math.floor((s % 60 + 60) % 60));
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
  const day = s => { const d = local(s), md = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; return EN ? `${WEEK[d.getUTCDay()]} ${md}` : `${md}（${WEEK[d.getUTCDay()]}）`; };
  const and = EN ? ", " : "，";

  function parse(s) {   // 2230、22:30、9:05、9 都可以
    s = s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[：.\s]/g, ":").trim();
    const m = /^(\d{1,2}):(\d{1,2})$/.exec(s) || /^(\d{1,2})(\d{2})$/.exec(s) || /^(\d{1,2})$/.exec(s);
    return m && +m[1] <= 24 && +(m[2] || 0) < 60 ? [m[1] % 24, +(m[2] || 0)] : null;
  }
  function near(hhmm, future) {   // 最接近現在的那個過去／未來時刻，自動跨日
    const at = midnight(now()) + hhmm[0] * 3600 + hhmm[1] * 60;
    return future && at <= now() ? at + 86400 : !future && at > now() ? at - 86400 : at;
  }
  function el(tag, text, cls) { const e = document.createElement(tag); e.textContent = text === undefined ? "" : text; if (cls) e.className = cls; return e; }
  function item(title, detail) { const li = el("li"), d = el("div", title); d.append(el("div", detail, "kr-dim")); li.append(d); return li; }

  /* ---------- 什麼時候開始 ---------- */
  const lit = () => !!S && S.signal && !ctx.off();   // 關機後 signal 還會維持 true 約三十秒（先錄到彩條，離線後又看最後一段），所以也要看觀看頁
  const view = () => !S ? guess : rec() || !lit() ? "later" : mode;   // 錄影中、沒有訊號時只能預約；錄影中上面另外有目前這段的狀態
  function turn() {   // 換成另一種開始方式，或錄影開始、結束時：帶著已經填好的結束時間（名稱在輸入時就同步）
    const v = view(), r = rec(), id = r ? r.id : "", to = v === "later", begun = id && id !== job;
    if (job && id !== job) end = null;   // 那是上一段錄影的
    if (S && !P.id && (v !== shown || begun)) {
      if (to && !P.used) planNext();
      if (to && end !== null) { const n = Math.round((end - planStart()) / 60); if (n >= 5 && n <= MAX_AFTER) { P.len = n; P.timed = true; } }
      else if (!to && shown === "later" && P.timed) { const e = planStart() + P.len * 60; if (e > now() + 60 && e <= latest()) end = e; }
    }
    if (begun) { start = end = null; if (mode === "back") mode = "now"; }
    job = id;
    if (v === "back" && start === null) start = Math.floor((now() - 60) / 1800) * 1800;
    if (v === shown && !begun) return;
    shown = v; $("rec").scrollTop = 0;
  }
  function drawWhen() {
    const r = rec(), later = view() === "later", off = !!S && !r && !lit();
    $("head").hidden = later && !r; $("when").hidden = !!r; $("now").hidden = later && !r; $("plan").hidden = !later; $("rec").classList.toggle("kr-on", !!r);
    $("when").querySelectorAll("button").forEach(b => {
      const k = b.dataset.mode; b.setAttribute("aria-pressed", k === view()); b.disabled = off && k !== "later";
      if (k === "later") put(b, t(P.id ? "編輯預約" : "稍後"));
    });
    put($("why"), off ? t(ctx.off() === "stopping" ? "正在關機，所以不能馬上錄。可以先預約，時間到會自動開機。" : "現在沒有訊號，機上盒可能關著，所以不能馬上錄。可以先預約，時間到會自動開機。") : view() === "back" ? t("還在播、想從前面錄到播完，用這個。已經播完、只留一段，用「剪片段」。") : "");
    $("next").hidden = !r; put($("next"), t(P.id ? "編輯預約" : "預約下一個"));
  }

  /* ---------- 現在、往前補；錄影中則是這段錄影的狀態 ---------- */
  function drawNow() {
    const r = rec(), mine = r && (S.admin || r.owner === S.user), at = now(), m = back(), past = !r && mode === "back";
    $("live").hidden = !r; $("titleRow").hidden = $("go").hidden = !!r; $("startRow").hidden = !past; $("actions").hidden = !r;
    put($("name"), r ? r.title : S.channel || t("頻道不明"));
    put($("info"), r ? t("錄影中，{0} 開始，由 {1} 錄影", hm(r.start), r.owner) : t("目前頻道"));
    if (start !== null) start = clamp(start, at - m * 60, at);
    const from = past && start !== null ? start : at, ago = Math.round((at - from) / 60);
    const to = clamp(end !== null ? end : r ? r.end : snap(at + 7200), at + 60, latest());
    if (past) {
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
    $("go").disabled = busy || !lit() || latest() - at < 60 || past && !m;
    $("stop").disabled = $("end").disabled = $("endText").disabled = !!r && !mine || busy;
    $("change").disabled = busy || !mine || end === null || Math.abs(to - r.end) < 30;
  }

  /* ---------- 稍後（預約） ---------- */
  const REPEAT = [["只錄一次", () => []], ["每天", () => [0, 1, 2, 3, 4, 5, 6]], ["週一到週五", () => [0, 1, 2, 3, 4]], ["每週{0}", d => [py(d)]]];
  const P = { id: "", number: null, day: 0, at: 0, len: 60, repeat: 0, used: false, timed: false };   // used：動過表單，預設時間不再跟著變；timed：動過時間
  let cancel = "", cancelTimer;
  const planDate = offset => midnight(now()) + offset * 86400, planStart = () => planDate(P.day) + P.at * 60, weekday = () => local(planDate(P.day)).getUTCDay();
  function planNext() {   // 預設下一個半點；錄影中就從錄完之後算
    const r = rec(), m = Math.ceil((Math.max(now() + 300, r ? r.end : 0) - planDate(0)) / 1800) * 30;
    P.day = Math.floor(m / 1440); P.at = m % 1440;
  }
  function resetPlan() {
    $("pTitle").value = P.id ? $("title").value : $("title").value = "";   // 編輯完，換回原本填到一半的名稱
    Object.assign(P, { id: "", number: null, len: 60, repeat: 0, used: false, timed: false }); planNext(); $("ch").value = ""; $("chs").scrollTop = 0; mode = "now";
  }
  function editPlan(x) {   // 把預約填回表單，送出時改掉原本那筆
    const c = S.channels.find(c => c.number === x.number);
    Object.assign(P, { id: x.id, number: c ? x.number : null, day: Math.round((midnight(x.start) - planDate(0)) / 86400), at: Math.floor((x.start - midnight(x.start)) / 60),
      used: true, timed: false, len: x.minutes, repeat: !x.days.length ? 0 : x.days.length === 7 ? 1 : x.days.length === 5 ? 2 : 3 });
    $("ch").value = c ? `CH${c.number} ${c.name}` : ""; $("pTitle").value = x.title;
    delete $("pStartText").dataset.dirty; delete $("pEndText").dataset.dirty; put($("pMsg"), "");
    mode = "later"; pick("rec"); $("rec").scrollTop = rec() ? $("plan").offsetTop - $("rec").offsetTop : 0; $("tab-rec").focus({ preventScroll: true });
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
    const key = [planDate(0), P.day, P.repeat].join();
    if ($("days").dataset.key !== key) {
      $("days").dataset.key = key;
      keep($("days"), [0, 1, 2, 3, 4, 5, 6, ...P.day > 6 ? [P.day] : []].map(i => chip(i < 2 ? t(["今天", "明天"][i]) : day(planDate(i)), P.day === i, () => { P.day = i; put($("pMsg"), ""); drawPlan(); })));
      keep($("repeat"), REPEAT.map(([s], i) => chip(t(s, WEEK[weekday()]), P.repeat === i, () => { P.repeat = i; drawPlan(); })));
    }
    const ch = S.channels.find(c => c.number === P.number), at = planStart();
    if (!$("pStartText").dataset.dirty) $("pStartText").value = mm(P.at);
    if (!$("pEndText").dataset.dirty) $("pEndText").value = mm(P.at + P.len);
    $("pStart").value = P.at; $("pStart").style.setProperty("--b", P.at / 1435 * 100 + "%"); $("pStart").setAttribute("aria-valuetext", mm(P.at));
    $("pEnd").value = P.len; $("pEnd").style.setProperty("--b", (P.len - 5) / 355 * 100 + "%"); $("pEnd").setAttribute("aria-valuetext", span(P.len));
    put($("pStartHint"), at < now() + 120 ? t("已經過了") : day(at)); put($("pEndHint"), t(P.at + P.len >= 1440 ? "隔天，共 {0}" : "共 {0}", span(P.len)));
    put($("pSum"), (ch ? `CH${ch.number} ${ch.name}${and}` : "") + t("約 {0} GB。時間到會自動開機、轉台，正在看的人也會一起換台。", (P.len * perMin(S.rate_day)).toFixed(1)));
    $("pGo").disabled = $("pDrop").disabled = busy; $("pDrop").hidden = !P.id;
    put($("pGo"), t(P.id ? "儲存變更" : "預約錄影"));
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
      const li = item(m ? m[6] : f.name, (m ? day(Date.UTC(m[1], m[2] - 1, m[3]) / 1000 - S.utc_offset) + ` ${m[4]}:${m[5]}${and}` : "") + (f.size < 1e8 ? Math.round(f.size / 1e6) + " MB" : gb(f.size)) + (f.early ? and + t("開頭多 {0} 秒", f.early) : ""));
      const a = el("a", t("下載"), "kr-link"), hint = { scanning: "Jellyfin 還在掃描，稍後就能下載", denied: "你的帳號不能下載", new: "第一次下載前，請先按「看錄影」登入一次", down: "Jellyfin 沒有回應，暫時不能下載" }[f.download] || (f.shrinking ? "正在縮小檔案，仍可下載" : "");
      if (hint) li.firstChild.append(el("div", t(hint), "kr-dim"));
      a.setAttribute("aria-label", t("下載 {0}", m ? m[6] : f.name));
      if (f.download === "ready") { a.href = `${ctx.api}/download?name=${encodeURIComponent(f.name)}`; a.onclick = e => { e.preventDefault(); download(a); }; }
      else { a.setAttribute("role", "link"); a.setAttribute("aria-disabled", "true"); }
      li.append(a);
      return li;
    }));
    if (!S.files.length) $("files").append(el("li", t("錄好的節目會出現在這裡。"), "kr-dim"));
  }

  async function download(a) {   // 先問一個位元組：有問題就把原因寫在這裡，不要整頁跳走
    if (a.dataset.wait) return;
    a.dataset.wait = "1"; a.textContent = t("準備中"); put($("lMsg"), "");
    try {
      const r = await fetch(a.href, { headers: { Range: "bytes=0-0" } });
      if (r.status === 401) { ctx.expired(); throw new Error("登入已過期，請重新登入"); }
      if (!r.ok) throw new Error((await r.json().catch(() => { throw new TypeError(); })).error);
      location.href = a.href;
    } catch (e) { put($("lMsg"), e instanceof TypeError ? t("沒有送出，請檢查網路後再試一次") : fromServer(e.message)); $("lMsg").scrollIntoView({ block: "nearest" }); }
    delete a.dataset.wait; a.textContent = t("下載");
  }

  /* ---------- 剪片段：另外開整個視窗的工作區（clip.js） ---------- */
  let studio = null;
  function openClip() {
    const c = S && S.clip, on = !!c && c.to - c.from > 10; $("cNone").hidden = !S || on;
    if (!on) { if (studio) studio.hide(); return; }
    studio = studio || window.__tvClip({ root: ctx.root, api: ctx.api, en: EN, english: ENGLISH, state: () => S, t, now, two, hm, day, span, clamp, gb, put, parse, midnight, fromServer, post, busy: () => busy, expired: ctx.expired, close: ctx.close,
      done() { pick("list"); $("tab-list").focus({ preventScroll: true }); } });
    studio.show();
  }

  function draw() { turn(); drawWhen(); if (S) { drawNow(); if (studio) studio.draw(); drawPlan(); drawPlans(); drawFiles(); } }
  const TABS = ["rec", "clip", "list"];
  function glide(change) {   // 各分頁、各開始方式高度不同，切換時平滑過渡，不要跳動
    const sheet = box.parentElement, from = S && !matchMedia("(prefers-reduced-motion: reduce)").matches ? sheet.offsetHeight : 0;
    change();
    if (from) sheet.animate([{ height: from + "px" }, { height: sheet.offsetHeight + "px" }], { duration: 220, easing: "cubic-bezier(.16, 1, .3, 1)" });
  }
  function pick(k) { if (tab && k !== tab) glide(() => turnTo(k)); else turnTo(k); if (k === "clip") openClip(); }
  function turnTo(k) {
    tab = k; if (k !== "clip" && studio) studio.hide();
    TABS.forEach(x => { $(x).hidden = x !== k; $("tab-" + x).setAttribute("aria-selected", x === k); $("tab-" + x).tabIndex = x === k ? 0 : -1; });
    draw();
  }

  /* ---------- 送出 ---------- */
  function take(s) { const first = !S; S = s; seen = performance.now(); if (first) resetPlan(); if (tab === "clip") openClip(); }
  async function call(path, opt) {
    const r = await fetch(ctx.api + "/" + path, opt);
    if (r.status === 401) { ctx.expired(); throw new Error("登入已過期，請重新登入"); }
    const d = await r.json().catch(() => { throw new TypeError(); });
    if (!r.ok) throw new Error(d.error);
    return d;
  }
  async function post(path, body, id = "msg") {
    const out = typeof id === "string" ? $(id) : id;
    if (busy) return;
    busy = true; draw(); let ok = false;
    try {
      take(await call(path, { method: "POST", headers: { "X-TV-Rec": "1", "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }));
      put(out, ""); ok = true; if (id === "msg") start = end = null; if (path === "start") { $("title").value = ""; if (!P.id) $("pTitle").value = ""; }
    } catch (e) { put(out, e instanceof TypeError ? t("沒有送出，請檢查網路後再試一次") : fromServer(e.message)); }
    busy = false; draw(); ctx.changed(); return ok;
  }
  async function poll() {
    if (document.hidden || busy) return;
    try {
      const s = await call("state"); if (busy) return; take(s);
      if (offline) { offline = false; if (studio) studio.say(""); ["msg", "cMsg", "pMsg", "lMsg"].forEach(i => put($(i), "")); } draw();
    } catch (e) { offline = true; if (studio && studio.open) studio.say(t("連不上錄影服務，會自動重試")); ["msg", "cMsg", "pMsg", "lMsg"].forEach(i => put($(i), i === "pMsg" && !$("now").hidden ? "" : t("連不上錄影服務，會自動重試"))); if (!S) put($("name"), t("無法讀取")); }
  }

  box.querySelector(".kr-tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) pick(b.dataset.tab); });
  box.querySelector(".kr-tabs").addEventListener("keydown", e => {
    const step = { ArrowRight: 1, ArrowLeft: TABS.length - 1 }[e.key]; if (!step) return;
    pick(TABS[(TABS.indexOf(tab) + step) % TABS.length]); $("tab-" + tab).focus();
  });
  $("when").onclick = e => { const b = e.target.closest("[data-mode]"); if (b && b.dataset.mode !== mode) glide(() => { mode = b.dataset.mode; ["msg", "pMsg"].forEach(i => put($(i), "")); draw(); }); };
  // 預約表單動過就留在這裡，開機或錄完時不要換掉
  ["input", "click"].forEach(n => $("plan").addEventListener(n, e => { if (S && e.target.closest("input, button")) { mode = "later"; P.used = true; } }, true));
  $("title").addEventListener("input", () => { if (!P.id) $("pTitle").value = $("title").value; });
  $("pTitle").addEventListener("input", () => { if (!P.id) $("title").value = $("pTitle").value; });
  $("start").oninput = e => { start = now() + e.target.value * 60; put($("msg"), ""); draw(); };
  $("end").oninput = e => { end = snap(now() + e.target.value * 300); put($("msg"), ""); draw(); };
  $("pStart").oninput = e => { P.at = +e.target.value; P.timed = true; put($("pMsg"), ""); draw(); };
  $("pEnd").oninput = e => { P.len = +e.target.value; P.timed = true; put($("pMsg"), ""); draw(); };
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
    pStartText: ["pMsg", v => { P.at = v[0] * 60 + v[1]; P.timed = true; }],
    pEndText: ["pMsg", v => { const n = (v[0] * 60 + v[1] - P.at + 1440) % 1440; if (!n || n > 360) return t("單次最長 6 小時，結束時間要在開始之後"); P.len = n; P.timed = true; }]
  };
  function typed(id) {
    if (!S || !$(id).dataset.dirty) return true;
    delete $(id).dataset.dirty;
    const v = parse($(id).value), bad = v ? FIELDS[id][1](v) : t(ask);
    put($(FIELDS[id][0]), bad || ""); draw(); return !bad;
  }
  Object.keys(FIELDS).forEach(id => {
    $(id).oninput = e => { e.target.dataset.dirty = "1"; }; $(id).onfocus = e => e.target.select(); $(id).onblur = () => typed(id);
  });
  $("now").onsubmit = e => {
    e.preventDefault();
    if (!S || !typed("endText") || view() === "back" && !typed("startText")) return;
    const at = now(), r = rec(), to = clamp(end !== null ? end : r ? r.end : snap(at + 7200), at + 60, latest());
    const length = clamp(Math.min(Math.round((to - at) / 60), Math.floor((latest() - at) / 60)), 1, MAX_AFTER);   // 進位後不能蓋到下一個預約
    if (r) return post("end", { length });
    if (lit()) post("start", { title: $("title").value, before: mode !== "back" || start === null ? 0 : Math.round((at - start) / 60), length });
  };
  $("stop").onclick = () => post("stop");
  $("plan").onsubmit = async e => {
    e.preventDefault();
    if (!S || !typed("pStartText") || !typed("pEndText")) return;
    if (!P.number) { put($("pMsg"), t("請選擇頻道")); return $("ch").focus(); }
    const days = REPEAT[P.repeat][1](weekday());
    if (!days.length && planStart() < now() + 120) return put($("pMsg"), t("開始時間已經過了，請改時間或日期"));
    if (await post(P.id ? "reschedule" : "schedule", { id: P.id, number: P.number, start: Math.round(planStart()), length: P.len, days, title: $("pTitle").value }, "pMsg")) {
      resetPlan(); pick("list"); $("tab-list").focus({ preventScroll: true });
    }
  };
  $("pDrop").onclick = () => { resetPlan(); put($("pMsg"), ""); pick("list"); $("tab-list").focus({ preventScroll: true }); };
  document.addEventListener("visibilitychange", () => { if (timer) poll(); });

  if (ctx.library) $("watch").href = ctx.library; else $("watch").hidden = true;
  pick("rec");
  return {
    draw,
    show(online) { if (!S) { guess = online ? "now" : "later"; draw(); } else if (!P.used) { planNext(); draw(); } clearInterval(timer); poll(); timer = setInterval(poll, 5000); },
    hide() { clearInterval(timer); timer = 0; if (studio) studio.hide(); if (tab === "clip") pick("rec"); }
  };
};
