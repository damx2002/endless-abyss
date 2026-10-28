# Firebase 跨裝置存檔

基礎：main 的 V0.3，localStorage key `endless-abyss-v1`、角色資料 version 3 不變。Firebase Web SDK 的 Google Authentication + Cloud Firestore，沒有管理員金鑰，不修改 Pages URL、base 或部署工作流程。

## 提供公開 Web App 設定

已將使用者提供的 `endless-abyss-game` 公開 Web App 設定填入 `src/firebase-config.json`。未加入 Analytics、Storage 或 Messaging SDK；這次登入與存檔只需要四個公開識別欄位。缺設定時不初始化 Firebase，原本遊戲與 JSON 備份照常可用。

兩種方式擇一：

1. 為了沿用現有 Pages build、不更改 Actions，將 Firebase Console → Project settings → Your apps → Web app 的公開 `apiKey`、`authDomain`、`projectId`、`appId` 寫入 `src/firebase-config.json`。這些是瀏覽器公開識別資訊，不是管理員私鑰。此功能不需要 Storage 或 Messaging 設定。
2. 本機複製 `.env.example` 為 `.env.local`，填入四個 `VITE_FIREBASE_*` 變數，優先於 JSON。Vite 在建置時嵌入設定；Repository secrets 不會自動進入現有 Actions 的環境。因此只在本機設定 `.env.local` 不代表 Pages 已設定好，正式 build 仍建議使用方式 1。

不得放入 service-account JSON、私鑰、Google 密碼。真實專案還需啟用 Google provider、授權 `damx2002.github.io`；本機登入測試另授權 localhost。authDomain 使用 Firebase 提供的值，不應任意改成 GitHub Pages 域名。

## 操作與安全邊界

Google 登入使用 `signInWithPopup`，直接從點擊呼叫，沒有先 await 其他網路請求。登出不清除角色。首次登入（包括每次重開頁面／重登入）皆先從伺服器讀取並比較，玩家明確選擇本機／雲端，空雲端也不自動上傳。

- 保留本機：使用選擇當下的最新本機角色，經 transaction 上傳。
- 保留雲端：重新讀取 revision 防止在選擇期間雲端變更；先將本機存入 `endless-abyss-v1-before-cloud`，兩次 localStorage 寫入皆成功才換角色。備份失敗則拒絕替換。另有下載本機備份按鈕。
- 雲端載入不額外發放離線獎勵，以免多裝置重複領取；會以載入時間更新本機 savedAt。原有 localStorage 的啟動／返回分頁離線結算維持原流程。本機已發放獎勵若選雲端會被所選資料取代，覆蓋前備份仍保留。此限制在選擇前明示。
- 不嘗試把兩份角色合併。衝突先停止自動上傳、顯示兩份資料，由玩家重新選擇。
- 每分鐘只檢查本機指紋（忽略純 savedAt 更新），沒有角色變更時不發雲端讀寫。上傳最少間隔 15 秒，傳輸失敗自動重試間隔 30 秒起、最高 5 分鐘；網路恢復可重試。立即同步在無變更時讀取伺服器 revision，讓玩家檢查其他裝置的新進度。
- 傳輸中繼續遊玩的新變更不會被當成已上傳；下次再傳。登出或切換帳號後，舊請求結果不套用到新 session。
- 離線沒有排隊的盲寫：使用 server read 與 transaction，不用離線 setDoc 佇列；不能連線就保留本機。

若 popup 被擋，顯示 `auth/popup-blocked`、允許彈出視窗的說明及明確的「整頁跳轉登入」替代按鈕，不自動 redirect。GitHub Pages 與 firebaseapp.com 不同 origin；現代瀏覽器限制第三方儲存時，redirect 可能無法完成。替代首選是允許本站 popup／使用可開啟 popup 的一般 Chrome，不宣稱 redirect 在所有 Android／內嵌瀏覽器都可靠。若要全面支援受限環境的 redirect，需要另評估 Firebase 官方同源 auth helper／託管方案，這次不更改 Pages 網址。

## Firestore 文件合約與規則

固定 default 資料庫文件路徑：`users/{登入者 uid}/saves/main`。

```text
schema: 1                          // 雲端包裝格式，與角色 version 分開
revision: 1, 2, 3, ...             // transaction 內比對與遞增
payload: "{...version:3...}"       // 原有格式的 JSON 字串
updatedAt: Firestore Timestamp     // serverTimestamp()
```

