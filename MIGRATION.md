# 建置與切換手冊

## 本機

舊站基線 v1 位於 a31583c，包含兩份本機審判標註。嵌套的 Trial Tagger 是獨立倉庫，盤點時為 792f0d8。舊部署腳本、忽略的本機工具、遊戲原檔和私有設定集需另外保管。

在倉庫根目錄執行 npm ci、npm run check、npm run build、npm run preview。新版入口在 src/pages/index.astro，輸出在 dist/。舊版 HTML 只保留在 v1 分支。開發模式及以 PUBLIC_PREVIEW=true 建置的預覽版本設有 noindex，正式建置預設可索引。

GitHub Pages 子路徑建置可在 PowerShell 設定 $env:SITE_BASE = '/Manosaba-Library/' 後執行 npm run build。部署於根域前將 SITE_BASE 設為 '/' 並重新建置。檢查首頁首圖、縮圖、React 水合及字體請求。

## 發布時

1. 先核對 git status、遠端 main 與 v1 指向。保存 R2 web/ 目前版本、域名映射和 Pages 設定，核對既有素材仍可讀。
2. 將舊版 v1 發布至獨立存檔位置。新版建置只取 dist/，只把正式授權的素材放入公開輸出。原 deploy.bat 和 tools/deploy.ps1 會提交工作目錄、推送 main 和同步舊站，tools/sync_r2.py 也未涵蓋新版 dist。
3. 在 beta.manosaba-library.com 驗收，使用獨立部署位置。檢查主站、cn 副站、GitHub Pages 的 /Manosaba-Library/ 子路徑、跨來源圖片及音訊。預覽、主域、備援的瀏覽器儲存各自獨立。
4. 保持 act01.html 和 act02.html 的 #node-<id>，gallery.html#workshop、workshop.html、?open=<ID>&wakeup=1、player.html?id=<ID> 等舊入口可達。測試 BroadcastChannel 的 ms_player 訊息以及舊版偏好和播放狀態。
5. 正式切換前驗證全部舊入口、確認正式頁沒有 noindex、核對 R2 路徑及快取。記錄版本與切換時間。若關鍵功能故障，將入口切回已驗證的舊發布版本，保留新版本及原始資料供排查。

## 立繪工坊素材

正式站工坊直接從 https://r2.manosaba-library.com/web/chara/ 讀取索引、清單和圖層。本機透過 `npm run dev` 或 `npm run preview` 使用 localhost 或 127.0.0.1 時，由 Vite 轉送 `/web/chara/` 到同一個公開目錄。需要網路連線，一般靜態檔案伺服器不提供這個轉送。測試使用倉庫內 tests/fixtures 的資料，無需建立本機 public/chara/ 鏡像。

## 驗收

先執行 npm run check 和 npm run build，再執行 npm test。瀏覽器測試使用 Chromium，可透過 CHROMIUM_PATH 指定本機執行檔，或執行 npx playwright-core install chromium --only-shell。測試流程沿用建置時的 SITE_BASE。
