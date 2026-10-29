# V1 安裝與更新驗收

沿用 /endless-abyss/、同一 localStorage key、Firebase UID及users/{uid}/saves/main。Manifest zh-TW、standalone、scope/start/id皆/endless-abyss/。vite-plugin-pwa2.0.0相容Node22/Vite6，採injectManifest/Workbox7.4、prompt；沒有背景持續戰鬥。

預快取約10.4MiB：一份遊戲JS/CSS、HTML/manifest、六張必要WebP、裝備SVG與原創icons。大型PNG原圖、錄影、模擬報告和私有JSON不預快取；現有WebP總約8MiB，採完整必要集確保第一次資源準備完成後能真斷網冷啟。單檔上限6MiB，沒有任意runtime快取。Auth/OAuth/Firestore/私人雲端API只走網路。帶oobCode/code/state/token等參數的導航也不套用shell route。

新版下載完成只顯示現在／稍後。現在更新先驗證唯一寫入者、本機保存、modal、30秒undo、雲端選檔和正在同步；凍結新操作及戰鬥、等待resume journal、再次保存後才skipWaiting。更新失敗保留舊worker；成功activate才清除過時cache entries。回退也必須經提示，只可回退到能讀schema4的版本，不能部署舊schema3客戶端。

本機已執行真實headed Chromium --app獨立視窗（matchMedia standalone=true，未偽造media）：關閉整個瀏覽器，停用測試HTTP伺服器並斷網後重開，載入原角色、美術與Phaser並贏得戰鬥。正常分頁與app並存時第二個唯讀。兩個真實build測試稍後／確認視窗／undo保護、接受更新、B版離線、B→A同schema回退及缺JS更新失敗仍保留A版離線。

同一獨立視窗以Android UA跑production-style emulator-test build，實際Firebase SDK接隔離Auth/Firestore：註冊驗證、首次選檔revision1、reload安全續接、另一桌機讀檔、revision競爭、離線回線及阻擋popup後Email替代均通過。popup受阻時此SDK/Emulator回報auth/internal-error，精確錯誤在checkpoint-e.json；不能宣稱真Google OAuth成功。emulator-test只在明確build mode、開關true與localhost同時成立時啟用，正常production build不啟用。

**尚待人工**：環境管理政策WebAppInstallByUserEnabled=false，CDP實際安裝被拒絕；未更動政策，也未假裝完成OS安裝。需在S25 Ultra Chrome檢查原網址手動安裝、實際無網址列啟動、Google OAuth/Email同步、關閉與離線重開、旋轉／200%字體及Samsung Internet不同儲存空間。這些不能由桌機app視窗替代。

CI執行xvfb-run -a npm run test:pwa；Firebase emulator裡再執行test:pwa-auth。證據僅上傳JSON/PNG，不上傳測試瀏覽器profile、Auth IndexedDB或快取目錄。
