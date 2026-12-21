# 主站與 Trial Tagger 資料契約

## 現行輸入

- data/act01.json 與 act02.json 的 nodes 共 441 個，含 35 個章節節點。引用用既有 node.id、parentId、nextId。對話位置採作品 ID、node.id、dialogue.label 組合。現有 33,706 條台詞的 label 可對應日文與簡中來源。
- 24 個日常選擇節點用 choices[].leadsTo、isBadEnd 判定去向。continue 取 nextId，跨章銜接及選擇出現時機另需核查。
- data/annotations.act01.json 有 443 個鍵，act02 有 436 個。由 dialogue[].objectionLinks[].choiceId 對應 trialChoices。保留 optionId、parentChoice、requiresChoice、siblingChoiceIds、resultRange 首尾 label、證人和證物分支、遞迴 childBranches、特殊狀態、壞結局與備註。
- isCorrect 可能是 true、false、neutral 或未標註。正確性不足以判斷播放順序。0205Trial20 有需要依照備註先完成的選擇，應納入循環測試。
- 舊版完整備份 entries 包含每檔 annotations、dialogueAnnotations、linkMerges。單檔標註和按周目合併的發布資料欄位不同。textfinder 片段使用 choices 陣列。舊合併器依 01、02 前綴分流，重複 ID 可能覆蓋。
- 舊 import_story.py 匯入日常和壞結局，略過審判。新流程須補齊審判文本、標註及選擇關聯。
- 目前 voice-map 直接匹配 25,856 行。以 voice-full 額外匹配 332 行為待驗證候選。未配音的旁白用可調閱讀速度。

## Phase 2 圖片索引

src/features/theatre/references.json 是 node.id 到有序、不重複的圖庫 ID 陣列。可用 UnityPy 1.25.4 執行 `python scripts/theatre_index.py <StreamingAssets/aa/StandaloneWindows64>` 重建。建置網站不依賴 Steam 安裝。工具從 ModifyBackgroundExtended 指令找出重複記錄的數字常值，按 Stills 圖層區分背景與插圖，未解出的動態別名留待核對。此索引不含台詞、逐句位置或條件分支，不會覆蓋原始劇本及標註器資料。

閱讀器可在觸發點向 window 發出 `manosaba:story-cg` 自訂事件，detail 例如 `{"node":"0101Adv04","id":"Still_010_001"}`。首頁只接受該節點引用過且在進度範圍內的劇情 CG。Phase 4 已用第一章開頭的實際閱讀定位驗收。

## Phase 3 靜態資料契約

所有輸出含 schemaVersion 2 和 work。定位使用 work、act、node.id 及 dialogue.label，若同一提示在同一腳本出現多次，另存演出 cursor。兩周目重用 Common 系列 ID，禁止扁平合併。章節採父節點關係，0205Adv06 至 09 隸屬 act02/06。

原始 nodes 與發布標註分欄保留。objections 優先按標註器 optionId 取出所有對應選項，再退回有效的舊 choiceId。0205Trial20 的第四處異議同時指向 Choice007 和 Choice008，仍須按原備註處理循環。parentChoice 可附 __ev_ 或 __wit_ 及從零起算的巢狀分支索引。scripts/annotations.mjs 支援備份、單檔、合併檔和片段的同格式往返，保留未知欄位。重複 ID 記錄兩個位置與差異欄位。跨格式匯出會拒絕有損轉換。

重建時從專案根目錄依次執行 `node scripts/story_locales.mjs <本機雙語劇本目錄>`、`python scripts/story_media.py <StreamingAssets/aa/StandaloneWindows64>`、`python scripts/theatre_index.py`。需要 UnityPy 1.25.4。建置時核對標籤順序的 SHA-256，避免劇本更新後繼續套用舊的演出位置。中日文專有標記需交給閱讀器白名單處理。

演出檔按 node.id 提供 prints、voices 及 events。order 指抽取順序，line 為來源位置，cursor 為此前已出現的文字指令數，after 與 before 是相鄰標籤。op、ref 保留指令種類與參照，音訊另列 channel 和檔案路徑。BeginIf 保留條件文字，禁止以 JavaScript 直接求值。script、auxiliary 和 cross-act 連線只是腳本中的跳轉目標。日常選項取 choice 連線與提示位置，不能把 nextId 當成所有選項的共同結果。

待核實項目見 story/audit.json。Sfx_87 出現在兩周目的 CommonBad02，0205Adv08 有一條沒有音樂 ID 的 PlayBgm，0206Trial02 的 Bgm_47_1 只找到 Intro。0201Bad01 有未指名的圖層操作，0205Adv05 的 Toast_111 僅有日文，0103Trial07_Choice001 尚未判定正誤。系統保留這些項目，沒有補寫台詞、音訊或判決。

Wiki 來源記錄條目、作者或社群、URL、引用位置、授權、查閱日期與劇透範圍。設定集照片檔名和印刷頁碼分開記錄。

## Phase 4 導覽位置

新版入口為 `#story/act01/0101Adv05/timeline` 或 `#story/act01/0101Adv05/scroll`，閱讀定位例如 `#story/act01/0101Adv05/read/0101Adv05_Narrative011/scroll`。末段記錄返回方式。日常壞結局返回時用 choice 定位到選項前一句。舊版 act01.html 和 act02.html 以 #node- 加上節點 ID 轉址，仍受已完成章節限制。