每次寫入 transaction 先讀取同一文件，檢查 revision 等於本機基準；不同則提供衝突畫面。指定預期 null 時只能建立不存在的文件。SDK 自動重試也會重新做版本比較，不能把舊角色直接寫入較新的 revision。

JSON 字串存放避免大量裝備 Map 的欄位／索引膨脹。上傳前同時驗證原有存檔格式及 UTF-8 payload ≤750,000 bytes，為 Firestore 1 MiB 文件上限預留 >250 KiB 的欄位／路徑開銷。超過時保留本機，顯示整理背包／下載 JSON 備份，不截斷裝備。

`firebase/firestore.rules` 是與以上合約一致的**參考規則**，不是從使用者線上專案下載的規則，也沒有部署。僅允許 owner 讀寫指定 main 文件、建立 revision 1、更新 revision +1、伺服器時間戳與明確欄位；不允許刪除或存取其他玩家／其他文件。Firestore Rules 不能解析 JSON 角色語意，因此原有角色驗證也在 client 執行；此為單人遊戲，不是防作弊的權威後端。

已收到使用者提供的目前規則文字，快照保存在 `firebase/user-provided.rules`，與較嚴格的 `firebase/firestore.rules` 參考建議分開保留；沒有部署或替換線上規則，也沒有改變 emulator 預設所用的參考規則。

| 實際 SDK 操作 | 使用者提供的規則 | 靜態核對 |
| --- | --- | --- |
| `doc(db, 'users', uid, 'saves', 'main')` | `/users/{userId}/saves/main` | 路徑相符，變數名稱差異不影響匹配 |
| `getDocFromServer(ref)`、transaction 的 `tx.get(ref)` | owner 的 `allow get` | 相容；不需要 list 權限 |
| transaction 的 `tx.set` 建立／更新 | owner 的 `allow create, update` | 相容；不限制欄位，因此接受 schema／revision／payload／updatedAt |
| 刪除 | `allow delete: if false` | 相容；本功能沒有刪除操作 |
| 匿名／其他 uid | 不滿足 auth／uid 條件 | 就所提供完整規則而言不允許 |
| 集合查詢 list、其他文件路徑 | 沒有 allow | 就所提供完整規則而言不允許，本功能不使用 |

這份規則可支援目前 SDK 的交易讀寫與帳號隔離，但**不會在伺服器驗證 revision +1、payload 大小／型別、schema 或 updatedAt**。目前程式仍會在 transaction 內檢查預期 revision，保護遵循此流程的兩台裝置；同一帳號若以其他程式直接 setDoc，現有規則不會阻止跳號、錯誤資料或繞過版本檢查。建議需要這些伺服器保護時，人工檢閱較嚴格的參考規則後再由專案擁有者發布，PR 不會自行變更線上安全設定。

以上是對使用者貼上文字與程式的**靜態相容性核對**，不是從 Firebase 下載的部署狀態或實際權限測試。尚未確認 `(default)` 資料庫及真實 owner／non-owner 存取測試，不能宣稱線上安全規則已實測通過。

## 測試命令與證據範圍

```sh
npm test
npm run build
# 另開 terminal：npm run preview -- --port 4173
npm run test:browser
# 下列測試會自行啟停獨立 Vite 測試伺服器
npm run test:cloud-browser
```

`test:cloud-browser` 對實際 app／CloudSync 操作，但透過 Playwright route 模擬 Firebase 傳輸與登入事件；包括桌機、Pixel 7 Android Chrome UA／觸控模擬、首次選擇、跨裝置載入、衝突、備份、失敗恢復、登出與 popup-blocked 替代流程。**不是實體 Android、真實 Google OAuth、Firestore 規則／SDK transaction 的端到端通過證明。**

實際 SDK transaction 與參考規則測試另提供：

```sh
XDG_CONFIG_HOME=/workspace/.firebase-config XDG_CACHE_HOME=/workspace/.cache \
FIREBASE_EMULATORS_PATH=/workspace/.cache/firebase-emulators \
npm exec --cache /workspace/.npm --yes --package firebase-tools@15.34.1 -- \
 firebase emulators:exec --project demo-endless-abyss \
 --config firebase/emulator.json --only firestore 'npm run test:firestore'
```

需要 Java 21+ 及能下載 Google 官方 emulator jar。本次下載 `storage.googleapis.com/firebase-preview-drop/...` 被環境代理 403 拒絕，故此項未執行成功。測試檔保留，涵蓋真實 SDK 同 uid 雙 client transaction、僅一方成功、舊版衝突、匿名／跨 uid／錯誤路徑／錯誤 revision／時間戳／超大資料／刪除拒絕。

