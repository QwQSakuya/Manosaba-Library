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

閱讀器可在觸發點向 window 發出 `manosaba:story-cg` 自訂事件，detail 例如 `{"node":"0101Adv04","id":"Still_010_001"}`。首頁只接受該節點引用過且在進度範圍內的劇情 CG。此介面目前以模擬事件驗收。

## v2 設計約束（待 Phase 3 實作）

建置入口接受舊格式，轉成有 schemaVersion、作品及自訂周目 ID 的中間資料。遷移需保留原始 ID、未知欄位、原文與出處。以完整備份測試往返，碰到衝突列出來源與差異，舊版匯出須報告有損欄位。主站與標註器使用相同測試資料。

媒體事件使用台詞定位、前後順序、資產 ID、聲道、條件及開始／停止動作。Steam 原劇本第一案 Adv04 已抽樣核對 244 行；Narrative077 到 078 間涉及 Still_010_001 和 BGM 切換。逐章驗證別名、條件、子腳本、跳轉、倒退時的媒體狀態。未能判明的步驟留待人工校對。

Wiki 來源記錄條目、作者或社群、URL、引用位置、授權、查閱日期與劇透範圍。設定集照片檔名和印刷頁碼分開記錄。
