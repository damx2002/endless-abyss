Closes #12

開放六部位 +0～+10 永久星紋：玩家主動花費金幣，100% 成功，每級僅增加該部位現穿裝備生命／攻擊／防禦 2%。換裝保留部位進度；不改舊裝備、自然成長、暴擊、怪物或掉寶規則。手機鍛造真分頁提供費用、實際三圍預覽與成長回饋，角色及換裝比較同步呈現星紋。

固定費用從 120 金幣起，六槽全滿 4,577,160。先模擬再實作：5 等級 × 4 輪迴 × 3 裝備強度 × 4 鍛造階段 × 4 敵人 × 7 seeds；Lv.170／第13輪合成參考角色的 Boss 平均 21.05 → 20.09 秒。詳細假設及無法勝出的情境見 docs/v06/forge-simulation.json / CSV。

仍為 schema 3、既有 localStorage KEY；新增嚴格驗證的可選 forge 欄位，缺少視為 +0。不重抽舊道具，不移除背包／120+40+1／清理 opt-in。購買採預覽 token 防重複扣款；存檔失敗取消該次扣款，雲端待選檔／衝突禁止購買。既有 UID、revision transaction、備份與 JSON 功能保留；不操作正式 Firebase。

驗證：Node.js22，87/87單元測試、TypeScript/Vite建置、鍛造240組狀態與既有戰鬥／掉寶模擬、四尺寸鍛造流程、手機五分頁、67件背包整理、美術物件生命週期、Phaser三技能及兩階段Boss、Cloud UI mock跨裝置與離線恢復均通過；Auth Emulator桌機／Android及Firestore Emulator 4/4通過。只用合成資料和demo專案，沒有正式Firebase寫入。美術測試50ms clock RPC競態改成2000ms等待餘裕，實際攻擊依然精確140ms。詳細紀錄與前次失敗原因：docs/v06/VALIDATION.md。

首個功能版Actions已成功，最終commit請對照 [分支Actions](https://github.com/damx2002/endless-abyss/actions?query=branch%3Afeat%2Fv0.6-forging)。[手機截圖](docs/v06/media/phone390-forge.png)、[360版](docs/v06/media/phone360-forge.png)、[桌機](docs/v06/media/desktop-forge.png)、[45.88秒操作影片](docs/v06/media/forge-workflow.mp4)、[20組標準裝備對照](docs/v06/balance-summary.md)。

保持Draft等待S25 Ultra實機驗收與經濟成長感確認；412×915是Chromium尺寸模擬，非實機。鍛造首級是漸進小增益，受整數傷害取整影響，不保證每級減少一刀；百分比限定戒指目前三圍增益為0，換含固定屬性的戒指後生效。既有金幣若已超過全滿費用，不另外沒收或設限。跨裝置請更新同版本，舊客戶端不計星紋戰鬥效果。

請勿合併或部署；不涉及PR #2、Pages、正式Firebase設定／Rules／玩家資料。
