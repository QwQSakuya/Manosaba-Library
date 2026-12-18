# Manosaba Library 開發約定

先讀 [進度](ROADMAP.md) 和 [決策](DECISIONS.md)。新版在 main，v1 保存原站。主站與 Trial Tagger 是兩個獨立 Git 倉庫。位於主站下的本機標註器目錄由它自己的 Git 管理。

- 使用 Node 22.23.4 或符合 package.json 的更新版本，npm ci 安裝鎖定依賴。npm run dev 開發，npm run check 和 npm run build 驗收，npm run preview 檢查 dist。
- 在 src/pages 組裝頁面，互動元件和邏輯放入 src/features。建置只發布 dist。舊站根目錄 HTML、assets 與 data 仍是遷移參照。
- 保護既有標註、使用者備份與素材。避免全庫暫存。提交前查看 git status 和 git diff --cached --stat。舊 deploy.bat 會連動 Git 和 R2，請依 MIGRATION.md 操作。
- 變更資料模型時，連同 DATA_FORMAT.md、標註器匯入匯出、舊格式往返及失敗提示一起驗證。禁止靜默丟失未知欄位。
- 重要視覺決策交給站主確認。每次提供桌面與手機實際畫面，標明測試資料範圍。對話需能直接看到畫面。
- 站主要求全站維持相同的視覺完成度。驗收時從首頁實際操作到目錄、設定、檢索、選景、人物檔案、劇情與閱讀器，並檢視空白、載入、失敗、懸停和鍵盤焦點。避免把通用側欄、未設計的表單或等高分隔線列表當作成品。詳見 DESIGN.md。
- 避免提交私有設定集掃描圖、解包字體、憑證和本機絕對路徑。資料須記錄來源與署名。
- 每個階段完成後更新 ROADMAP.md，列出驗收內容與尚待處理的缺口。
