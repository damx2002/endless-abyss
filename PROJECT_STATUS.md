# 《無盡深淵》交接｜V3.0 鯨落救援

2026-12-14 · [工作規範](AGENTS.md) · [版本紀錄](CHANGELOG.md) · [設計](docs/v1/GAME-DESIGN.md)

從正式 V2.0 fb8e18a 開始。核對 [work/tide 的 PR](https://github.com/damx2002/endless-abyss/pulls?q=is%3Apr+head%3Awork%2Ftide) 和 [Pages](https://github.com/damx2002/endless-abyss/actions/workflows/deploy.yml) 的 main SHA、站上入口與資源後才視為發布。

- src/entry.ts 動態載入 src/tide/play.ts 或舊 main.ts。美術在 public/tide，音樂由 audio.ts 合成。#classic 開啟舊旅程，設定返回 #tide。勿將新玩法的航海誌併入舊角色或舊版的雲端與 JSON。
- src/tide/game.ts 以獨立 abyss-tide-1 v1 種子與指令列重播，保存本趟及可選的前次航跡。後續改規則需保留舊紀錄解碼。沿用單寫入鎖，寫入前比對原值，無法讀寫時保留原資料。未變更 Security Rules 或舊版 v4。
- 本機單元 142 項通過，包含 256 個種子 × 兩種人員配置的保底搜救路線。手機 Chromium 以種子 1790993683 實走 39 步救 6 人帶回 2 段錄音，改裝改選氧氣艙，42 步全收集。六尺寸、離線重載、雙分頁、毀損檔唯讀、切回舊旅程都通過。截圖由 npm run test:tide 產生，CI 隨 test:browser 上傳到 v05-visual-validation。
- 維護優先序為存檔與 PWA、首輪回聲可讀性、航線變化。無真人留存或裝置效能數據。維持合併一次發布，勿將每次微調交給玩家驗收。

## 歷史交接｜V2.0 末班星軌

2026-12-13 · [工作規範](AGENTS.md) · [版本紀錄](CHANGELOG.md) · [設計](docs/v1/GAME-DESIGN.md) · [架構](docs/v1/ARCHITECTURE.md)

從 0075afa 分支 work/last-train 開發。先查 [PR](https://github.com/damx2002/endless-abyss/pulls?q=is%3Apr+head%3Awork%2Flast-train) 和 [Pages](https://github.com/damx2002/endless-abyss/actions/workflows/deploy.yml)。只有 main 對應的 Pages 成功並比對站點資源後才算正式發布。版本標示 V2.0，套件 2.0.0。

## 交付與復原

- 原本自動戰鬥、離線、試煉保留。冒險頁「末班星軌」開啟劇情戰役，對話期間暫停主線戰鬥，關閉後恢復原本狀態。結局後可另走一條路或挑戰長夜。無需重置角色。
- 原始碼沿用 src/game.ts 與 src/main.ts。rail.ts 是可重播的戰役規則，rail-ui.ts、rail-art.ts、rail.css 負責按鍵、音樂與場景。outfit.ts 負責套裝與換裝判讀。星紋強化延用同一扣款入口。分解仍需自行選擇，未自動啟用。
- Schema v4 選用 rail.version=1。每步透過 rpgPort.transact 驗證副本、備份舊檔、寫入新檔，再更新記憶體。避免改變既有字碼或戰鬥公式對歷史行動的解讀。未來改規則應保留 v1 解碼器。禁止回退至不認得旅程資料的版本。
- 本機 npm ci，Node 24 以 node --import tsx --test tests/*.test.ts 執行 137 項，npm run build。tests/rail-browser.mjs 使用 4173 本機 preview，測手機／寬屏切換、劇情、續接、結局及鍛造。CI 另驗原遊戲、Firebase Emulator 和 PWA。測試截圖在 Actions 的 v05-visual-validation 內。
- 進度連結以 PR 最終 CI 為準。前兩輪舊文件的待辦已由本段取代。下次應聚焦整體可玩性與效能，依實際缺口決定，勿把 #19～26 全部當成已完成。仍缺 Android 實機、真實 Google 登入、長時玩家體驗、原生桌面封裝、完整控制器支援與商店驗收。未獲同意不可自行送件或付費。

## 既有基準（歷史紀錄）

## 一、從哪裡繼續

- [GitHub Repository](https://github.com/damx2002/endless-abyss)｜[正式遊戲](https://damx2002.github.io/endless-abyss/)
- **歷史基準：V1.0「異界遠征」**，`package.json` 為 `1.0.0`，V1.0 程式基準為 [`70a0685538b3f01a6eba0b95c0c732fd3669d052`](https://github.com/damx2002/endless-abyss/commit/70a0685538b3f01a6eba0b95c0c732fd3669d052)。[#18](https://github.com/damx2002/endless-abyss/pull/18) 已於 2026-10-29 合併。[Pages](https://github.com/damx2002/endless-abyss/actions/runs/40885990004) 成功。12/13 已比對正式站 index-pMFtvD-d.js 和 74dd451 建置的 SHA-256，相同。
- **專案定位：**手機直式優先的像素放置 RPG，也支援桌機。Vite＋TypeScript＋Phaser，Node.js 22；本機存檔可離線遊玩，Firebase Auth／Firestore 提供選用的雲端同步。
## 二、已上線、不用再作一次

- 自動戰鬥、30 層／3 區域及輪迴，含精英、雙階段 Boss、探索事件與三波試煉。離線收益上限 8 小時，不推進樓層、Boss 或輪迴。
- 三種流派、12 個天賦、三槽技能配置、裝備詞綴／套裝、六部位永久星紋（+0～+10）、打造及分解。
- 里程碑、委託、成就及圖鑑；背包快速整理、批量出售、30 秒撤銷與暫存。
- Schema v4、本機 JSON 匯出／匯入、同 UID 雲端安全續接、版本衝突防護；PWA 可安裝、已快取後可離線冷啟，且有更新保護。

| 舊 PR | 處置 |
| --- | --- |
| [#15 星紋鍛造](https://github.com/damx2002/endless-abyss/pull/15) | 仍為 Draft。功能已由 #18 整合，不要再合併。 |
| [#17 雲端續接及本機出售修復](https://github.com/damx2002/endless-abyss/pull/17) | 仍為 Draft。功能已由 #18 整合，不要再合併。 |
| [#2 自動合併](https://github.com/damx2002/endless-abyss/pull/2) | 仍開啟，維持停用。日常由 Work 在測試後合併，不必啟用這支舊自動化。 |

整理舊 PR／分支前先確認是否有未整合的變更，不盲目合併、關閉或刪除。

## 三、已測與待辦分開看

- **已驗證：**[#18 的 GitHub Actions](https://github.com/damx2002/endless-abyss/actions/runs/40881968683) 通過單元和建置、手機尺寸瀏覽器回歸、舊存檔遷移、雲端續接／衝突、本機出售與撤銷、Firebase Emulator、PWA 離線冷啟與更新等。
- **待實機確認：**Galaxy Z Fold8 的 Chrome／獨立 PWA、正式 Google 登入、飛航模式重開與回線同步、長時間掛機及折疊／展開切換。瀏覽器模擬與 Emulator 不算實機結果；實機遊玩用來找下一版問題，不是一般更新的上架門檻。
