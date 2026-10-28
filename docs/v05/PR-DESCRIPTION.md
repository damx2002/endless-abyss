# V0.5 星輝遺跡與魔法劍士視覺 Prototype

以 main `eec71a4`（已合併 V0.4 Firebase／玩家帳號）為基礎，將幾何人物與簡易磚牆改為專案內原創魔法劍士、骷髏劍士、骸骨騎士及星輝遺跡美術。Phaser `BattleStage` 承接姿態、劍光、命中、Boss 與掉落演出，遊戲維持原有自動戰鬥判定與成長／掉落平衡。

- 三張主角動作姿態與程序動畫，魔法斬擊僅演出。
- 手機／桌機版面、六裝備向量圖示、品質框、導航、特效／減少動畫／低效能／音效設定。
- 帳號、雲端同步、JSON 備份入口保留。視覺設定使用獨立儲存鍵，角色仍為 version 3。
- 獨立開發用動畫展示頁、實際截圖／影片、素材清單與限制說明，見 docs/v05。
- 延伸既有 PR 驗證工作流程執行 visual 測試與上傳成果；部署工作流程、Firebase 規則及設定不變。

## 已執行驗證

- npm ci --engine-strict、npm test：39/39。
- npm run build：TypeScript + Vite 成功；Node 22.23.4 另跑同套 39 項、tsc、Vite 成功。
- test:browser：390×844 手機／1440×1000 桌機，戰鬥、舊版遷移、裝備、鎖定、模式／Boss、JSON 匯入匯出、離線與持續存檔成功。
- test:cloud-browser：桌機／Android 模擬的首次選擇、跨裝置、revision 衝突、備份、離線復原與明確連結成功（mock 傳輸）。
- Firestore Emulator：3/3 真實 SDK transaction、owner 隔離、競態、permission-denied 分類成功。
- Auth Emulator：桌機／Android 模擬的註冊、暱稱、驗證／重設、保持登入、相同 UID 成功。
- test:visual：雙尺寸、舊 V0.4 角色與裝備保留、獨立偏好、44px 控件、素材載入及零頁面錯誤；8 次場景重啟、30 次演出壓力後物件回到基準值。
- 沒有寫入正式玩家 Firebase。GitHub Actions 尚未執行，建立 PR 後需確認 checks。

## 影響與限制

這是 Prototype，三張關鍵姿態搭配 tween，不是完整逐格／骨架動畫；敵人各一張立繪，背景尚未拆成三張獨立景片。素材 PNG 約 14 MiB，需後續壓縮與實體手機 GPU／冷啟動驗收；雲端軟體 Chromium 的效能 smoke 不代表手機穩定 60 FPS。全樓層暫使用兩套敵人示範造型，原名／數值不改；鍛造導航停用。

保持 Draft、人工審核，不自動合併，不發布 Pages，不修改其他 PR 或正式 Firebase。
