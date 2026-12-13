# 《無盡深淵》交接｜異界遠征

2026-12-13 · [發布規範](AGENTS.md) · [版本紀錄](CHANGELOG.md) · [設計](docs/v1/GAME-DESIGN.md) · [架構](docs/v1/ARCHITECTURE.md) · [V1.0 驗收](docs/v1/ACCEPTANCE.md)

## V1.0.1 變更與驗證

從 main 74dd451（僅新增交接）切出 work/forge-mobile-101。發布狀態以 [Pages 成功部署](https://github.com/damx2002/endless-abyss/actions/workflows/deploy.yml) 及正式站標示為準。中斷先查分支 PR 和 Actions，不重建 PR 或重發已上線版本。

- #20 部分完成。412 × 915 CSS px，按鈕下緣至目標上緣從 54 px 降到 8 px，按鈕高 48 px。強化規則與扣款未改。
- 本機 Node 24、Chromium 143。npm ci 成功。tsx CLI 的 IPC 被限制，改用 node --import tsx --test tests/*.test.ts，131/131 通過。建置、手機及桌機戰鬥、離線領取、換裝和重載通過。無頭 PWA 驗證快取、單寫入、離線冷啟、撤銷保護與破損更新。獨立視窗須看 CI，實機另列。
- main.ts 串接 UI 和狀態、game.ts 驗檔、combat 與 rpg 模組結算、Phaser 繪圖、local-writer 單寫入、cloud-resume 本機摘要及 cloud-firestore revision 交易。sw.ts 僅預快取公開資產。未修改 schema、Rules 或玩家資料。

## 下一輪優先順序

1. P0 #19 保留實機與長時間回歸。存檔、啟動或同步阻斷優先。主 JS 2.33 MB（gzip 573 KB），15 個預快取項目約 10.4 MiB。先測冷啟與背景恢復，再決定是否分包。
2. P1 #20 連續強化須預覽總價、等級與三圍，確認時重驗角色、裝備和餘額，一次寫入，失敗回復。#24、#26 比較與出售前提示套裝增減與特效，再評估調整掉落。24 組經濟模擬中，30 級第 1 輪第 10 層三組約 23～28 分鐘需整理背包。250 級第 20 輪弱裝守護在第 30 層 14 勝 3 敗即停止，標準裝一小時 355 勝 0 敗。情境長度不同，不能直接比較時薪。
3. P2 改善試煉入口、天賦與工坊說明。以圖示與文字呈現裝備價值，沿用既有像素美術。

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
- **後續需求，尚未列為已交付：**[#21](https://github.com/damx2002/endless-abyss/issues/21) 遠征／試煉、[#22](https://github.com/damx2002/endless-abyss/issues/22) 技能／天賦、[#23](https://github.com/damx2002/endless-abyss/issues/23) 工坊、[#24](https://github.com/damx2002/endless-abyss/issues/24) 背包、[#25](https://github.com/damx2002/endless-abyss/issues/25) 說明／新手引導、[#26](https://github.com/damx2002/endless-abyss/issues/26) 配裝與成長平衡。
