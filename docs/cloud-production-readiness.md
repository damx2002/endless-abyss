# PR #4 正式上線前驗收

更新日期：2026-10-27。PR 保持草稿，不合併 main，不改正式 Pages 網址，不發布 Firebase 規則。此表區分使用者 Console 確認、程式靜態核對及實際測試。

## 目前狀態

| 條件 | 最新狀態／證據 |
| --- | --- |
| Email/Password、Google、同信箱連結 | 使用者已確認；正式 QA Email/Password API 亦成功 |
| 授權網域 | 正式 public config HTTP 200，四個 hostname 與使用者提供內容一致 |
| `(default)` 資料庫與 owner 讀寫 | 正式 SDK 建立／讀取／並行更新已通過 |
| 角色隔離、禁止刪除／list／其他路徑 | 正式規則拒絕對應請求，16 項後端檢查通過 |
| reference 與 user-provided 規則 | Firestore Emulator 真實 SDK 兩份規則＋權限回歸共 3 項通過，含 create/update 競態 |
| Node 22 相容性 | 固定 Firebase 12.19.0、rules-unit-testing 5.0.2；Node 22.23.4 clean install --engine-strict、36 項測試及 build 成功 |
| 本機／備份／衝突 | 協定保持原狀；修正嚴格規則將競態回報 permission-denied 時的錯誤分類，只有 server read 證明 revision 改變才改為衝突 |
| Email 帳號流程 | 真實 Auth SDK + Emulator 的桌機／Android 模擬已再次通過；正式郵件收件仍待驗收 |
| Google popup | 可開到 Firebase helper；後續 www.googleapis.com 仍遭代理阻擋，已追加環境草稿 |
| 完整玩家流程／實體 Android | 尚未完成，不合併／發布 |

正式測試使用新建 QA UID 的 backend adapter，不是既有玩家，也不是已驗證 Email／Google 的完整遊戲 UI。結果與清理資訊見 [驗收紀錄](validation/README.md)。

## Firebase Console：請只補缺少的項目

### 1. 授權網域

在專案 **endless-abyss-game → Authentication → Settings → Authorized domains** 檢視：

- 正式站台須有 `damx2002.github.io`，只填 hostname，不填 https、連接埠或 `/endless-abyss/`。
- 保留專案原有 `endless-abyss-game.firebaseapp.com` 及其他仍需使用的既有網域；不必重建 provider。
- 若要在自己電腦驗收尚未合併的 PR，才額外確認 `localhost` 已加入。測試完成後可依需要移除這項測試授權。

四個網域現在亦已從正式 public config 讀回確認，無須再次新增。上列為後續維護核對清單。公開 authDomain 不需要改成 GitHub Pages hostname。

### 2. 確認資料庫 ID

使用者已確認 **`(default)`**，正式 SDK 也已在該資料庫成功建立、讀取及更新 QA 文件；目前不需要再建立資料庫。後續可在 **Build → Firestore Database → Data** 查看選擇器／ID。程式 `getFirestore(app)` 使用此資料庫，文件為 `users/{Firebase Auth UID}/saves/main`。

如果只建立了自訂名稱資料庫，請提供資料庫 ID，再調整 SDK 明確選擇；不要為了測試移動、清空或覆蓋既有資料。

### 3. 安全規則

你提供的規則已與 `getDocFromServer(ref)`、transaction `tx.get(ref)`／`tx.set(ref)` 核對：允許本人讀取、建立／更新，且禁止刪除；功能不需要集合查詢 list，暱稱存在 Firebase Authentication，沒有額外 profile 集合需要授權。

目前規則對正常 APP 的 revision transaction 相容，但同一 UID 的其他 client 仍可直接寫入錯誤欄位或跳號。**建議正式上線前檢閱 `firebase/firestore.rules` 的加強版本**：只授權 get/create/update，限定 schema/revision/payload/updatedAt、建立 revision=1、更新 revision=舊值+1、serverTimestamp 與 payload 大小。此檔不是已發布狀態，本 PR 沒有部署規則。

參考版本與使用者原稿的 Emulator 測試現在都已通過。若決定採用已驗證的參考版本，請審閱後到 **Firestore Database → Rules** 對正確資料庫貼上、審閱並 Publish。一般功能的 owner-only 規則已相容，不需為了排除目前的環境代理錯誤而放寬權限。

亦可用 Console Rules Playground 檢查目前規則的基本隔離：

- 模擬 get `users/test-alice/saves/main`，登入 UID=test-alice：應允許。
- 相同文件，UID=test-bob 或未登入：應拒絕。
- 本人的 delete 或 `users/test-alice/saves/other`：應拒絕。

集合 list 的拒絕由 SDK Emulator 測試涵蓋，不要求在不支援查詢模擬的 Playground 介面操作。

Playground 為規則模擬，不代表 APP 的真實登入／transaction 已通過。加強規則的格式、時間戳與並行行為請用 SDK Emulator 測試，勿用沒有正確 metadata 的手填資料推論 SDK 會失敗。

### 4. 驗證信與重設密碼信（可選）

預設 Firebase 託管操作頁可以使用，不必改。若希望直接進入遊戲內表單，在 **Authentication → Templates → 驗證信／重設密碼信 → Customize action URL** 指向現有 `https://damx2002.github.io/endless-abyss/`。

但 PR #4 尚未合併，正式 Pages 現在沒有這些新表單。**正式站更新前先保留預設信件操作頁**；不要提前把真實信件導向尚未發布的遊戲功能。本機 Auth Emulator 的自訂表單測試不受這項正式 Console 設定影響。

