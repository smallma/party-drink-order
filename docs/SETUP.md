# 架設自己的 Kura 酒吧

想先試一輪點酒流程，只需 Git、Node.js 20 以上與 npm。要讓朋友用各自的手機掃碼，再準備自己的 MongoDB Atlas 和 Vercel 帳號。

## 1. 本機試玩

在終端機執行。如果已經下載專案，直接從專案根目錄執行 `npm ci` 即可。

```sh
git clone https://github.com/smallma/party-drink-order.git
cd party-drink-order
node --version
npm ci
npm test
npm run dev
```

請使用沒有設定 `MONGODB_URI` 的終端機。本機啟動時會自動開暫存 MongoDB 並寫入範例酒譜；第一次使用要能下載 MongoDB 執行檔。若提供了資料庫連線，開發腳本會對該資料庫執行 seed，請只連開發專用資料庫。

終端機印出網址後，開啟 [客人頁](http://localhost:3000/p/demo-night)，以虛構名字點一杯；另一個分頁開啟 [吧台](http://localhost:3000/p/demo-night/bar)，按「開始做」再按「出杯」。客人頁應出現相同的取酒號碼。完成後按 Ctrl+C 即可結束。

## 2. 準備雲端資料庫

在自己的 Atlas 專案建立叢集與資料庫使用者，授予該使用者對應資料庫的讀寫權限，並在 IP Access List 允許部署環境的連線來源。若使用固定出口 IP，填入該出口位址。叢集選 **Connect → Drivers → Node.js**，複製提供的 URI，將密碼佔位符換成資料庫使用者的密碼。密碼中的保留字元必須做 URI 編碼。[Atlas 連線步驟](https://www.mongodb.com/docs/atlas/driver-connection/)

預覽與正式場次請用各自的資料庫，例如用 `MONGODB_DB` 分別指定 `party_preview` 與 `party_live`。把連線字串保存在密碼管理工具或部署平台。交給 AI 時，只需告知變數是否已設好。

## 3. 部署到自己的 Vercel

以下從已下載的專案根目錄操作。先登入 Vercel，再選自己的 team 和新專案。專案根目錄用目前目錄，框架用 Other。保留根目錄的 `vercel.json`，它已設定靜態檔案目錄、API 與頁面路由。

```sh
npx vercel login
npx vercel link
```

在 Vercel 專案的 **Settings → Environment Variables** 設定以下變數。Preview、Production 分別選取環境。金鑰由擁有者在平台直接填入。

| 變數 | 要填什麼 |
| --- | --- |
| `MONGODB_URI` | 該環境的 Atlas 連線字串 |
| `MONGODB_DB` | 資料庫名稱，省略時為 `party` |
| `ADMIN_KEY` | 自行產生的長隨機密碼，保護管理 API。雲端部署前必填 |

先建預覽並核對環境。部署輸出會顯示網址，`inspect` 的目標應為 Preview。

```sh
npx vercel env ls preview
npx vercel deploy --target=preview
# 將網址換成上一行輸出的部署網址
npx vercel inspect "https://YOUR-PREVIEW-DEPLOYMENT.vercel.app"
```

### 驗收

若預覽有 Vercel Deployment Protection，登入該專案有權限的 Vercel 帳號後，用瀏覽器在同一個部署網址檢查：

| 路徑 | 預期結果 |
| --- | --- |
| `/` | 總入口可選擇示範場次 |
| `/api/party/demo-night` | HTTP 200，有酒單資料。新資料庫會在首次連線時初始化 |
| `/p/demo-night`、`/p/demo-night/bar` | 點酒與吧台都能載入；在預覽資料庫可重做本機的點酒及出杯驗收 |
| `/api/admin` | 直接開啟且沒有提供管理金鑰時，應回 HTTP 401；若回 200，請設定該環境的 `ADMIN_KEY` 並重新部署 |

要正式開桌時，確認 Production 的三項設定與資料庫名稱，再執行：

```sh
npx vercel env ls production
npx vercel deploy --prod
```

用正式網址重做上表的唯讀檢查。從總入口選好場次，再開「掃碼桌卡」，用手機確認能進入該場點酒頁。若環境變數有更動，重新部署才會套用。[Vercel 部署指令](https://vercel.com/docs/cli/deploy) · [環境變數指令](https://vercel.com/docs/cli/env)

### 常見卡點

- **頁面開得起來，酒單 API 卻回 500**：核對 Vercel 環境、URI 中的密碼佔位符、Atlas 資料庫權限及網路允許清單，再查該部署的函式紀錄。分享紀錄前請遮掉憑證。
- **手機掃碼連到 localhost**：從手機能連線的部署網址開啟桌卡再列印。
- **管理後台與吧台權限**：`ADMIN_KEY` 保護管理 API；知道吧台網址的人可以操作訂單。本專案適合成員互信的聚會。

## 可直接貼給 AI 的任務

> 請依本儲存庫的 docs/SETUP.md，在乾淨目錄安裝依賴、使用暫存 MongoDB 執行測試並啟動本機服務。核對點酒頁、吧台和場次 API，回報實際可開啟的網址與結果。如果我要求雲端部署，先確認我指定的 Vercel 專案與目標環境。讓我自己在平台輸入 MONGODB_URI 和 ADMIN_KEY，不要讀出、列印或提交它們。完成 Preview 驗收後回報；只有我要求正式部署才執行 Production 步驟。
