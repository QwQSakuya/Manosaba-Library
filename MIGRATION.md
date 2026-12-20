# 建置與切換手冊

## 本機

舊站基線 v1 位於 a31583c，包含兩份本機審判標註。嵌套的 Trial Tagger 是獨立倉庫，盤點時為 792f0d8。舊部署腳本、忽略的本機工具、遊戲原檔和私有設定集需另外保管。

在倉庫根目錄執行 npm ci、npm run check、npm run build、npm run preview。新版入口在 src/pages/index.astro，輸出在 dist/。根目錄 index.html 仍供舊站參照。預覽版本設有 noindex。

GitHub Pages 子路徑建置可在 PowerShell 設定 $env:SITE_BASE = '/Manosaba-Library/' 後執行 npm run build。部署於根域前將 SITE_BASE 設為 '/' 並重新建置。檢查首頁首圖、縮圖、React 水合及字體請求。

## 發布時

1. 先核對 git status、遠端 main 與 v1 指向。保存 R2 web/ 目前版本、域名映射和 Pages 設定，核對既有素材仍可讀。
2. 將舊版 v1 發布至獨立存檔位置。新版建置只取 dist/，只把正式授權的素材放入公開輸出。原 deploy.bat 和 tools/deploy.ps1 會提交工作目錄、推送 main 和同步舊站，tools/sync_r2.py 也未涵蓋新版 dist。
3. 在 beta.manosaba-library.com 驗收，使用獨立部署位置。檢查主站、cn 副站、GitHub Pages 的 /Manosaba-Library/ 子路徑、跨來源圖片及音訊。預覽、主域、備援的瀏覽器儲存各自獨立。
4. 保持 act01.html 和 act02.html 的 #node-<id>，gallery.html#workshop、workshop.html、?open=<ID>&wakeup=1、player.html?id=<ID> 等舊入口可達。測試 BroadcastChannel 的 ms_player 訊息以及舊版偏好和播放狀態。
5. 正式切換前驗證全部舊入口、清除正式頁的 noindex、核對 R2 路徑及快取。記錄版本與切換時間。若關鍵功能故障，將入口切回已驗證的舊發布版本，保留新版本及原始資料供排查。

## 立繪工坊素材

新版工坊以網站基底下的 chara/ 讀取 index.json、角色清單和圖層。本機建置前請將已有的 R2 web/chara/ 鏡像放入 public/chara/，或在發布環境將 chara/ 對應到同一素材目錄。此鏡像不隨 Git 分發。