Auth Emulator 能啟動，但真實 SDK popup 仍需 `apis.google.com/js/api.js`，本環境網路拒絕該請求，登入回報 auth/internal-error。本機進度保留的錯誤處理已觀察到，**沒有完成真實 popup 登入**。

本機 emulator 模式僅限 Vite DEV + localhost/127.0.0.1 + `VITE_FIREBASE_EMULATORS=true`；正式 build 不會連接 emulator，測試帳號也不應用在真實專案。

## 已套用公開設定後的連線檢查

已使用公開設定對 Authentication public project config、Firestore 匿名唯讀探測文件 `users/cloud-save-readonly-probe/saves/main`、Google popup helper 與 Firebase auth helper 執行唯讀連線檢查。四者均被本環境代理以 CONNECT 403 阻擋，沒有成功送出 Firebase API 請求，不能據此判斷金鑰、授權網域、資料庫或規則的正確性。沒有建立、更新或刪除任何線上存檔。

套用設定後重新執行 npm test（32 項）、npm run build、手機／桌機遊戲測試與模擬 Firebase 的 Android Chrome 雲端介面測試。通過範圍僅限本機／模擬測試，實際 Google 登入與線上 Firestore 驗證仍待完成。

## 上線前待驗收

公開設定及使用者提供的目前規則文字均已取得；規則已做靜態相容性核對。仍須確認預設資料庫及實際發布狀態，並在可連線環境做權限測試。再使用兩台實際裝置的同一 Google 帳號測試首次選擇、revision 衝突、登入／登出、離線後恢復，另用不同 uid 驗證不能讀寫對方文件。Android Chrome 實機測 popup 與被擋情況。未完成前 PR 應保留人工審核，不視為雲端服務已可正式使用。

## 玩家帳號：電子郵件、暱稱與登入方式連結

本功能整合在同一個雲端存檔 PR。除了 Google，新增 Firebase Authentication 的電子郵件／密碼註冊與登入。暱稱 1～20 Unicode 字元，儲存在 Firebase Auth `displayName`，可在遊戲中修改並顯示於角色名；不增加 Firestore 玩家資料集合或更改既有角色 JSON。

密碼只從密碼欄位暫存於函式呼叫並交給 Firebase Auth SDK，提交後清空欄位，不寫入 Firestore、角色 JSON、localStorage、URL 或應用程式日誌。保持登入由 SDK `browserLocalPersistence` 保存登入 token／使用者 metadata（不含明文密碼）；不使用自行保存密碼的「記住我」。Google popup 前已完成 persistence 初始化，點擊不先等待網路準備，以保留手機使用者觸發條件。

### 註冊、驗證與角色綁定

註冊建立 Firebase UID，設定暱稱後寄驗證信；寄信失敗時帳號仍存在，提供重寄。電子郵件密碼帳號未驗證時可以繼續訪客本機遊玩，但 APP 不連接／上傳角色，直到驗證並重新確認狀態。這是 client 的綁定保護，並非宣稱現有 owner-only Firestore 規則已強制 email_verified。

完成驗證後沿用首次登入的雙存檔選擇，不自動覆蓋或綁定目前角色。改用另一帳號、登出後重登入，也重新選擇。不同裝置登入同 UID 時使用相同 `users/{uid}/saves/main`，transaction、revision、衝突停止上傳與本機備份機制保持不變。

### 忘記與重設密碼

遊戲可輸入信箱寄送 Firebase 密碼重設信；回覆採通用措辭，避免透露信箱是否註冊。驗證與重設預設由 Firebase 信件的託管操作頁完成。遊戲亦支援 `mode=resetPassword`／`mode=verifyEmail` 的 `oobCode` 連結：先檢查有效性，顯示信箱並要求使用者提交新密碼或確認驗證，處理過期／已使用代碼，密碼重設後登出、要求新密碼登入。

若要信件直接開啟遊戲內的操作表單，需由專案擁有者在 Firebase Console 的驗證信／重設信範本設定 Custom action URL 為 `https://damx2002.github.io/endless-abyss/`。本 PR 不修改 Console 或遊戲網址；未設定自訂 URL 時，Firebase 預設託管流程仍可使用。操作代碼只保存在當頁記憶體，立即從可見 URL 移除，不保存於本機或角色存檔。不支援的 mode 不自動執行其他帳號操作。

### 避免兩個登入方式產生兩份角色

