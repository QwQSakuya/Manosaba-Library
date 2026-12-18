# 靜態網站架構

## Phase 0 已接通

Astro 產出靜態 HTML，React 只在需要互動的區域啟用，TypeScript 採嚴格模式。src/pages/index.astro 載入標題、首圖與記憶劇場。src/features/theatre/scenes.ts 在建置時解析 13 組場景，缺檔會中止建置。Theatre.tsx 處理滑動、鍵盤、滾輪與縮圖。樣式位於 src/styles/theatre.css。

目前由 Vite 打包這組本機素材，以驗證離線建置和子路徑。正式版以 R2 為大檔來源，來源參照 data/r2-config.json。靜態 HTML 與資源 URL 需要分別處理站台 base 及素材根目錄。

## Phase 1 導航與偏好

首頁在同一個靜態入口下使用 #theatre 和 #cast。src/components/Library.tsx 保存當次瀏覽的場景、角色及對話框狀態，原生 dialog 管理焦點。正式站的舊模組透過另開連結過渡。偏好存入 manosaba.ui.v2，無法使用 localStorage 時保留本次工作階段的操作。src/i18n/interface.ts 只處理介面文案。

src/features/cast/fan.ts 管理拖牌、滾輪、鍵盤及動畫，靜止時停止請求動畫幀。搜尋選角透過 choose 設定目標，經過的角色只更新 React 顯示。基本欄位沿用本機角色原型與出處索引，原圖不打包。src/features/secrets 沿用舊站彩蛋音效與跳轉，蝴蝶語音由 R2 提供。

## 目標架構

1. 作品設定檔指定作品 ID、品牌、語言、素材根目錄與周目。首個作品為 manosaba。每個作者可用自有資料建置獨立網站。
2. 建置流程校驗劇本、標註、Wiki、媒體事件，輸出依作品、語言、周目及章節切分的資料與搜尋索引。頁面以固定 ID 取資料，詳見 DATA_FORMAT.md。
3. 長卷、時間軸和回放共享閱讀位置。時間軸以可見區域渲染、縮放分層及背景排版控制成本，先用 441 節點測量，再決定 PixiJS、ELK.js 等依賴。文字閱讀和鍵盤導航保留可存取的 HTML。
4. 劇情播放器管理 Auto、選項、歷史、音訊及媒體事件。語音、BGM、環境音、音效各有音量。切換節點取消未完成的載入和計時器。回放時暫停站內背景播放器，離開時依原狀態恢復。
5. IndexedDB 以作品 ID 分區保存個人資料。匯入前驗證版本、預覽差異並使用交易，保留可回復備份。來源網域之間用 JSON 手動搬移。
6. 導航分為記憶劇場、劇情圖譜、角色設定、世界觀、素材庫、創作者工坊、我的收藏、關於本站。全站共用搜尋、閱讀進度與音樂控制。
