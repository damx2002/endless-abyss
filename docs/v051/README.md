# V0.5.1 手機分頁與操作精修

依 [Issue #6](https://github.com/damx2002/endless-abyss/issues/6)，從最新 main `a95a9550f6859bea721448c0c59d39c059576696`（已合併 V0.5）建立 `feat/v0.5.1-mobile-tabs`。本次不重新製作美術、不改遊戲平衡、存檔版本、正式 Firebase 或 Pages 部署。

## P0：生命週期與資料完整性

`mobile-tabs.ts` 只處理路由、DOM 可見性與唯讀狀態摘要，沒有建立角色、呼叫離線收益、重建 Phaser 或初始化雲端控制器。所有 section、原有 ID、delegated click handler、帳號表單與雲端控制器都保留在 DOM。

手機非目前頁面設為 hidden／inert／aria-hidden。冒險特別保留一個固定在視窗外、有正常寬度的不可見節點：不占文件排版、不進入鍵盤／輔助閱讀順序，Phaser FIT 仍有正尺寸，遊戲 Scene、戰鬥時鐘與儲存照常運作。回到冒險或桌機時只呼叫 scale.refresh，沒有暫停／重建 Scene。切頁不觸發 document.visibilitychange。

角色資料仍 version 3、`endless-abyss-v1`；只增加 UI 的 sessionStorage key `endless-abyss-ui-tab`。Google／Email Auth、Firestore transaction／revision、首次選檔、衝突、JSON 與離線獎勵的控制流程沒有改動。視覺設定仍使用既有獨立儲存鍵。

## P1：手機分頁與首頁

- <=760px：冒險／角色／背包／設定為真正互斥分頁；鍛造停用。冒險保留舞台、血條、探索控制、日誌；角色保留能力／六裝備；背包包含篩選／排序／出售／清單；設定包含視覺、JSON 備份與帳號／雲端。
- 觸控、鍵盤 Tab／Enter、aria-current、hash history、瀏覽器返回及重新整理皆支援。帳號、JSON deep link 會先打開設定頁；驗證／重設信件的既有操作頁也會顯示設定中的操作表單。
- 不用錨點偽裝手機分頁；保留 href 是為了深層連結與 history。桌機仍顯示兩欄概覽與全部區塊，導覽可定位至對應區域。跨越 760px 時會清除手機的 hidden／inert。
- 手機隱藏重複開場文案、縮小品牌／場景標題，390×844 的舞台頂端由 V0.5 約 352px 提前到 190px；360×800 也是 190px。場景保持完整 16:9，沒有裁掉角色。
- 底部安全留白包含 safe-area-inset-bottom；比較 modal 使用原生 top layer，不會被導覽覆蓋。

## P1：背包與比較

手機清單改為單欄、單一主捲動，沒有原先 350px／440px 的卡片內捲動。裝備列顯示圖示、名稱、品質／部位／樓層、兩項屬性摘要、戰力差異參考與明確比較入口；詳細詞綴仍在 modal。

比較顯示五項屬性的原值、新值與綠／紅差異，估值標示僅供參考，絕不自動換裝。單件與批次出售增加確認，取消會保留裝備；已鎖定物品仍禁止出售。戰鬥背景刷新背包時保留目前裝備按鈕的鍵盤焦點。

## P2：本次一併完成

移除主要玩家介面的 VISUAL PROTOTYPE／美術原型／示範造型文案；設定頁仍如實說明各樓層暫共用外觀。

狀態列分開顯示「本機已儲存」與雲端控制器的最近回報。雲端衝突／選檔可點擊回設定處理。成功狀態刻意寫「上次同步完成」，不把 localStorage 成功或尚未檢查的新進度當成已同步；沒有新增自動選檔或覆蓋規則。

六張 PNG 轉成原尺寸無損 WebP，尺寸、alpha、所有非透明像素 RGB 均逐像素驗證一致。保留原 PNG 作來源與失敗備援，Phaser 優先載入 WebP、失敗只補該張 PNG；加入載入進度與最終失敗警告。全部圖片失敗仍保留遊戲與自動存檔。

| 主要圖片正常請求 | V0.5 PNG | V0.5.1 WebP |
| --- | ---: | ---: |
| 六張總計 | 14,375,415 bytes（13.71 MiB） | 8,200,612 bytes（7.82 MiB） |
| 減少 | — | 6,174,803 bytes／42.95% |

完整數值及原尺寸見 [art-compression.json](art-compression.json)。這是圖片請求體積，不是整站所有檔案或 GPU 記憶體；PNG 備援仍隨專案部署，故所有素材檔案儲存量會增加。轉碼可用 `bash scripts/encode-art.sh` 重現，需要 ffmpeg/libwebp；一般 npm build 與 Actions 不需要重新轉碼。

## 實際截圖

所有圖片來自本機隔離 QA 角色，沒有讀寫正式玩家。桌機各項是同一個完整概覽的定位畫面。

| 頁面／操作 | 手機 390×844 | 手機 360×800 | 桌機 1440×1000 |
| --- | --- | --- | --- |
| 冒險 | [查看](media/phone390-adventure.png) | [查看](media/phone360-adventure.png) | [查看](media/desktop-adventure.png) |
| 角色 | [查看](media/phone390-character.png) | [查看](media/phone360-character.png) | [查看](media/desktop-character.png) |
| 背包 | [查看](media/phone390-inventory.png) | [查看](media/phone360-inventory.png) | [查看](media/desktop-inventory.png) |
| 設定 | [查看](media/phone390-settings.png) | [查看](media/phone360-settings.png) | [查看](media/desktop-settings.png) |
| 屬性比較 | [查看](media/phone390-comparison.png) | [查看](media/phone360-comparison.png) | [查看](media/desktop-comparison.png) |

[圖像全失敗的明確警告](media/asset-error.png)。結果詳見 [驗證紀錄](VALIDATION.md)。

## 保留的限制

尚未做實體 Samsung S25 Ultra、iOS、真實 Google OAuth 或正式玩家跨裝置驗收；不宣稱 60 FPS。原有大型 JS bundle 警告仍在。背景、角色動畫與敵人外觀沿用 V0.5，本次沒有新鍛造／技能系統。需要先建立 Draft PR 並確認真正的 Actions checks，再進行真人驗收；本機通過不代表 Actions 已執行。