- **本專案使用者已確認啟用 Email/Password、Google，並選擇「連結使用相同電子郵件地址的帳戶」。** 這是避免同信箱多 UID 的後端前提，設定來源為使用者 Console 確認，並非本環境已成功讀取遠端設定。
- 不會用 email 字串自行合併帳號或存檔，也不會在遇到 provider collision 時自動建立另一個帳號。登入錯誤提示先使用既有方式登入，再明確選擇連結。
- 已登入且驗證信箱後，可使用「連結 Google 至目前帳號」或「為目前帳號連結密碼登入」。兩者都要求確認，使用 Firebase `linkWithPopup`／`linkWithCredential`，並檢查返回 UID 不變；密碼只能連結目前帳號同一信箱。Google 連結保留既有暱稱，避免無意替換遊戲身份。
- 若 provider 已屬於另一個 UID，拒絕連結並保留原角色；不刪除、遷移或自動合併兩個既存 UID。Firebase 後端對同信箱可信 provider 的登入／連結政策由專案設定與 SDK 決定，APP 不儲存 pending OAuth credential 來偷偷連結。
- 敏感操作需要重新登入時顯示指示，不要求將密碼交給任何其他服務。沒有新增 unlink、刪除帳號或角色功能。

### 新增測試與驗證範圍

`npm test` 增加暱稱、密碼確認、驗證綁定資格與 provider collision 訊息測試。`npm run test:cloud-browser` 增加註冊未驗證不綁定、驗證後再選擇、兩種顯式連結、取消連結不執行及不寫密碼測試；此組 Firebase 傳輸／provider linking 為 mock。

**實際 Firebase Auth SDK + Authentication Emulator 測試**（不需 Firestore jar，不建立真實帳號）：

```sh
XDG_CONFIG_HOME=/workspace/.firebase-config XDG_CACHE_HOME=/workspace/.cache \
npm exec --cache /workspace/.npm --yes --package firebase-tools@15.34.1 -- \
 firebase emulators:exec --project demo-endless-abyss \
 --config firebase/emulator.json --only auth 'npm run test:account-browser'
```

該測試自行啟停 localhost 的獨立 Vite DEV 伺服器，僅在確認 demo-endless-abyss Emulator 模式後操作。桌機和 Pixel 7 Android Chrome 模擬均已通過：註冊／暱稱、重寄與消費驗證代碼、忘記密碼／重設／新密碼登入、重載保持登入、兩個獨立瀏覽器同 UID、密碼欄位清空及 localStorage 無明文密碼。驗證／重設代碼由本機 Emulator 的測試 API 取得，不代表正式寄信或郵件送達已通過。

正式 Email/Password、Google 與 one-account-per-email 已由使用者確認；真實郵件送達、Google 連結與 Android 實機，仍需在使用者專案與可連線環境驗收；Google API／Firestore 外部網路限制仍適用，不能將 Auth Emulator 通過當作線上 Google／Firestore 已通過。

## 正式上線條件追蹤

使用者已確認正式專案啟用 Email/Password、Google，以及「連結使用相同電子郵件地址的帳戶」。這三項不再列為未提供。授權網域、資料庫 ID、規則差異、未合併 PR 的測試方式與網路草稿，見 [正式驗收清單](cloud-production-readiness.md)。現有 client 讀寫／revision／備份保護保持原狀，較嚴格的參考規則僅將 read 收斂為實際需要的 get，未部署。

## 最新驗收進展（2026-10-27）

先前網路阻擋的紀錄保留作為診斷歷史；最新結果以 [正式驗收紀錄](validation/README.md) 與 [上線條件](cloud-production-readiness.md) 為準：正式 Auth public config 已讀回四個授權網域，正式 `(default)` Firestore 的 16 項 backend 檢查及兩份規則的 Emulator 測試都通過。Google helper 仍缺 www.googleapis.com 的環境網路權限，已追加草稿，完整真人登入／郵件／實體裝置流程尚未完成。

為保留既有 Node 22 部署流程，固定 Firebase SDK 12.19.0／rules-unit-testing 5.0.2 並去除重複 core registry；clean install --engine-strict、Node 22 測試與 build 已驗證。Adapter 針對嚴格規則的並行 permission-denied 僅在重新授權讀取證實 revision 已改時才分類為衝突，其他權限拒絕保持原錯誤，不放寬安全規則。本機資料與備份格式不變。較早記錄的「尚未成功執行 Firestore Emulator」現在已由成功紀錄取代，不代表完整正式玩家 UI 已通過。
