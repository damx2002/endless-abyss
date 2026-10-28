# 2026-10-27 Firebase 驗收紀錄

## 已完成

- 正式 Authentication public project config HTTP 200，authorizedDomains 實際回傳 localhost、endless-abyss-game.firebaseapp.com、endless-abyss-game.web.app、damx2002.github.io。
- 正式 `(default)` Firestore：實際 Firebase Auth 與 Web SDK、16 項後端檢查通過，細節見 [正式測試 JSON](firestore-live-2026-10-27.json)。使用獨立 QA UID、純 QA 初始角色，**不是**既有玩家角色，也不是完整已驗證玩家 UI／Google OAuth 驗收。
- 兩個獨立 Auth／Firestore client 同 UID：建立 revision 1、第二 client 讀取、並行相同 revision 只准一方成功、另一方拋 RevisionConflict，最終 revision 2。
- 正式規則確實拒絕匿名、跨 UID get/create/update、owner delete、集合 list 與其他文件路徑。沒有讀取或修改既有玩家文件。
- Firestore Emulator：reference 與 user-provided 兩組規則，以及「revision 未改時保留真正權限拒絕」回歸，共 3 項實際 SDK 測試通過。涵蓋 create/update 競態、權限錯誤保留原意、owner／非 owner／匿名隔離、get/list/delete、metadata 限制差異。故意拒絕的案例在 SDK 日誌出現 PERMISSION_DENIED 是預期結果，測試退出碼為 0。
- Node 22.23.4：`npm ci --engine-strict`、36 項測試、TypeScript 與正式 Vite build 成功；Pages Node 22 workflow 未改。
- 手機／桌機遊戲測試、模擬 Firebase 的雲端操作測試、真實 Auth SDK + 本機 Auth Emulator 的桌機／Android 模擬帳號流程，均在固定 SDK 版本後重跑通過。

## 驗收中發現並修正

1. 較嚴格 revision 規則可能先將並行 commit 拒絕為 permission-denied，早於 SDK 的 transaction retry。Adapter 現在僅在此錯誤後做一次正常授權的 server read；確定 revision 與預期不同才分類為 RevisionConflict。若 read 也被拒絕或 revision 未改，保留原錯誤。沒有忽略規則或放寬權限。
2. Firebase 13 的 Node 需求與現有 Node 22 流程不符，固定為 Firebase 12.19.0／rules-unit-testing 5.0.2，lockfile 去除重複 Firebase core registry。CI 流程、本機存檔格式、revision 與備份協定不變。Clean install 與實際 Node 22 操作驗證已完成。
3. 環境系統 HTTPS trust 與 Chromium NSS 原本不一致；獲准寫入既有 NSS 目錄後，使用 certutil 匯入環境提供的公共代理 CA。未使用 ignore-certificate-errors，未關閉 TLS／主機名稱驗證。之後正式 Google API／Firestore SDK 才可在瀏覽器正常連線。

runtime API 的 network policy 狀態仍是 unknown，因此不宣稱控制平面已回報 enforced；可連線與交易成功以實際操作為證據。

## 待完成

- Google 真實 popup 可開到 Firebase auth helper，但 helper 使用 `www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig`，此網域仍遭代理 CONNECT 403。已將 www.googleapis.com **追加到環境網路草稿**，保留其他項目；需環境設定檢閱、儲存並發布後重試。保存草稿不等於目前 runtime 已套用。
- 沒有輸入 Google 個人帳密，因此未完成 Google 正式登入／連結、實體 Android 與真人跨裝置角色流程。正式驗證／重設郵件收件亦尚待真人驗收；Auth Emulator 通過不等於郵件已送達。
- 本次正式 backend 測試使用新建、未驗證信箱的 QA 帳號，直接驗證 SDK 與 owner-only 規則；遊戲的「密碼帳號須驗證才可綁定角色」前端保護未修改。正式 Email 已驗證玩家的端到端流程仍需用自己的帳號驗收。

## 只需清理兩筆 QA 文件

兩個臨時 Authentication 帳號已成功刪除，測試腳本未保存或輸出密碼與 token。本次工具沒有、也不能透過用戶端繞過 Firestore 的禁止刪除規則。

專案擁有者可在 Firebase Console → Firestore Database → `(default)` → Data，只刪除以下兩個 **QA main 文件**：

- `users/u2jBynAsP9XbaTDWauL0gYZAQpA3/saves/main`
- `users/x0OQkNoU14bKzmMKdCSbP4CHnOi2/saves/main`

payload 內有 `QA temporary fixture` 裝備標記。不要刪除整個 users 集合或其他 UID，不必修改安全規則來清理。這些 UID 是已刪除的測試身份，不是玩家身份或登入憑證。

PR #4 保持草稿，不合併 main、不發布 Pages、不部署 Firestore 規則。較嚴格的參考規則現在有 Emulator 證據，可由擁有者人工審閱後決定是否發布；目前提供的線上 owner-only 行為已實際確認。
