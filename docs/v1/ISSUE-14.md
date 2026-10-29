## 目標
把 GitHub Pages `https://damx2002.github.io/endless-abyss/` 的 Vite＋Phaser＋Firebase 網頁 RPG 做成真正可安裝的 Android Chrome PWA（同時兼顧 Samsung Internet／桌機）。不改遊戲玩法、不另建 native APK，不另開 Firebase 資料庫／UID。**依賴並優先完成「V0.5.4.1 修復重開雲端選檔與出售無反應」**，不能把此 bug 帶進安裝版。可在 V0.6 鍛造開發期間獨立分支，合併時需和最新 main rebase 測試。

## 必要實作
1. web app manifest：name「無盡深淵」、short_name、`lang=zh-TW`、`display=standalone`、`start_url=/endless-abyss/`、`scope=/endless-abyss/`、深色 theme/background；原創 App icon 192／512 PNG（含 maskable 安全邊距）符合 Chromium 安裝需求；明確版號及 UI 入口。
2. service worker via 維護中的 `vite-plugin-pwa` 或等效 Workbox，確保 `vite.config.ts` `base:'/endless-abyss/'` 正確；precache HTML/CSS/JS/字體與輕量基礎圖片，較大美術分層／按需快取，合理流量和容量限制；確保離線重開能進遊戲與載入必要戰鬥介面，不能一打開就是白畫面。
3. **Firebase API、Auth/OAuth 授權頁、Google 服務、Firestore cloud requests 不可被 service worker 回傳舊的快取資料**。CloudSync 仍用真正網路及 revision transaction，未連線時顯示本機資料；禁止在離線狀態拿舊雲端資料自動覆蓋當前本機。
4. 更新策略選 `prompt`，顯示「Vx.y.z 可更新」與「現在更新／稍後」，**先確保存檔落盤**；不可偷偷 reload、跳過使用者決定、刷掉角色／當前出售 undo；作業中有 30 秒撤銷憑證或已開待確認 modal 時應延後更新或要求先完成。
5. 安裝說明支援 Chrome Android 的「安裝應用程式／加到主畫面」，PWA standalone 全螢幕比例與 safe-area、底部 5 格導航、Phaser canvas 尺寸、角色／背包／鍛造分頁都正常。
6. PWA 與 Chrome 同 origin 的本機資料共享**不可當成跨瀏覽器保證**：安裝前先提供 JSON 匯出備份提醒，Google／Email 登入與跨裝置 Firebase 必須在 standalone 端完成實測；不要將 Chrome 與 Samsung Internet 視為同一存檔儲存空間。不可自行切換角色或重設存檔。
7. 開啟離線／重新上線／離線收益最多八小時：關閉 PWA 後仍照現有重新開啟才結算模式，**不要宣稱真正背景持續戰鬥**；重新上線後有明確雲端同步狀態。
8. Google OAuth standalone 模式可能被 popup／redirect 限制；須針對 Android Chrome 實體裝機驗收，失敗時不能卡住遊戲或破壞角色。參照 Firebase https://firebase.google.com/docs/auth/web/redirect-best-practices。

## 測試及交付
- 先修好上述雲端首次選檔 bug；對 V0.5.4 舊 JSON／角色／裝備與存檔 schema 3 100% backward compatible。
- Lighthouse installability、手機 360/390、Android S25 Ultra 真機安裝／關閉／離線重開／回線同步、Google 登入／備份、200% 字體與旋轉、網頁與 PWA 平行存在與版本更新提示。
- 自動化測試 Service Worker scope、manifest 起始路徑、頁面離線正常、快取不含 Firebase API、離線後同步無衝突、新版發布不被舊快取永久卡住。
- 如需新的 app icon，請用專案內允許的原創圖示作出正式大小，並保留素材出處和版權說明；不使用第三方版權素材。
- 獨立分支 `feat/pwa-install-offline`，分段 Commit/Push，Create **Draft PR**，包括螢幕截圖、錄影和測試；**不合併 main、不自行公開發布、不操作正式 Firebase**。
