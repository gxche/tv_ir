# TV Remote — Owncast 紅外線遙控外掛

把機上盒接到 [Owncast](https://owncast.online) 直播，再用這個外掛讓觀眾直接在直播頁上轉台、開關機。紅外線由 Arduino 發射。

外掛會接管整個觀看頁，換成全黑滿版的電視介面：

- 手機直放時上下滑動換台，會先預告要轉到哪一台，放開才送出
- 頻道表、數字鍵、OK 與方向鍵、開關機（關機要按兩次）；學過的返回、資訊、節目表、聲音、喜愛 1–5 也會出現在「按鍵」
- 選用：別的服務從畫面認出頻道後可以回報，觀看頁會改成實際的頻道，見「回報實際頻道」
- 聊天室：手機直放時電視在上、聊天在下；橫放與電腦在右側
- 有新的聊天訊息時，聊天鍵顯示未讀數字（系統訊息不算，最慢約 5 秒更新）
- 繁體中文與英文，依瀏覽器的首選語言切換；網址加 `?lang=en` 或 `?lang=zh` 可指定。後台設定頁只有中文。Owncast 聊天寫死的英文也會一併換成中文
- 選用：裝成手機、平板、電腦的 App（PWA），沒有網址列、有專用圖示，連不上時顯示說明並自動重試，見「裝成 App」
- 隱藏 Owncast 的使用者選單（改名、Authenticate）
- 選用：要登入才能操作（service 的 `LOGIN_URL`），沒登入只能看，見「登入」
- 選用：接錄影服務（service 的 `REC_LOCK_URL`、`REC_API_URL`）。錄影中顯示結束時間並停用轉台與關機，觀看頁多一個「錄影」鍵，可立即錄影、剪下播過的片段、預約、編輯自己的預約、看清單
- 按「開機」的人上線後自動播放（瀏覽器擋聲音時先靜音）；播放卡住 12 秒會自動重新載入串流；關機後播完緩衝才顯示「休息中」
- 後台「遙控器設定」分頁：學習實體遙控器的按鍵、編輯頻道表

> 預設能打開直播頁的人都能轉台和關機，而且所有觀眾看到的畫面會一起換。請只在家用網路或 VPN 內使用，或設定登入。**只填 `LOGIN_URL` 只會藏起按鈕，擋不住直接送出的請求**，一定要連反向代理一起設。

## 架構

```
觀看頁 ─→ Owncast（plugin/）─→ 遙控服務（service/）─USB→ Arduino（firmware/）─紅外線→ 機上盒
```

| 路徑 | 內容 |
|---|---|
| `plugin/` | Owncast 外掛：觀看頁介面、後台設定頁、轉送指令 |
| `service/` | 遙控服務（Python、Docker），負責序列埠、按鍵碼與頻道表 |
| `firmware/tv_ir/` | Arduino 韌體 |
| `build_plugin.py` | 把 `plugin/` 打包成 `tv-remote.ocpkg` |
| `build_icons.py` | 重畫 App 圖示（要 Pillow，只有改圖才需要） |
| `examples/` | 登入用的反向代理範例 |
| `tests/` | 用假的 Arduino 測試服務 |
| `DESIGN.md` | 介面設計規則 |

## 需求

- Owncast 0.3.0（在此版本開發與測試；介面依賴它的頁面結構，其他版本可能要調整），以 Docker 執行
- 接 Arduino 的 Linux 主機，與 Owncast 同一台
- Arduino Uno、紅外線發射模組、紅外線接收模組
- 遙控器須為標準 NEC 格式，其他格式韌體無法重送

直播畫面的來源（例如 HDMI 擷取卡推流）與錄影服務不在這個專案內。錄影服務只需在 `REC_LOCK_URL` 回傳 `{"recording": {"end": Unix 秒數}}`，沒在錄影則回傳 `{"recording": null}`；可另附 `"upcoming": {"start": Unix 秒數, "number": 台號}`；兩者都可加 `"utc_offset": 秒數`，時刻就照那個時區顯示，觀看頁會提示即將自動轉台。錄影服務自己要轉台時帶 `X-Recorder: 1` 標頭，直接呼叫 service 即可略過鎖定。

### 回報實際頻道（選用）

用實體遙控器換台時網頁不會知道。能從畫面認出頻道的服務可以在同一個 Docker 網路內回報：

```sh
curl -X POST -H "X-Recorder: 1" http://tv-remote:5000/observed/5
```

只更新顯示，不送出任何按鍵，錄影中也接受。沒有 `X-Recorder` 標頭回 403；剛從網頁轉台或按鍵的 20 秒內，回報不同的台號會回 409（畫面可能還是舊的），請稍後再送一次。外掛不轉送這個路徑與標頭，從外面呼叫不到。`/state` 的 `observed` 表示目前頻道是這樣得知的。

## 安裝

### 1. Arduino

| 模組 | VCC | GND | 訊號腳 |
|---|---|---|---|
| 接收器（學習用） | 5V | GND | OUT → **D6** |
| 發射器 | 5V | GND | IN → **D8** |

在 Arduino IDE 安裝 `IRremote` 函式庫，開啟 `firmware/tv_ir/tv_ir.ino`，選 Arduino Uno 後上傳。發射器要對著機上盒。

### 2. 遙控服務

在 Owncast 主機上：

```sh
cd service
cp .env.example .env     # 依註解改成自己的序列埠與網路名稱
mkdir -p data            # 擁有者要和 .env 的 PUID／PGID 相同
docker compose up -d --build
```

服務不對主機開埠，只有同一個 Docker 網路內的 Owncast 連得到。

### 3. 外掛

```sh
python build_plugin.py   # 產生 tv-remote.ocpkg
```

到 Owncast 後台的外掛頁上傳 `tv-remote.ocpkg`，啟用並同意權限。

### 4. 學習按鍵與頻道

在後台打開「遙控器設定」，按一次「依序學習未完成的按鍵」，把遙控器對準接收器照提示一個一個按；學到會嗶一聲並自動換下一個，沒有的按鍵按「跳過」。再填入頻道表。數字鍵 0–9 都學完才能直接選台。

| 按鍵 | 觀看頁 | 原因 |
|---|---|---|
| 電源、頻道、OK、方向鍵、數字、返回、資訊、節目表、聲音、喜愛 1–5 | 學過就顯示 | |
| 掃描 | 只在後台 | 會重新掃描頻道 |
| 省電 | 只在後台 | 可能關機 |
| 畫面 | 只在後台 | 會改變所有人看到的比例 |
| 音量、靜音 | 只在後台 | 直播和錄影的聲音會變小或消失 |

只在後台的按鍵，外掛也不接受觀看頁送來的請求。錄影中所有按鍵都停用。

學不起來時，頁面會說明是哪一種：

| 收到的訊號 | 結果 |
|---|---|
| 標準 NEC | 學會。裝置碼和數字鍵不同時會註明可能是給電視用的 |
| 其他格式（例如電視的音量鍵） | 韌體讀得到但送不出去，不會儲存，請跳過 |
| 認不出格式 | 可能是距離太遠或干擾，再按一次 |
| 沒有訊號 | 按鍵可能沒有設定，不會發射。連續約一分鐘沒訊號會暫停 |
| 和學過的按鍵相同 | 不儲存，請確認按對按鍵 |

## 更新外掛

打包後重新上傳。若直接覆寫主機上的 `.ocpkg`，執行中的外掛會失效（`not a valid zip file`），要到後台停用再啟用，或按外掛列表的「重新加載」鍵。按鍵碼與頻道表存在 `service/data/`，不受影響。

## 登入（選用）

外掛本身不驗證身分，要靠 Owncast 前面的反向代理。nginx 加 Authentik 可以直接改 [`examples/nginx-authentik.conf`](examples/nginx-authentik.conf)；其他組合請自行做到以下幾點：

| 設定 | 結果 |
|---|---|
| 都不設（預設） | 能打開直播頁的人都能轉台、關機；後台設定頁仍要 Owncast 管理員密碼 |
| 只填 `LOGIN_URL` | 按鈕藏起來，但直接送請求仍能操作，**不算有權限控管** |
| `LOGIN_URL` 加反向代理 | 沒登入只能看 |

代理必須做到：

- `GET /plugins/tv-remote/api/state`：任何人可讀；已登入時加上回應標頭 `X-TV-User: 帳號`。
- `/plugins/tv-remote/api/` 其餘路徑、`/ws`、`/api/chat`、錄影服務：沒登入回 401。
- 沒登入時把 `/` 與 `/api/config` 的 `chatDisabled` 改成 `true`，`/api/chat/register` 回 `{}`（回錯誤會讓 Owncast 整頁顯示故障）。
- 已登入時，`/api/chat/register` 帶 `X-Forwarded-User: 帳號`，聊天名稱就是帳號。
- 不能讓人直接連到 Owncast 的埠，否則以上都能繞過。

選用 `KEEPALIVE_URL`：登入系統若是「一段時間沒用就登出」，只看電視不會算在使用。填上一個打開就會延長登入的網址，觀看頁在開頁時與開著的每 4 小時會在背景送一次 GET（帶登入系統的 cookie，不讀回應）；送不出去就略過，不影響播放。分頁在背景時不送。登入系統要和觀看頁在同一個主網域，否則瀏覽器可能不帶 cookie。

設好後先確認沒登入時真的會被擋，要回 401：

```sh
curl -i -X POST -H "X-TV-Remote: 1" https://tv.example.com/plugins/tv-remote/api/key/ok
```

## 裝成 App（選用）

觀看頁要用 HTTPS 打開，並在反向代理加三條規則（[`examples/nginx-authentik.conf`](examples/nginx-authentik.conf) 的「裝成 App」）：

| 網址 | 改成 | 原因 |
|---|---|---|
| `/sw.js` | 外掛的 `/plugins/tv-remote/sw.js` | service worker 要放在網站根目錄，範圍才是整頁 |
| `/serviceWorker.js` | 404 | Owncast 每次開頁會在同一個範圍註冊兩支，互相取代。這支只管推播 |
| `/manifest.json` | 外掛的 `/plugins/tv-remote/manifest.json` | 名稱、圖示、獨立視窗 |

沒加也不影響看電視，只是沒有快取與斷線說明頁。Owncast 的瀏覽器推播通知會因此失效。

- **安裝**：Android、電腦的 Chrome 與 Edge 會出現「安裝」鍵；iPhone、iPad 用 Safari 的「分享 → 加入主畫面」。裝好或按過關閉後不再提示。
- **快取**：只存 `/_next/static/` 裡檔名帶雜湊的介面檔。首頁、外掛的腳本與樣式、API、直播、登入、下載都不經過快取，所以更新外掛後重新打開就是新版。
- **自動更新**：App 可能好幾天沒有重新載入。回到畫面時會比對 `build.json`（打包時產生），外掛換過、而且沒在播放也沒在操作，就自動重新載入。
- **停用**：把代理的 `sw.js` 改指到 `sw-off.js` 再重新載入代理。各裝置打開觀看頁後會清掉快取、不再攔截，最晚第二次打開時生效；改回來就恢復。
- 換圖示或 `manifest.json` 時，要把 `pwa.js` 的 `V` 加一，因為 Owncast 讓瀏覽器快取外掛的檔案一個月。

## 使用限制

- 轉台後直播畫面約十幾秒才跟上，這是編碼與 HLS 緩衝的延遲。
- 用實體遙控器轉台時，網頁不知道目前是哪一台，除非有接「回報實際頻道」。
- 從網頁打開節目表後再選台，會先送「返回」關掉它；用實體遙控器打開的不會知道。
- 選台會送出補零的三位數，例如第 2 台送 `002`。
- 電源是同一個切換鍵，機上盒已開機時再送一次會變成關機。

## 開發

```sh
python -m unittest discover tests
node --test tests/plugin.test.js tests/sw.test.mjs
```

早期版本是在 Windows 執行的獨立網頁遙控器，已由本外掛取代，仍可從 commit `4501e45` 取得。
