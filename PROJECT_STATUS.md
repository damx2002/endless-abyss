# 《無盡深淵》專案交接｜V1.0「異界遠征」

盤點：2026-11-25（台灣時間）。本檔是專案狀態與交接入口。接手時先核對最新 `main`、PR、Issue 與 Pages 部署紀錄；重要版本發布後更新此檔。

## 一、從哪裡繼續

- [GitHub Repository](https://github.com/damx2002/endless-abyss)｜[正式遊戲](https://damx2002.github.io/endless-abyss/)
- **正式基準：V1.0「異界遠征」**，`package.json` 為 `1.0.0`，V1.0 程式基準為 [`70a0685538b3f01a6eba0b95c0c732fd3669d052`](https://github.com/damx2002/endless-abyss/commit/70a0685538b3f01a6eba0b95c0c732fd3669d052)。[#18](https://github.com/damx2002/endless-abyss/pull/18) 已於 2026-10-29 合併。當時的專案紀錄顯示 Pages 部署成功；11/25 的盤點核對了程式版本，未重新驗證線上部署。純文件提交不代表遊戲有新版。
- **專案定位：**手機直式優先的像素放置 RPG，也支援桌機。Vite＋TypeScript＋Phaser，Node.js 22；本機存檔可離線遊玩，Firebase Auth／Firestore 提供選用的雲端同步。
- **目前階段：**先在正式 V1.0 蒐集遊玩問題，下一版暫定 V1.0.1，優先穩定性與手機體驗。不重做已定案的系統，也不急著擴充大型玩法。

## 二、已上線、不用再作一次

- 自動戰鬥、30 層／3 區域及輪迴，含精英、雙階段 Boss、探索事件與三波試煉。離線收益上限 8 小時，不推進樓層、Boss 或輪迴。
- 三種流派、12 個天賦、三槽技能配置、裝備詞綴／套裝、六部位永久星紋（+0～+10）、打造及分解。
- 里程碑、委託、成就及圖鑑；背包快速整理、批量出售、30 秒撤銷與暫存。
- Schema v4、本機 JSON 匯出／匯入、同 UID 雲端安全續接、版本衝突防護；PWA 可安裝、已快取後可離線冷啟，且有更新保護。

| 舊 PR | 處置 |
| --- | --- |
| [#15 星紋鍛造](https://github.com/damx2002/endless-abyss/pull/15) | 仍為 Draft。功能已由 #18 整合，不要再合併。 |
| [#17 雲端續接及本機出售修復](https://github.com/damx2002/endless-abyss/pull/17) | 仍為 Draft。功能已由 #18 整合，不要再合併。 |
| [#2 自動合併](https://github.com/damx2002/endless-abyss/pull/2) | 仍開啟，維持停用。日常由 Codex 在測試後合併，不必啟用這支舊自動化。 |

整理舊 PR／分支前先確認是否有未整合的變更，不盲目合併、關閉或刪除。

## 三、已測與待辦分開看

- **已驗證：**[#18 的 GitHub Actions](https://github.com/damx2002/endless-abyss/actions/runs/40881968683) 通過單元和建置、手機尺寸瀏覽器回歸、舊存檔遷移、雲端續接／衝突、本機出售與撤銷、Firebase Emulator、PWA 離線冷啟與更新等。
- **待實機確認：**Galaxy Z Fold8 的 Chrome／獨立 PWA、正式 Google 登入、飛航模式重開與回線同步、長時間掛機及折疊／展開切換。瀏覽器模擬與 Emulator 不算實機結果；實機遊玩用來找下一版問題，不是一般更新的上架門檻。
- **已知玩家回饋：**S25 Ultra 上鍛造頁的內容間距太大，尤其強化按鈕下方留白。不是文字重疊，也不是要加大行距。先以截圖重現，再改善排版；連續強化要預覽總價及結果，避免重複扣款。
- **V1.0.1 建議先做：**[#19](https://github.com/damx2002/endless-abyss/issues/19) PWA／雲端存檔／手機掛機回歸，搭配 [#20](https://github.com/damx2002/endless-abyss/issues/20) 鍛造留白及連續強化。兩者都仍開啟；若範圍變大，優先修存檔、啟動與實際卡住的操作。
- **後續需求，尚未列為已交付：**[#21](https://github.com/damx2002/endless-abyss/issues/21) 遠征／試煉、[#22](https://github.com/damx2002/endless-abyss/issues/22) 技能／天賦、[#23](https://github.com/damx2002/endless-abyss/issues/23) 工坊、[#24](https://github.com/damx2002/endless-abyss/issues/24) 背包、[#25](https://github.com/damx2002/endless-abyss/issues/25) 說明／新手引導、[#26](https://github.com/damx2002/endless-abyss/issues/26) 配裝與成長平衡。

## 四、開發、測試與發布

1. ChatGPT 整理需求、設計與驗收條件；Codex 先核對最新 `main`、既有分支與 CI，再集中實作。不維護獨立公開預覽版；本機 `npm run preview` 仍可用於測試。
2. 基本驗證：`npm ci`、`npm test`、`npm run build`，加上手機／桌機瀏覽器回歸與本次改動的測試。碰到出售、鍛造、雲端或 PWA，依範圍加跑 `test:inventory-browser`、`test:forge-browser`、`test:cloud-sell-resume`、`test:firestore`、`test:pwa` 等；使用測試存檔及 Emulator，不拿正式玩家資料測試。
3. 一般改版測試通過後，Codex 在同一任務合併 `main` 並確認 [GitHub Pages workflow](https://github.com/damx2002/endless-abyss/actions/workflows/deploy.yml) 的 Build／Deploy 都成功、部署 SHA 與正式網站版本一致。無須另等合併指令或手機人工驗收；舊 PR／Issue 的預覽版及人工審核發布流程已被 11/24 新規則取代。發布後交代改了什麼、測過什麼、還有哪些問題。
4. **例外：**重大存檔遷移、Firebase Security Rules、正式玩家資料、不可逆刪除及其他高風險操作，先備份並取得專案維護者確認。保留本機儲存鍵、JSON 備份、版本衝突防護及同來源單一寫入者機制。不要把已寫成 v4 的存檔交給不支援 v4 的舊版寫入；出問題優先在 v4 上做向前相容修復，不直接部署 V0.5.4 回退。
5. 任務如果中斷，留下分支／commit、已完成與未完成項目、已跑與未跑的測試、已知風險和下一步。交接文檔及私人 JSON 可另存至電腦或雲端硬碟；不要將私人存檔、憑證或金鑰提交到公開 GitHub。

## 五、文件放哪裡

下一次版本任務一併更新，不另開一串文件 PR：`AGENTS.md` 放長期規則，`PROJECT_STATUS.md` 放最新狀態和交接，`CHANGELOG.md` 放版本變更，README 補最新版本及入口。保留既有 [V1 設計](https://github.com/damx2002/endless-abyss/blob/main/docs/v1/GAME-DESIGN.md)、[架構](https://github.com/damx2002/endless-abyss/blob/main/docs/v1/ARCHITECTURE.md)、[工作紀錄](https://github.com/damx2002/endless-abyss/blob/main/docs/v1/WORK-LOG.md) 與 [驗收證據](https://github.com/damx2002/endless-abyss/blob/main/docs/v1/ACCEPTANCE.md)。歷史紀錄不當作現在的發布指令。

新視窗起手句：「接續《無盡深淵》開發。請先讀這份交接，核對 GitHub 最新 main、PR、存檔格式和正式部署；延續既有設計。若 V1.0.1 尚未開工，先以 #19／#20 排定穩定化範圍，不重新做 V1.0，也不重合舊 PR。」
