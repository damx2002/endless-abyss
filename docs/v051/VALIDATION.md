# V0.5.1 驗證紀錄

2026-10-28（台北）。基礎 main `a95a955`，feature branch `feat/v0.5.1-mobile-tabs`。

| 實際執行 | 結果／範圍 |
| --- | --- |
| Node 22.23.4 npm ci --engine-strict | 成功；110 packages，lockfile 安裝 |
| npm test | 41/41；原有遊戲／帳號／雲端協定回歸及新增 UI route／無損圖片格式與體積驗證 |
| npm run build | TypeScript + Vite 成功；Node 22 亦通過；原有大型 bundle 警告仍在 |
| npm run test:browser | 手機 390×844／桌機 1440×1000：戰鬥、暫停、V0.2 舊存檔遷移、裝備、鎖定、離線、樓層／Boss、JSON、reload、無水平溢出／JS error |
| npm run test:visual | 手機／桌機：舊裝備與偏好隔離、素材、44px 控件、動畫展示；8 次 Scene 重啟＋30 次特效 burst 回到物件基準值 |
| npm run test:tabs | 390×844、360×800、1440×1000，每個分頁戰鬥至少再獲兩勝、掉落／存檔增加、無重置。相同 canvas／cloud node／sections、其他頁不占位、鍵盤、返回、reload、deep links、視窗切換、modal／底部留白、取消出售／鎖定保護、無黑屏／JS error |
| WebP／PNG fallback | WebP 中斷後 PNG 成功；全部圖像中斷時出現明確警告，戰鬥及存檔仍可繼續 |
| npm run test:cloud-browser | mock 傳輸，真實 UI/controller：既有首次選擇、跨裝置、備份、衝突、離線、明確連結；新增設定頁隱藏時自動同步成功，其他裝置更新後保持衝突與選檔保護 |
| Firestore Emulator | demo-endless-abyss：真實 SDK transaction／owner isolation／reference 與 user-provided 規則／permission-denied 分類 3/3 |
| Auth Emulator | 本機 SDK 的桌機／Android UA：註冊、暱稱、驗證、重設密碼、保持登入、相同 UID；帳號入口與驗證信 action 在真分頁中可用 |
| 無損圖像檢查 | Pillow／NumPy 比對原 PNG 與 WebP 原尺寸、alpha、所有可見 RGB，六張完全一致；未縮放或降畫質 |
| git diff --check | 通過 |
| GitHub Actions | 尚未執行，不能宣稱綠燈。既有 PR workflow 已加 test:tabs 及截圖 artifact；需要真正建立 PR 後再驗證 |
| 正式 Firebase／實體手機 | 本次沒有執行。測試以 loopback-only 路由、隔離 fixture、mock 或 demo emulator 為限，零正式玩家寫入 |

三種尺寸的逐頁結果見 [tabs-results.json](tabs-results.json)，每頁實際截圖索引在 [README](README.md)。所有結果為自動化模擬，不能代替實體 Samsung／iOS／GPU 60 FPS 驗收。

## 相容性與未變更範圍

`src/game.ts`、`src/balance.ts`、Firebase SDK adapter、CloudSync、Cloud UI／Account UI、Firestore 規則、Vite base 與 Pages deploy workflow 均與 main 完全相同。`main.ts` 僅加入 UI 路由、清單／比較、焦點與確認、載入 UI，既有傷害、時間間隔、戰利品、offline／JSON／備份／雲端替換流程沒有改變。

角色 version 3、儲存鍵、舊道具 ID、輪迴、金幣與 pending Boss 均保留；sessionStorage 只記目前 UI 分頁。加入的測試確認背景作戰沒有改動 frontier，鎖定裝備及既有備份內容不消失。

## PR／網路限制

GitHub 公開網頁可讀，因此已完整閱讀 Issue #6，而非只按備援摘要開發。GitHub API 遭環境 CONNECT 403，沒有再次要求調整白名單，也沒有修改環境網路草稿。

目前可呼叫的工具沒有 Codex 內建 Create PR 動作；一般 Git 仍可備份 feature branch。Draft PR 建立狀態須以最終交付訊息為準，未建立時僅提供入口／patch，不能把比較網址當作已存在的 PR。保持人工審核，沒有合併 main、部署 Pages 或改動 PR #2。
