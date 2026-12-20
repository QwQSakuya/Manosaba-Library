# 視覺與互動依據

## 已選定的方向

- 頁碼、縮圖編號和進度數字使用直立、等高、等寬數字（lining-nums tabular-nums），採用系統無襯線字體。切換場景時箭頭位置需穩定。
- 記憶劇場以紅毯長廊開場。場景佔滿畫面，頂端常駐四個入口。左下保留舊版場景名及原圖入口，右下用弧形縮圖列切換前後場景。手機可橫滑。這版構圖待站主確認。
- 選景先展開單排，再進入完整圖集。選圖或點選圖名後，滾輪沿新分類繼續瀏覽。單張預覽與劇情觸發圖在首次切換時返回原位置。快速連翻先顯示縮圖，停下後替換為大圖。
- 角色設定入口採「十三人之書」。移除遮擋拱窗的大字，以彩窗、主角卡面和下方姓名為視覺焦點。保留扇形展牌、快速滾動跟隨、回彈、金箔、翅膀左右鏡像及卡牌至詳情的轉場。側卡用實色遮光以免背景穿過人物。
- 預覽背景權重為 Background_013_001 90%、Still_700_001 8%、Still_020_001 2%。最後一張受防劇透限制，未解鎖時權重歸回第一張。切換人物保持同一背景。權重可調。
- 原型 E 的連續展開畫幅作為「長卷」。時間軸採水平延伸，垂直方向容納分支，區分結局、審判、證物和選擇。切換模式保持同一句。
- 全站採深淺雙主題，預設深色。控制大字、裝飾密度及長文行寬。手機保證文字可讀和操作空間。
- 只計算 box nnk 頭像按鈕的四次點擊，站名獨立負責回首頁。蝴蝶點擊播放原語音，保留在畫面內反彈的艾瑪貼圖，不顯示擬聲文字。保留方向鍵彩蛋。沉浸、效率模式均可觸發。

## 全站排版與操作

