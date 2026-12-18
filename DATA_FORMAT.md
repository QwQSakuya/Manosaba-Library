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

導讀短標題、第一章選圖及審判首句發言者放在 src/features/story 的 atlas.ts 與 captions.ts。僅供 UI 導覽，不回寫舊劇本或標註器。含 Common_Return 的 trialChoices 長度不等於可查的異議總數。0103Trial07_Choice008、0202Trial04_Choice004 缺少 resultRange，顯示選項並停用跳轉。
