# TV IR 控制器 — 安裝說明

透過網頁按鈕，用 Arduino + 紅外線發射器控制電視的上一台、下一台、開關機。

---

## 系統需求

| 項目 | 規格 |
|------|------|
| 作業系統 | Windows 10 / 11（64 位元） |
| Python | 3.10 以上 |
| Arduino IDE | 2.x |
| 硬體 | Arduino Uno |
| IR 發射器 | 接 D8 |
| IR 接收器 | 接 D6 |

---

## 第一步　安裝 Python

1. 前往 <https://www.python.org/downloads/> 下載最新版 Python（3.10 以上）
2. 執行安裝程式
   > ⚠️ **重要**：勾選「**Add Python to PATH**」後再按 Install Now
3. 安裝完成後開啟命令提示字元（CMD）驗證：
   ```
   python --version
   ```
   應顯示版本號，例如 `Python 3.12.x`

---

## 第二步　下載專案檔案

將整個 `tv_ir` 資料夾複製到此電腦，例如放到：

```
C:\tv_ir\
```

資料夾內應包含：

```
tv_ir.ino          ← Arduino 程式
server.py          ← 網頁伺服器
requirements.txt
templates/
  index.html
```

---

## 第三步　安裝 Python 套件

開啟命令提示字元，依序執行：

```bat
cd C:\tv_ir
pip install -r requirements.txt
```

出現 `Successfully installed ...` 即代表成功。

---

## 第四步　燒錄 Arduino 程式

1. 安裝 Arduino IDE：<https://www.arduino.cc/en/software>
2. 安裝 IRremote 函式庫：
   - Arduino IDE → 工具 → 管理函式庫
   - 搜尋 `IRremote` → 安裝（作者：shirriff、z3t0、ArminJo）
3. 用 USB 線接上 Arduino Uno
4. 開啟 `tv_ir.ino`
5. 選擇：開發板 `Arduino Uno`、序列埠：對應的 COM 埠（裝置管理員可查）
6. 點按上傳（→），看到「上傳完畢」即完成

---

## 第五步　接線確認

**IR 接收器**（學習用）

| 接收器腳位 | 接到 Arduino |
|-----------|-------------|
| VCC | 5V |
| GND | GND |
| OUT | **D6** |

**IR 發射器**（發射用）

| 發射器腳位 | 接到 Arduino |
|-----------|-------------|
| VCC | 5V |
| GND | GND |
| IN | **D8** |

---

## 第六步　啟動伺服器

1. 確認 Arduino 已用 USB 線接上電腦
2. 開啟命令提示字元：
   ```bat
   cd C:\tv_ir
   python server.py
   ```
3. 看到下列訊息即代表成功：
   ```
   [INFO] Connected to Arduino on COM7
   * Running on http://0.0.0.0:5000
   ```

---

## 第七步　使用網頁介面

在瀏覽器輸入：

| 使用裝置 | 網址 |
|---------|------|
| 本機 | `http://127.0.0.1:5000` |
| 手機 / 其他裝置 | `http://192.168.x.x:5000`（參考伺服器顯示的 IP） |

---

## 第八步　學習遙控器訊號

1. 開啟網頁，依序點按「學習上一台」「學習下一台」「學習開關機」
2. 每次點按後，將遙控器對準 IR 接收器，按下對應按鍵
3. 畫面顯示「學習完成」即可
4. 訊號儲存於 `ir_codes.json`，下次啟動不需重新學習

---

## 開機自動啟動（選用）

1. 建立 `start.bat`，內容如下：
   ```bat
   @echo off
   cd /d C:\tv_ir
   python server.py
   ```

2. 按 `Win + R`，輸入 `shell:startup`，按 Enter 開啟啟動資料夾

3. 將 `start.bat` 的捷徑放入該資料夾

之後每次開機，伺服器會自動在背景執行。

---

## 常見問題

**Q：出現「Arduino not detected」**
A：確認 USB 線已插上，且 Arduino 驅動程式已安裝。到「裝置管理員」→「連接埠」確認有 COM 埠出現。

**Q：出現「pip 不是內部命令」**
A：Python 安裝時未勾選 Add to PATH，請重新安裝 Python。

**Q：網頁打不開**
A：確認 `server.py` 仍在執行中，且防火牆未封鎖 5000 埠。

**Q：按鈕按下後電視無反應**
A：重新學習一次，學習時遙控器距離 IR 接收器約 5–10 公分。