- 中文標題與正文用 Noto Serif SC，英文展示字用 Bodoni Moda，數字和工具文字用 Manrope。三者經 npm 鎖版、自託管，遵循各自套件內的 OFL 授權。十三人之書卡面題字保留原設計。
- 目錄、設定、搜尋與檔案以跨頁呈現。寬螢幕左頁使用人物和玫瑰窗，右頁以內容層級安排閱讀順序。窄螢幕改為橫幅和單欄，矮屏以操作空間優先。人物、標題與控制項依序進場，減少動態時直接顯示。懸停或鍵盤聚焦可以預覽，所有必要操作都能用觸控完成。
- 圖譜與閱讀器的章節選擇器由共用頁首的 `story-context` 插槽入口，不再放回 `.atlas` 的堆疊層；淺色主題保留不透明頁首而仍可開啟章節。
- 中文閱讀模式可逐句展開所選句的日文原文；原文以附註樣式置於句下，切換全日文再切回保留展開及行定位。
- 劇情回放沿用台詞生成器的官方 ADV 對話框構圖：UI_Adv 花紋框、菱形名牌、染色首字、底線與續行菱形，只顯示 CG 與 GUI，不顯示角色立繪。原生台詞以白色襯線字排在框內；右上只留「◇ 菜單」，展開才見上句／暫停／下句、聲量、Auto、返回。普通分歧改成遊戲風格的刻線選項，答完保留 Auto；壞結局到 BAD 節點後可「回到分歧」。手機重新對齊名牌與文字，框緣漸隱；完整 portrait 重組列為下一輪。
- 檢查從首頁進入功能後的每個狀態，包括展開的選擇器、無結果、片單為空、來源和閱讀分支。閱讀器保留可定位的行號，以字距、留白與頁邊標記引導閱讀。連續旁白保留輔助技術標籤，不重複顯示標題。
- 參考站主指定的 [Awwwards GSAP 選集](https://www.awwwards.com/websites/gsap/)。以 [Quynh Folio](https://quynh.moe/) 的動態刻度、[CIELIA 京都](https://cielia.com/m/kyoto/) 的構圖與 [Maison MG](https://www.maisonmg.events/en/) 的字級對比為研究對象。視覺取材限專案內可用資產和原創圖形。

## 人物完整檔案（2026-12-19）

- 角色檔案由三個基本欄位擴成「卷宗」：人物小傳 → 日常與檔案（15 欄清單，桌機三欄／390 兩欄）→ 關係線索 → 劇透閘門 → 出處。每段開頭標示設定集頁碼；關係線索另標 BWiki 劇情或設定集頁。
- 劇透資料（心理創傷、情結、魔女化的原罪／魔法／覺醒前後）預設不在 DOM 裡，按「揭開這一頁」才出現，按「重新封存」收起；經關係連結切到另一個人的檔案時會自動重新封存。
- 命名角色才做可點關係：二階堂希羅↔櫻羽艾瑪、夏目安安→蓮見蕾雅／佐伯米莉亞等；未點名者據實留白，不用推測補網。Ema 的 BWiki 魔法欄「不明……魔女殺手」與設定集 p.8「魔女殺手」措辭差異記在出處備註，不強行統一。
- 資料來源是站主本地 56 張設定集掃描（OCR 快取只在 `_prototypes`）；13 人都以書頁與刊載頁碼為準。BWIKI 與 Wikipedia 連結放在可展開出處，BWIKI 頁面 2026-12-19 可達。引用區分官方設定集、社區 BWiki、官方刊物頁碼，不把玩家考究冒稱官方。
- 樣式上以卷宗編號、頁碼、細線與小號大欄標組成紙本檔案；不使用卡片堆疊。實作勿在卷宗內使用 `<header>`／`<section>`，會撞到劇場的全域版面規則；用 div 區塊。舊 `.dossier dl` 三欄規則也要在新卷宗內覆蓋。

## 驗收方式

重要頁面在 1440×900、390×844 和窄屏橫向檢查。檢查鍵盤焦點、觸控、連續快速操作、圖片失敗和減少動態效果。畫面與動態交互分別驗收。Phase 0 的 13 景是建置驗證樣本，後續按 ROADMAP.md 接入其餘設計。

## 記錄·規定（舊出口替換，第七輪）

- 以図書館「卷宗」的閱讀節奏代替舊站卡片：大號「記錄·規定」報頭，下方記錄／規定兩個 tab；左邊 sticky 索引（搜尋、按設定／艾瑪的筆記／遺留物與文獻分組），右邊是正文；390 改成單欄，選取條目後捲到卷首。
- 記錄正文用 01、02… 編號的段落，不把文字放回卡片；別名用小斜體框、相關人物用主題色圓點、相關條目與出處用細線。規定以羅馬數字作弱浮水印，章名＋編號條文為兩欄，390 變一欄。
- 防劇透開啟時先看到封面與「揭開檔案」閘門，不把正文掛進 DOM；關閉防劇透才直接顯示。劇透與世界觀資料一致遵守同一個 protect 偏好。
- 深層連結為 `#records/<id>`（改用 history.replaceState 更新），回劇場按 back／ESC／站名；tab 左右方向鍵可切，aria-selected、aria-controls、aria-current、live 搜尋數量都保留。
- 沿用 `data/records.json`，出處「魔女圖鑑·記錄／規定」不改；關係人物連到既有 `#cast` 卷宗，不另造資料。內頁不要用全域 header/section/footer 直接當容器。其他舊站頁面在替換前不比照本頁宣稱完成。

## 證物圖鑑（舊出口替換，第八輪）

- 證物是「證物室／contact sheet」：大字報頭、可搜尋的流式圖網格（1440 六欄，390 兩欄），每張卡是奶油色方紙，左上證物編號、右下紅色蠟封，物件圖片透明底 object-fit contain。列表用 act/chapter 兩層 chip filter；數字由目前可解鎖並符合搜尋的集合計算。
- 防劇透直接綁 story progress，而非整頁閘門：只有 `evidenceUnlock(entry) <= prefs.progress` 才出現在 index，顯示「已解鎖／未解鎖」數量和說明。鎖住的深層連結不開 dialog，入口 hash 被正規化。
- 詳情 dialog 是一張象牙色卷宗紙：左圖、右文（名稱、ID、描述、幕／章／場景／分類四格、關聯審判節點、上下一件）。紙色與外圍深色 gallery 形成對比；dialog 寬 1110，`height:fit-content` 才不會因 inset:0 被撐到 max-height。390 單欄，dialog 376×765，無內部溢出。
- 關聯 node 只把現行圖譜有的 10 個做 `<a href="#story/...">`；資料中的 A1C1PreTrial 以刪線 span 顯示（現行 atlas 無此 node，不造假連結）。dialog 的 ArrowLeft/Right 走目前搜尋篩選後清單；Esc 先由 dialog `cancel` 處理，global Library shortcut 要避開任何 dialog[open]（不然會直接回劇場）。
- 實作：`src/features/evidence/evidence-data.ts`、`Evidence.tsx`、`evidence.css`；depth link `#evidence/<id>`、`history.replaceState`；未新增/修改 evidence 內容（舊資料出處不變）。

## 繪像展廳（舊出口替換，第九輪）

- 「繪像展廳」用寬幅瀑布流（5 欄→390 兩欄）呈現 907 張有圖的 gallery-manifest 原畫；每張以寬高比裁切相框、底下一行標題與分類／原尺寸。初始選 **劇情CG** 而非全部，因為 947 條的 manifest 開頭是細長的 angle 草圖，第一屏看不到代表 CG；全部仍由「全部」chip 或 `#gallery/all` 取得。
- 分類 chips 依原 manifest 的 17 類配字數；缺失的 40 筆角色動作不畫破圖，頁面下方註明「40 條…已隱藏」，不偷改資料。搜尋按標題 / ID / 類別；一次 60 張，顯示更多可續載，避免一次 907 個 DOM。
- `#gallery/<category>/<id>` 為 deep link；關閉 dialog 回 `#gallery/<category>`。防劇透打開且進度未到 12 先見「全部繪像含劇透」遮罩；進度 12 或關掉 protect 直接顯示。遮罩時 deep link 會 pending，揭開後直接開 viewer。
- 原圖 viewer 用深色 full-bleed dialog（寬 1180，390 376px），大圖 contain、底部標題／ID、尺寸與 original path、webp 下載、前後按鈕；Esc 只關 viewer 不會因 Library global shortcut 回劇場。
- 實作：`src/features/gallery/gallery-data.ts`、`Gallery.tsx`、`gallery.css`。保留 `gallery.html` 舊檔作遷移參照；`workshop` 後來在第十三輪改為站內 `#workshop`（見下）。

## 語音與音樂（舊出口替換，第十輪）

- 以「聲音圖書館」的方式編排：大標題、三個 tab（音效／音樂／語音，帶數量）、共用搜尋、音效卡片網格、BGM 編號曲目表、語音以角色圓點＋章節＋檔名＋實測時間成列；內容全用站內 OGG，不需連外。
- 固定底部 mini player：旋轉唱片（播放才轉，減少動態時停）、正在播放、進度細線與時間、播放／暫停。播放中的項目有 accent 邊框與 data-playing；切 tab 保留播放；SFX 播完自然回到暫停。
- 語音時間不用 manifest 的 duration（與音檔相差很大），用 ffprobe 實測 161 件後存 `voice-durations.json`，頁面讀 `seconds`；原 manifest 未改，只在文件標明不一致。語音註明「161 條為精選樣本，完整語音庫外部託管」。
- 實作：`src/features/audio/audio-data.ts`、`Audio.tsx`、`audio.css`。387 個音檔由 import.meta.glob 以 `?url&no-inline` 發出，build 會包含，不要另造 `<audio>` 實例或重新開始每首之間的計時器。

## 素材索引（舊出口替換，第十一輪）

- 「素材索引」是資料庫式清單，不是畫廊：大字報頭、43,144／12.36 GB／三個根目錄的事實列、路徑搜尋、9 類與數量 chips、每頁 100 列的等寬路徑 ledger，行尾只有下載箭頭。將 43k 筆 raw-index 作為 lazy chunk 匯入，不預先建所有 DOM。
- 大表格沒有硬造分享連結到每列，而是以 `#archive/<type>` 分享分類；類型 chip 以 replaceState 更新 hash，切 type 重置 page 1。頁碼輸入／前後／首尾按鈕都在 sticky bottom pager；換頁 scroll 至 `#archive-results` 開頭。
- 桌面有欄標與 grid 列；≤760px 欄標隱藏，列改成 path + download 上排、type + size 下排，維持 346px 寬無橫向溢位。下載走 https://r2.manosaba-library.com + encodeURIComponent 每段 path（抽樣兩個 HEAD 200，不表示 43,144 全部逐一測過）。
- 實作：`src/features/archive/archive-data.ts`、`Archive.tsx`、`archive.css`。資料仍為 `data/raw-index.json`；不把 raw 原檔搬進 repo 或 dist。

## 製作名單（舊出口替換，第十二輪）

- colophon 不是一般制式頁：大標題與引言，五個帶 01–05 編號的區塊，原作版權用職務／姓名對照表，共犯者用雙欄人名，引用資源的 nnk_box 小圖像與作者連到 Pixiv，尾聲將「你」做成全頁最大的字（clamp(150px,22vw,310px)，390 為 120–190px），其後才是貢獻與免責。
- 全內容以舊 credits.html 為底稿，不遺漏任何原名、職務或連結；重複的 Milchu 連結只留一處，原創採用 CC BY-NC-SA 4.0 標準連結。每節保持可掃讀：數字小標、細線、留白，不用卡片牆。
- 路由：`#credits`、標題 `creditsTitle`、menu 內鏈。移除最後的 `credits` external 後，Library.external 只剩 workshop；這不是 #5 全完成，剩下 workshop 要下一輪。

## 立繪工坊（舊出口替換，第十三輪）

- 三欄 atelier：31 位角色列表（可捲動，390 改橫向滑軌）／固定高度 live canvas 舞台（暗色聚光、透明棋盤線、正方形細框）／部件控制。畫布用絕對定位 object-fit: contain；第一版的 natural-size canvas 在 390 溢出，修後 344×487 正好在 346×489 舞台內。
- 資料真實：`public/chara/` 是 R2 chara 的完整 same-origin 鏡像（31 manifests；13 位 layered 的 1072 parts + 18 位 frames 的 437 frames；共 1509 PNG，0.99GB）。R2 沒有 ACAO，不能直接讓 canvas 讀圖，所以整份搬到站內；`workshop-logic.ts` 重現原站的 pickDefault、slot 規則、初始可見性與 order 排序，`Workshop.tsx` 用 HTMLImage→canvas 按 pos/pivot/color 合成。
- 預設 Ema 8 層（Body、雙手、HeadBase01、FacialLineDrawing01、Cheeks01_Normal、Mouth01_Normal_Open、Eyes01_Normal_Open01），5 個 faces/slots select、47 個 checkbox。mask 預設隱藏，取消「隐藏遮罩层」才顯示 2 個 mask checkbox。重設會還原同一組 defaults。frame mode 改用動作 select，把 R2 的 `?? 01` 顯示名清理為 01…，並標 20 frames。
- 「下载 PNG」用 canvas.toBlob（ema 1977×4415, 2.3MB，ema-portrait.png），不是截圖；built preview 用相同本地 PNG 資源。`#workshop/<name>` 可分享；`#workshop` 預設 ema。Gallery 頁頭也加 internal link，目錄七個全是 `#` 內鏈。
- 實作：`src/features/workshop/Workshop.tsx`、`workshop.css`、`workshop-logic.ts`、`tests/workshop.test.mjs`。public/chara 是新的 1GB untracked 資料，要保留來源與體積意識；舊 `assets/workshop.js` 仍保留作為參照。

## 我的圖書館（個人圖書館，第十四輪）

- 它是一個「借閱桌」，不是一排設定表單：大標題、四個 facts（收藏／筆記／阅读进度／只留此機），三個 ARIA tabs 以 hash 分享（#library → saved, /notes, /backup）。
- 收藏是一組可主導順序的掛畫卡（4 欄→390 2 欄）；每張有編號、分類、真 thumb、標題，底部小的在選景中查看／上移下移／移出收藏。用 theatre 的既有 state（choose／shift／toggle），所以不會和選景片單脫節。
- 筆記是「私人讀後記」流的雙欄清單；編輯器就在流上方（title、body、可選已收藏場景），儲存後以 updatedAt 最新排前。搜尋用 normalizeSearch：NFKC、小寫、手寫常用簡繁對照。空清單和空搜尋都有獨立空狀態。
- 備份以兩張卡（01 匯出、02 匯入）呈現；匯入先有候選預覽（日期、saved／notes／progress 數量）才可按「应用备份」。套用前留還原點，匯入成功後 reload 並顯示 flash；recovery 同樣是 reload。舊站 theme 以 inline notice 顯示。
- 實作：`src/features/personal/{personal-store.ts,Personal.tsx,personal.css}`。備份 schema、notes 與 recovery 寫在 DATA_FORMAT.md。