導讀短標題、第一章選圖及審判首句發言者放在 src/features/story 的 atlas.ts 與 captions.ts。僅供 UI 導覽，不回寫舊劇本或標註器。含 Common_Return 的 trialChoices 長度不等於可查的異議總數。0103Trial07_Choice008、0202Trial04_Choice004 的原標註缺少 resultRange。閱讀器依原文與演出命令補上範圍，修正集中在 src/features/story/trial.ts，不改動標註器的輸入與輸出。

### 審判播放

主站另讀取 data/debate-layout.json。可用 `node scripts/debate-layout.mjs <本機劇本根目錄>` 從各 Act*_Chapter* 目錄的本機 .bytes 文本重建。此檔只含位置、傾角和按鈕類別。建置時合併至各章 media.scripts 下的 debate，layout 以台詞 label 對應 [x, y, roll]，buttons 以選項 ID 對應 Trial 按鈕類別。一般追問沿用劇情選項。無須原始遊戲目錄即可建置。

閱讀器與播放共用同一棵分支樹。證詞到第一段回答之前截止，點詞用 optionId 匹配當前可用回應。每次只顯示所選區段，追問、證物與證人各自有獨立範圍。答案結束後再決定重選、解鎖、追問或前往下一段。部分錯誤證物共用原標註的通用回應。展開「全部回應」只供閱讀檢索，進入播放時仍按分支隔離。

## 個人圖書館與備份

瀏覽器以 IndexedDB 的 `manosaba.library.v2` 保存資料。第一次開啟時，資料庫在建立交易中讀取同源 localStorage 的 `manosaba.ui.v2`、`manosaba.theatre.v2`、`manosaba.audio.v1`、`manosaba.library.v1` 和 `manosaba.library.recovery.v1`。舊鍵保持原樣，往後只讀寫資料庫。不同網域之間仍需匯出再匯入。舊站的 theme 只用於手動沿用主題。

- settings 保存 preferences、theatre 和 audio。theatre.saved 的順序即顯示順序。防劇透按 progress 過濾。
- notes 用筆記 id 為主鍵，每筆有 title、body、target、createdAt 和 updatedAt。單筆修改與刪除先在同一讀寫交易中核對原文和時間。版本不符時保留編輯中的草稿。其他分頁透過 BroadcastChannel 收到提交後通知，頁面重新顯示或取得焦點也會重新讀取。
- JSON 備份沿用版本 1，含 app、version、exportedAt、preferences、theatre、audio 和 notes。notes 沿用 version 1 及 notes 陣列。匯出在同一唯讀交易中取得所有欄位。
- 匯入時以同一個交易寫入 recovery.previous、套用設定並替換筆記。若任何一步失敗，原資料與已有復原副本一起保留。成功還原時才會在同一交易中移除該副本。

## Trial Tagger 2 的本機工作區

獨立標註器的 `trial-tagger.v2.json` 使用 `type = trial-tagger`、`version = 2`、`work`、`files`、`sources`。files 以劇本檔名去掉副檔名為鍵。各檔有 blocks、annotations、dialogueAnnotations、linkMerges、cues，載入原始劇本時另存 raw。sources 保留舊 JSON 原件。以原格式匯出時只更新原有標註，保留額外欄位。整份工作區可能包含遊戲文字，請勿直接公開。

- 原始劇本、章節 JSON、舊標註與新工作區分別處理。章節 JSON 的台詞和選項分欄，編輯器先列台詞再列選項。保留選項在原文中的插入位置需提供原始劇本。
- 舊版結果範圍包含首尾兩行，起止標籤可以相同。分支掛載鍵沿用 __ev_ 和 __wit_ 加上由零開始的序號。重複選項與衝突須回報。舊 TXT 僅傳遞可表示的舊標記，完整還原使用工作區。
- 獨立匯出的 `trial-cues.v2.json` 含 schemaVersion 2、work 和 files。每個劇本按原始 blocks 的先後列出有演出資料的記錄，以 label 和從零起算的 blockIndex 雙重核對。此位置包含選項及提示，不能當成主站演出 cursor。附加欄位 background、still、voice、music、sound、spoiler、trigger、preview 為字串。觸發條件只供閱讀。標註器匯入時核對完整原文塊。主站的劇本資料沒有完整的原文塊，因此只檢查 blockIndex 是非負整數，再以台詞 label 定位。

### 讓主站讀取演出標註

把標註器獨立匯出的檔案放在主站 `data/trial-cues.v2.json`，work 填 `manosaba`。執行 `npm run build` 時，會將有標註的台詞寫入相應章節的 media 檔。未提供此檔案時沿用現有劇本。主站不直接讀取編輯器工作區，也不修改原始標註。

- 以劇本 ID 或 `Act01_Chapter01_Trial01` 這類劇本名稱分組。只接受能對上台詞的 label。未知劇本、重複台詞標註、無法解析的媒體和不支援的欄位會使建置失敗。
- 圖像取自劇場目錄。音樂、音效和語音使用清單中的 ID。選擇帶 `_Intro` 的音樂時須有對應的 `_Loop`。trigger 和 preview 只顯示文字。
- spoiler 留空沿用劇本限制，或填 `1/1` 至 `1/5`、`2/1` 至 `2/6`。其他值限全開進度。圖片仍依劇場解鎖規則顯示。
