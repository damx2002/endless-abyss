# V0.5 本機驗證與交付紀錄

日期：2026-10-28（台北）。基礎 main=eec71a4；分支 feat/v0.5-starlit-visuals。

| 實際執行 | 結果與範圍 |
| --- | --- |
| npm ci --cache /workspace/.npm --engine-strict | 成功，lockfile 安裝；套件相依版本沒有變動，僅 package 版號 0.5.0 |
| npm test | 39/39；遊戲、V0.2→3 升級、離線／Boss、雲端協定、帳號、視覺偏好與舊 V0.4 角色／裝備回歸 |
| npm run build | TypeScript／Vite 成功；既有大型 bundle 警告仍在（JS 約 2.234 MB，gzip 約 535 KB） |
| Node 22.23.4 | 用 Node 22 直接執行 tsx 相同測試、tsc、Vite，全部成功；一般環境 node 為 24.19.0 |
| npm run test:browser | 390×844／1440×1000：戰鬥勝利、暫停、無水平溢出、離線、裝備、reload、JSON、鎖定、樓層／Boss 成功 |
| npm run test:cloud-browser | 真實 UI／controller、mock Firebase 傳輸；桌機／Android UA 模擬的首次選擇、跨裝置、衝突、備份、離線重試、Email gate、明確 provider link 成功 |
| Firebase Auth + Firestore Emulator | demo-endless-abyss，本機 9099／8080；Firestore 真實 SDK 3/3，Auth 桌機／Android 模擬皆成功。預期拒絕操作的 PERMISSION_DENIED 為負向測試結果 |
| npm run test:visual | 兩種版面、素材無 HTTP 錯誤、無 pageerror、舊裝備 ID／金幣／輪迴／待戰 Boss／備份保留、偏好不改角色、控制目標至少 44px；動作圖與影片；8 次重啟＋30 次特效 burst 後物件回到 30 個基準值 |
| git diff --check | 通過 |
| GitHub Actions | 尚未執行，不能宣稱通過。既有 PR workflow 已加入 visual 測試及 artifact，等待真正建立 PR 後執行 |
| 正式 Firebase／真人 Google／實體手機 | 本次沒有執行，也沒有更改正式 Console／規則／玩家存檔 |

視覺詳情與 rAF 取樣數值見 [visual-results.json](visual-results.json)。效能是軟體 Chromium／雲端主機 smoke，不是實體 GPU 的 60 FPS 保證；其中相機／粒子物件有生命週期與數量上限。視覺測試阻擋所有非 loopback 請求，動畫展示頁不匯入 Firebase。

## 畫面成果

- [手機 390×844](media/mobile.png)
- [桌機 1440×1000](media/desktop.png)
- [普通攻擊](media/normal-attack.png)
- [魔法斬擊](media/magic-slash.png)
- [Boss 出場](media/boss-entry.png)
- [短影片 MP4](media/animation-demo.mp4)

截圖是本機隔離瀏覽器的合成 QA 角色，並非正式玩家資料。

## 提交狀態

目前工具清單沒有可直接呼叫的 Codex「Create PR」或 GitHub connector 提交工具。環境 gh/API 遭 CONNECT 403；依使用者新指示停止相關重試與網路設定調整。這不影響本機程式、測試或 Git 檔案備份。

交付備份提供完整原始碼 ZIP、含二進位美術的 git format-patch、Git bundle、SHA-256 清單及 PR 內文。所有內容保存在 /workspace/v05-delivery；不含 node_modules、dist、密碼、token、本機玩家存檔或管理員私鑰。

有內建「Create PR」介面的使用者可將此 feature branch 對 main 建立 Draft，標題「V0.5 星輝遺跡與魔法劍士視覺 Prototype」，內文使用 [PR-DESCRIPTION.md](PR-DESCRIPTION.md)。若需透過 ChatGPT GitHub 連線提交，請以 ZIP／patch 為本次成果，不要重新生成原始碼或素材；由 main 建立同名 feature branch、套用修改並開 Draft，禁止 merge／發布。