## 不合併 main 的實際驗收方式

正式 Pages 仍是 main，不會因 PR 存在就出現登入表單。請在自己的可連線環境 checkout `feat/firebase-cloud-save`，使用 Node 22+：

```sh
git fetch origin
git switch feat/firebase-cloud-save
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

在該電腦用終端顯示的本機位址開啟 `/endless-abyss/`，使用實際公開設定；確認沒有設 `VITE_FIREBASE_EMULATORS=true`。這不會合併 main，也不發布正式站。

桌機與手機可使用自己的 HTTPS 測試站並授權其 hostname；本 PR 不會自行發布測試站。另一種不新增公開網址的方式是 Android Chrome USB 遠端偵錯：在桌機 Chrome 的 inspect Devices 中設定 Port forwarding，將手機的 5173 轉到電腦的 localhost:5173，再在手機 Chrome 打開對應的本機 `/endless-abyss/` 路徑。此方式也需要 localhost 授權，並由裝置擁有者自行操作登入。

### 讀寫與衝突驗收順序

使用自有測試帳號，兩個裝置都先下載 JSON 本機備份；不在聊天提供密碼、ID token 或重設碼。

1. 訪客先玩幾場，記錄本機等級／金幣。登入（密碼帳號需完成驗證）後應先比較存檔，**沒有選擇前不建立／覆蓋雲端文件，也不替換本機**。
2. 雲端空白時選「保留本機並上傳」。在 Console Authentication → Users 取得自己的 UID，Firestore Data 應出現同 UID 的 main 文件：schema=1、revision=1、payload=JSON 字串、updatedAt=Timestamp；沒有密碼或額外帳號憑證。
3. 第二裝置以同帳號登入，先看到選擇，再選雲端。角色進度應一致；舊本機備份存在，單純下載不增加雲端 revision。
4. 第一裝置戰鬥取得資料變更後立即同步；距上次寫入不足 15 秒時依畫面稍候。文件 revision 應增加。暫停探索且不改裝備／設定，等候超過一分鐘，純 savedAt 更新不應造成 revision 增加。
5. 保持第二裝置舊 revision，先讓第一裝置再成功同步；第二裝置也取得新進度並同步，應提示版本衝突、停止自動上傳，兩邊資料不能靜默合併。明確選雲端時，先保留第二裝置備份；明確選本機時，再經 transaction 比對雲端最新 revision。
6. 對某裝置中斷網路，繼續遊玩與匯出 JSON；恢復連線後重試，若其他裝置已更新，應出現相同衝突選擇。登出不清除本機角色。
7. 驗證 Google／密碼連結：先用既有方式登入，明確連結另一方式，再在另一裝置用另一方式登入。畫面與 Console Users 應為同一 UID，只有同一路徑存檔。若另一登入方式已屬於不同 UID，應拒絕而非自動合併。
8. 測試寄驗證信、重設信、舊密碼拒絕／新密碼登入，以及 Android Chrome popup。若手機限制 popup，可先允許該站 popup；也可在可登入的桌機明確連結密碼方式，再於手機使用同 UID 的密碼登入。redirect 的跨網站儲存限制仍適用。

## 目前環境的網路與剩餘阻擋

先前所有 Firebase 端點遭代理 CONNECT 403；本次已能下載官方 Emulator jar，並成功存取 Auth／Firestore 正式 API。Chromium 原本另有 ERR_CERT_AUTHORITY_INVALID，已獲准在既有 NSS trust store 匯入環境提供的公共代理 CA，保持 TLS 與主機名稱驗證，未使用 ignore-certificate-errors。

runtime status 的 network_policy.state 仍回報 unknown，不能宣稱控制平面已回報 enforced；本文件的可連線／交易證據來自實際操作，而不是把草稿當作 runtime。

Google helper 還會呼叫 `www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig`。該 hostname 不在先前清單，實際 popup 與獨立請求仍出現代理 CONNECT 403。已保留原有項目，僅追加 **www.googleapis.com** 到環境網路草稿；需在環境設定檢閱、儲存並發布後重試。這是雲端執行環境設定，不是 Firebase Console，也不會合併 main 或發布 GitHub Pages。

需要保留的服務 hostname 為 identitytoolkit.googleapis.com、securetoken.googleapis.com、firestore.googleapis.com、apis.google.com、www.googleapis.com、endless-abyss-game.firebaseapp.com、accounts.google.com、www.gstatic.com，以及 Emulator 下載的 storage.googleapis.com。

## 接下來要做的事

1. 套用上述新增 www.googleapis.com 的環境草稿，重試 Google popup。沒有要求重建已正確的 Console provider、授權網域或資料庫。
2. 使用自己的已驗證帳號，在可連線環境依前述順序完成真人 Google／郵件送達／實體 Android 與完整遊戲 UI 的跨裝置驗收。測試密碼與 token 不交給聊天。
3. Console 可選擇發布已經 Emulator 驗證的較嚴格參考規則；本 PR 不會自行修改已發布規則。
4. Console 僅清理兩個 QA main 文件；兩個 QA Authentication 帳號已刪除。完整路徑在 [驗收紀錄](validation/README.md)，不刪除 users 集合或其他玩家資料。

本次正式 SDK 16 項後端檢查、Firestore Emulator 3 項、Node 22 clean install／36 項／build 及手機／桌機／Auth Emulator 回歸均已通過。完整真人流程仍有上列條件，因此 PR #4 保持草稿。
