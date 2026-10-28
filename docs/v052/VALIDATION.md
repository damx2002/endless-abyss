# V0.5.2 驗證紀錄

2026-10-28（台北）。基礎為 main V0.5.1／`c0fce33`，新分支 `feat/v0.5.2-combat-renewal`。

| 實際執行 | 結果與證據範圍 |
| --- | --- |
| Node 22.23.4 npm test | 53/53；包括 30 種子低生命／低暴擊第 13 輪壓力案例 |
| Node 22 npm run build | TypeScript／Vite 通過；既有大型 JS bundle 警告保留 |
| npm run simulate:combat | 480 情境、3,360 獨立戰鬥，另有保留 HP／CD 的 84 次完整迷宮測試；標準第 13 輪 7/7 通關門檻通過 |
| test:combat-browser | 真實 Combat＋Phaser；三種技能、逐擊、破盾、吸收、精英、二階 Boss 及完整連續展示通過 |
| 光效／低效能實測比較 | 相同種子，光效開啟 vs 光效關閉＋低效能，完整事件陣列、施法／傷害、HP、勝負與戰鬥時長完全一致 |
| 技能資源檢查 | 戰鬥結束後回到 32 個常駐物件，模型 pending=0、Phaser timers=0 |
| test:browser | 390×844 手機／1440×1000 桌機，戰鬥、暫停、V0.2 舊存檔遷移、裝備、鎖定、離線、樓層／Boss、JSON、持續存檔及零 JS error 通過 |
| test:visual | 原美術／偏好回歸、8 次 Scene 重啟、30 次特效壓力後回到基準物件數通過 |
| test:tabs | 390×844、360×800、1440×1000：每頁持續戰鬥／掉落／儲存、DOM／canvas 保留、返回、reload、deep link、無黑屏／溢出、鎖定與備援通過 |
| test:cloud-browser | mock 傳輸＋真實 UI/controller：首次選檔、跨裝置、備份、離線、revision 衝突、設定頁隱藏時自動同步與衝突保護通過 |
| Firestore Emulator | 本機 demo 專案，真實 SDK transaction／owner 隔離／規則／permission-denied 分類 3/3 |
| Auth Emulator | 桌機／Android UA 的真實 SDK 註冊、暱稱、驗證、重設密碼、保持登入、相同 UID 通過 |
| V0.4／V0.5.1 相容性 | schema-3 六部位 ID、鎖定、金幣、輪迴、pending Boss、JSON bytes roundtrip 保留；沒有新增永久欄位 |
| 正式玩家寫入 | 0；瀏覽器只允許 loopback，Firebase 使用 mock 或 demo emulator，沒有 Console／正式資料／規則修改 |
| GitHub Actions | 純驗證 workflow 支援此 feature branch push 與 PR；真正 run 狀態／網址以最終交付訊息為準，不把本機測試當成 CI 綠燈 |

完整實測事件見 [combat-browser-results.json](combat-browser-results.json)；其中固定種子 Boss 21.92 秒勝利、剩餘 HP 2,914（起始 5,296）。模擬、壓力、連續通關的 JSON／CSV／互動頁與截圖影片索引見 [README](README.md)。

所有效能資料為雲端 Chromium 與桌機／手機尺寸模擬，不等同實體 S25 Ultra／iOS 或 60 FPS 證明。實體裝置、真實 Google OAuth／正式玩家跨裝置驗收仍待人工進行。

## 相容性界線

角色 Stats、State、解析／備份／裝備 ID 格式不變；本次有意改變的是敵人世界強度、有效攻防、精英獎勵與保守離線刷怪能力估算。低等越級／弱裝仍會失敗，沒有自動補角色屬性或讓世界依裝備橡皮筋調整。

Firestore adapter、Auth、CloudSync、Cloud UI、Account UI、mobile-tabs、Firebase config／規則、Vite base、Pages deploy workflow 與 main 完全相同。PR #2 未修改，沒有自動合併或正式發布。

## 審核方式

先確認此分支的 Actions 真正成功，再在獨立環境檢視影片／原型。`npm run dev` 的 `/endless-abyss/combat-lab.html` 是同核心的隔離展示入口，未加入正式 build 入口，不載入玩家存檔；正式遊戲入口的技能則會依現有等級自動解鎖。

本輪如遇 GitHub API CONNECT 403，不調整白名單，不假稱已建立 PR；保留 feature branch、完整 binary patch 與 PR 內文，使用可用的內建 Create PR 介面／GitHub 分支入口建立 Draft。僅開啟 feature branch 的純驗證 push trigger，不會觸發 Pages main 部署。
