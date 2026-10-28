# V0.5.1 手機真分頁、戰鬥首頁與背包操作

Refs #6。手機底部導覽原先只捲到錨點，所有區塊仍堆在同頁。本次在 <=760px 改成冒險／角色／背包／設定互斥顯示，切換時保留同一批 DOM、Phaser Game／Scene 與雲端同步控制器；桌機保留兩欄完整概覽。

- P0：不可見冒險移到不占版面的固定區域、保留正尺寸，回頁只 refresh scale。戰鬥、掉落、儲存、設定頁隱藏時的同步與 revision 衝突均持續；沒有改戰鬥、掉率、角色 version 3、資料 key 或 Firebase／JSON／離線流程。
- P1：手機舞台頂端由約 352px 提前至 190px；支援 history、reload、深層連結、鍵盤／focus、aria-current、safe-area。背包單欄與單一主捲動、精簡摘要、完整比較、參考戰力差異、出售確認與鎖定保護。
- P2：清理開發期文案；分開標示本機已儲存與雲端最近回報，衝突可回設定。六張無損 WebP 將正常圖片請求從 14.38 MB 降為 8.20 MB（-42.95%），原 PNG 保留備援。新增載入進度與失敗提示。

## 驗證

Node 22 clean install --engine-strict、41/41 tests、TypeScript／Vite build 通過。test:browser、test:visual、test:tabs（390×844／360×800／1440×1000）、test:cloud-browser 通過；隔離 Firestore Emulator SDK transaction／規則 3/3，Auth Emulator 桌機／Android 模擬流程通過。

新增逐頁自動戰鬥／掉落／儲存、相同 canvas／cloud nodes、返回／reload／deep links、桌機切換、鍵盤、單一捲動／底部留白、鎖定／取消出售、WebP 備援與圖像全失敗測試。設定頁隱藏時自動同步與遠端衝突也有 mock UI 回歸。測試不寫正式玩家 Firebase。

每頁截圖、容量對照、結果及限制見 docs/v051。GitHub Actions 尚未執行，PR 建立後需確認真正的 checks，不能以本機測試取代。

## 影響／限制

PNG 備援仍隨專案部署，因此儲存量增加，正常圖片下載量下降；解碼後解析度與 GPU 記憶體不因此變小。實體 Samsung S25 Ultra／iOS／真人 Google OAuth 尚待驗收，不宣稱 60 FPS。原有大型 JS bundle 警告仍在；鍛造仍停用。

保持 Draft 與人工審核；不合併 main、不部署 Pages、不改 PR #2、Firebase Console 或安全規則。
