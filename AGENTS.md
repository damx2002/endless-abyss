# 《無盡深淵》開發規範

- Work 直接設計、修改、測試及發布。先讀 [交接](PROJECT_STATUS.md)、[版本紀錄](CHANGELOG.md) 和 [遊戲設計](docs/v1/GAME-DESIGN.md)，核對遠端 main、PR、Issues、Actions 與正式網站。歷史驗收文件只作參考。
- 一次集中完成同一需求。只維護正式版，本機 preview 用於隔離驗證。保留手機直式、桌機、離線及既有存檔相容性。
- 使用合成存檔、隔離瀏覽器、攔截外連及 Firebase Emulator。保留本機鍵、匯入匯出、單寫入者與雲端 revision 衝突保護。重大遷移、Rules、正式玩家資料及不可逆操作，先備份並取得維護者確認。禁止提交私人存檔或憑證。
- npm ci、npm test、npm run build 後測手機與桌機，依範圍加跑鍛造、背包、雲端、PWA。測試通過後直接合併 main，核對 Pages build、deploy、SHA 和正式站版本，不另等人工驗收。未通過或未驗證項目如實記錄。不要降版到無法讀取 v4 的客戶端。
- 中斷前保存分支、提交、測試結果、風險與下一步。狀態只更新 PROJECT_STATUS.md，版本差異放 CHANGELOG.md，玩法沿用原設計文件。避免重複部署。
