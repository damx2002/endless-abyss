# 《無盡深淵》V1.0「異界遠征」—完整核心遊戲優先

## 策略與目標
停止將一個核心玩法拆成十幾個碎小版本。優先做出一個**能持續遊玩、各核心玩法真正連動**的日系異世界魔法劍士放置 RPG，再逐步精修美術、動畫、UI 與微調平衡。一次大型 Codex 工作任務、**模組化落地、多個 checkpoint Commit/Push、最後一份 Draft PR**，不要半成品按鈕或只在 Demo 使用的系統。

目前正式 main `bd735ea` V0.5.4；**已完成且 CI 成功的 V0.6 鍛造 PR #15** `feat/v0.6-forging` / `acde13f` 必須承接，不重寫鍛造。**Issue #13 雲端重開出售修復已完成**：`fix/v0.5.4.1-cloud-sell-resume` 最新 `fd21f5d`，Actions `40808798096` **Success**（91項單元及5項Firestore Emulator），已建立 **Draft PR #17**；請以此已通過測試的 head 整合，過去失敗的 `40781655822`／`40782148018` 不再是最新結論。**V0.6 鍛造 Draft PR #15** `acde13f` Actions `40777766571` Success。**Issue #14 PWA 現在正式納入本次 V1.0 大型交付**，不能再延後獨立小版本。

## 一、現有可沿用架構
- `src/game.ts`: 角色 Lv／XP、5 Stats、30 層×每層5戰、10／20／30 Boss、輪迴、掉落、離線最多8h、安全收益；目前 `State.version=3`、`endless-abyss-v1`，背包／裝備皆須無損。
- `src/combat.ts` + `combat-balance.ts`: 20ms 固定時計、Phaser rendering-independent、三連劍舞／雷霆魔劍／星光護盾、護盾精英／施法精英／Boss 2階；保留真傷害、技能及既有 RNG 隔離。
- `src/inventory.ts`/`inventory-ui.ts`/`quick-inventory.ts`: 五品質／隨機詞綴／6部位、背包120＋暫存40＋待領、保護裝備、智能／批量／單件出售、撤銷30秒、整理 opt-in；勿重寫。
- `src/cloud-sync.ts`/`cloud-ui.ts`、Firebase auth/Firestore UID 路徑 `users/{uid}/saves/main`、revision CAS，手動衝突選擇／JSON 備份；雲端 Bug 優先修。
- `feat/v0.6-forging`: 六部位永久+0～+10／金幣經濟／完整手機鍛造頁／模擬與測試。沿用其 commit，避免 copy/paste 二次實作。
- GitHub Pages 自動部署 main、手機五格底欄；開發不得修改正式玩家 Firebase／Rules／main。

## 二、玩家的完整循環（每項必須真的有效）
自動探索／區域戰鬥 → 戰利品、金幣、材料與事件 → 裝備比較／套裝搭配／鍛造／分解與打造 → 技能配置／天賦流派 → 挑戰精英與區域 Boss／試煉 → 任務、成就、圖鑑永久獎勵與下一個目標 → 下一輪／更難挑戰；離線回歸可以安全獲得有用資源，不跳過 Boss、不可重領。
每個模組**必須同時有資料、實際結算／戰鬥效果、UI、存檔欄位、可用測試及與至少一個其他系統的連動**。

## 三、大型版本最小完整內容（不是示範殼）
**A. 世界／探索**
- 保留已存的30層、5戰、3 Boss與輪迴座標。將1–10、11–20、21–30規劃成3個不同區域（環境、怪物表、掉落、事件、挑戰），不改壞既有角色當前樓層／輪迴。可顯示累計突破樓層，但不拿計算值替代儲存進度。
- 至少12種一般敵人（每區4）、6種精英變體（每區2）、3隻具差異機制的 Boss，**不能只有換名字和血量**；至少6種敵人特殊行為（護盾、蓄力、反擊、易傷、狀態、狂暴等），戰鬥有命中與成敗；可以先用既有 Phaser 素材的差異化視覺與清楚圖示，精細美術留後續。
- 至少12個探索事件：提供有結果的玩家選擇（例如資源 vs 風險、祝福／詛咒、短期 Buff），離線及 auto 模式應有可自訂的保守預設選項、不阻塞長時間放置；結果具 idempotency，狀態要持久或安全到期。
- 3種可重玩「深淵試煉」修正規則（例如精英護盾、敵人魔法強化、限制回血），解鎖條件、首次獎勵與重玩獎勵不同，有失敗和放棄返回主線的路徑；不得破壞原本主線樓層／Boss。
**B. 職業與戰鬥成長**
- 主角仍是**魔法劍士**，不需做多角色抽卡。3條流派（劍舞連斬／雷霆暴擊／星光守護），至少12個有數值／觸發效果的天賦節點（每派至少4）；等級及里程碑得到天賦點，既有高等角色依等級能正確追溯點數，但不自動替玩家亂點；可花金幣重置／重新配置。
- 保留原有3技能，額外實作至少3個**可選**的真實戰鬥技能或被動效果（例如破甲突刺、烈焰印記、回復劍印），不只是動畫。提供至少3個自動技能槽、切換／施放優先序策略；舊玩家預設配置與原來3技能等價。不同流派應在普通／精英／Boss 的勝率、技能事件與掉落追求出現差異。
- 改造 `Combat` 以資料驅動 registry / effect resolver 延伸，禁止複製戰鬥模擬程式；視覺與戰鬥 RNG 分離、關特效仍數值相同；敵我狀態／CD／吸收／破盾／階段等可測，避免 20ms 資源累積。
**C. 裝備與資源**
- 原五品質／六部位／詞綴、輪迴掉寶、比較、保護、批量與智能出售保留。新增至少3種套裝系列（2件／4件觸發實際效果）、至少6種裝備特殊效果或特殊詞綴、至少8張可定向打造的配方；套裝稀有裝備掉落或打造須有可追求的來源／實際機率與 UI 提示，不因自動出售誤銷毀。
- **承接 V0.6 原本六部位永久星紋**，不要另外做一套重複付費的普通強化。裝備分解→材料、金幣與材料→打造，至少2種材料與1種 Boss／試煉稀有材料；材料上限／產出／消耗與物品容量具安全上限，統計 UI 能看清。出售拿金幣、分解拿材料，有真實取捨。批量分解與自動分解屬於可開啟功能，**舊玩家原本出售／保護／鎖定偏好不被改變**；沒有明確授權絕不能自動分解史詩／傳說或具特殊效果裝備。
- 部位強化／打造／換裝對 `stats()`、技能、套裝均有實際效果；裝備比較可顯示「原始屬性／鍛造加成／套裝與流派後的實際效果」和保守估值，不能只用一個 power 總分替玩家決定。
**D. 可回來玩的長期目標**
- 至少6個主線里程碑、6個可反覆完成的委託、18個成就、24個可解鎖的圖鑑條目（敵人、Boss、套裝、事件可混合）；**不是靜態條列**，每個都有進度、解鎖／完成條件，部分包含一次性領取獎勵或可解釋的永久能力效果，必須防重領。
- 進度中有 1 個永遠清楚可見的「目前主要目標／下一個可達成目標」，引導玩家從前期到第13輪以後；長期循環依難度成長，不把完成30層當作遊戲結束。
- 不用客戶端日期自行製造易刷的每日登入獎勵；採遊戲實際里程碑、累積擊殺、挑戰／委託次數等可驗證事件。後續若想有日／週任務再獨立加可信時間策略。
**E. 放置／離線與導航**
- 保留自動戰鬥與離線上限8小時，離線只算安全普通怪、不推進劇情 Boss；根據進度安全累積金幣、XP與材料等（配合新玩法），套用自動整理規則但不超 120＋40＋待領、不重複領取任務或事件獎勵；不能靠改系統時間重複領。
- 保留手機五格主要導航（冒險、角色、背包、鍛造、設定）；新增世界地圖／試煉／任務／成就／圖鑑用冒險頁的次選單或集中「遠征」面板，避免8～12個底部 Tab、無限捲動或無法到達功能。
- 保留現有美術基調和角色身份，先滿足可玩完整度，允許程序化簡易標示／素材暫代，但敵人可辨；不得用純空白／disabled 畫面冒充已完成。

## 四、架構與舊存檔安全
- 建新 `feat/v1-full-core-rpg` 分支，**由已通過CI的 `feat/v0.6-forging` head `acde13f` 派生**（保留該分支／PR #15 原狀），在該分支繼承鍛造；待主分支合併時仔細解衝突。
- **Gate 0：整合已全綠的 Issue #13／Draft PR #17**，取最新 `fd21f5d` 而非舊失敗 Commit；在 V0.6 派生的 V1.0 分支上用 Git merge/cherry-pick 安全整合，明確處理 main.ts/cloud-ui/cloud tests 衝突，重跑 cloud mock/Emulator 與同UID五次重開、實際衝突不自動覆蓋；保留鍛造 PR #15 原狀。
- 保留 localStorage KEY `endless-abyss-v1`、Firestore UID `users/{uid}/saves/main` 及 revision/CAS；建議對大型新增資料採 **`version:4` 有損防護的顯式遷移（舊 1/2/3 -> 4）**，在 migration 及匯出前先備份，未知未來版本禁止自動覆寫。若採仍 version 3 的 optional-fields，須證明舊版客戶端不會遺失新系統進度。高風險之處由 Codex 先撰寫 ADR 選擇並測試再實作。
- 所有舊角色 Lv、XP、gold、kills、floor、battle、clears、progress、mode、fallback、gear/bag/stash/pending/deferred、Item.id/stats/rolls/quality/lock、cleanup/lootPolicy、forge、Cloud revision、UID 不變；舊進度補初始圖鑑／成就／點數時不可重複發獎、不可自行推進 Boss。
- 新材料、任務、事件、收藏資料採 bounded、validated、compact 結構，預算保留 Firestore 750KB、JSON import 2MB；防 NaN、負資產、溢位、重複 claim、UI 連點、跨裝置競爭；遊戲邏輯集中在 domain modules，`main.ts` 只組裝。
- 每一個永久資源／獎勵以 transaction/claim key 保證 idempotent，不假設本機多個瀏覽器分頁能無衝突；PWA 依 Issue #14 與下方 V1.0 PWA 節納入同一整合版本，維持 GitHub Pages base `/endless-abyss/`，不得改掉原有連結。
- 系統設計保持現有 Firebase 規則；除非安全測試與必要性證明，禁止修改 Console／正式 Firestore Rules／線上玩家文檔。

## 五、Codex 執行方式（一次任務、分模組與 checkpoint）
先輸出 `docs/v1/ARCHITECTURE.md`（模組圖、數據依賴、記錄事件與 claim、兼容策略、各模組最小可用完整定義）+ `docs/v1/GAME-DESIGN.md`（內容表／完整玩法循環）+ `docs/v1/ACCEPTANCE.md`（表格）+ `docs/v1/BALANCE.md` 初期模型。
- **Checkpoint A**：基線 CI、雲端選檔出售 Issue #13 修好、舊檔相容；Commit/Push。
- **Checkpoint B**：資料驅動區域、敵人、事件、試煉和真戰鬥效果；Commit/Push。
- **Checkpoint C**：天賦／技能槽／裝備套裝／分解材料／打造與保留鍛造；Commit/Push。
- **Checkpoint D**：任務／成就／圖鑑／長期引導／離線聯動；Commit/Push。
- **Checkpoint E**：PWA manifest／icons／service worker／離線啟動／安全更新／Auth回歸；Commit/Push。
- **Checkpoint F**：手機 UI／平衡模擬／完整回歸／文件／展示影片；Commit/Push，Draft PR `feat/v1-full-core-rpg` → `main`。所有中間點可在同一 Codex 任務內完成，但**不可因 cloud 失聯丟失未提交進度**。
- 若上下文／執行環境不足，保留分支完成狀態並在同一 Draft PR 列出**未實作系統**，不要靠佔位符假裝完成；繼續從 checkpoint 交接，不需要強行塞到一個巨大未提交 patch。
- 不可自行合併 `main`、PR #15、PR #2，也不公開 GitHub Pages。**PWA Issue #14 已併入本次 V1.0 大型任務的交付範圍**；不要將功能拆回另一個對外版本。

## 六、量化驗收（必須實機再驗）
- 選定第13輪 Lv170的舊角色，原角色／裝備／金幣／雲端繼承且保護，登入與雲端重開至少5次，單件出售／鍛造可使用；雲端另裝置覆寫會顯示選檔，不會自動吞進度。
- 新手能完成完整路徑：戰鬥→區域事件→分解材料→打造→換裝→配置技能／天賦→試煉／Boss→完成委託／領獎→繼續下一輪；不是只顯示教程。
- 至少「3區／12普通敵／6精英變體／3 Boss／12事件／3試煉／3流派／12天賦節點／額外3技能／3套裝／6特效／8配方／6主線目標／6重複委託／18成就／24圖鑑條目」，有資料、機制與回饋；完整內容表和可自動驗證的標準，不以畫面顯示的文字數量替代。
- Lv1/30/80/170/250 × 輪迴1/5/13/20 × 弱/中/強裝備，固定 seeds 比對勝率、TTK、精英技能觸發、材料每小時收入、打造／鍛造成本與長期成長；別讓99%戰鬥一刀死或所有 Boss無敵，需輸出對照數據並標示不可勝組合。
- 離線8h／現有自動出售與撤銷／滿包／活動事件獎勵重覆／新舊存檔遷移、Auth＋Firestore Emulator、Playwright手機360／390／412與桌機、Chromium長時間計時器及內存 smoke，全部 CI 綠；不得寫正式 Firebase。
- 提供 S25 Ultra 模擬畫面截圖、至少一段「30～90秒實際打完整循環」錄影（註明模擬 vs 實機）、Draft PR連結與 Checklist；PR維持 Draft，不部署、不宣稱已實機測過。

## 必須避開的錯誤
- 不重寫已成品 V0.5.2/0.5.3/0.5.4/V0.6、不做僅有空按鈕、不得以新增系統破壞舊角色戰力；別把所有玩法拆成十幾個版本。
- 需要真的可玩：事件改數據、套裝改戰鬥、天賦改技能、資源能消耗、任務可領取、收藏可解鎖、試煉可勝／敗、offline 狀態可保存。


## 七、V1.0 新增必交付模組：PWA（2026-10-29 更新，優先級在核心玩法整合之後，但屬同一 Draft PR）

**本節為 2026-10-29 使用者新增明確需求，優先於本文任何舊版「PWA留後續」敘述。** 以 [Issue #14](https://github.com/damx2002/endless-abyss/issues/14) 為功能契約；Codex 不要將 PWA 省略成後續另做的小版本，必須在 V1.0 分支同一大型開發完成／測試後納入 Draft PR。

1. 安裝與視覺：在 Vite+TypeScript+Phaser 專案加入相容 Node22 的 `vite-plugin-pwa`／Workbox（或經測試的等效方案），manifest `id`、`name: 無盡深淵`、`short_name`、`lang:zh-TW`、`display:standalone`、`start_url:/endless-abyss/`、`scope:/endless-abyss/`、theme_color/background_color、192/512 PNG including maskable、安全區；原創劍與深淵星紋圖示，不使用未授權圖像。Vite `base:/endless-abyss/` 和 GitHub Pages 子路徑正確。
2. 首次線上完成快取後，斷網可從桌面圖示**重新開啟**遊戲並載入必要 UI／Phaser 美術／localStorage 角色；可以安全離線自動戰鬥，仍按現有最多8小時的離線結算，不承諾關閉App後在背景持續執行。
3. 預快取 app shell／必要資源，針對大型 PNG/WebP 使用明確大小策略和 runtime cache／lazy load；不得讓單個大美術檔導致 precache 超限／首啟失敗。SW 不攔截／快取 Firebase Auth、OAuth、Firestore API 或私有帳號資料；**雲端寫入永遠以現有 revision CAS 交易**。
4. 更新用 `registerType:'prompt'`，使用者選「現在更新／稍後」，刷新前先確保本機進度落盤且無未決雲端切換、交易、出售撤銷／高品質出售確認；不要默默 reload、損失30秒撤銷權或用舊快取破壞新版 schema。測試多版本 SW 升級與回滾策略、cache cleanup。
5. Android S25 Ultra 的 Chrome「安裝應用程式／新增到主畫面」，獨立視窗沒有網址列，安全區不遮住五分頁；其 360×800、390×844、412×915、桌機與 PWA standalone display-mode 皆可讀／操作。
6. Google 與 Email Firebase Auth 需測試 standalone 登入、重開登入保持、跨裝置雲端同步、首次選檔、本機離線出售、雲端版本衝突；Android popup／redirect 行為可能不同，遇到失敗需有清楚 fallback 且不能破壞本機角色。Firebase 官方第三方儲存限制指引：https://firebase.google.com/docs/auth/web/redirect-best-practices 。GitHub Pages 是靜態站，不能假設可以直接反向代理 Google/OAuth 路徑。
7. 安裝前提示先匯出 JSON 備份；PWA 和同瀏覽器網頁可共用同源儲存但不可對跨瀏覽器或不同安裝模式作無條件保證，不能憑安裝狀態自動清空角色。
8. 至少有 manifest/installability 檢查、SW scope／子路徑測試、真離線**冷啟**測試、從舊版快取更新到新版、雲端不被快取污染、存檔遷移、Firebase Emulator 及模擬 Android 瀏覽器證據；S25 Ultra 真機驗收屬 PR 人工 gate，未實測不得宣稱通過。
9. 本模組在 Checkpoint E 完成並 Commit/Push，同一 V1.0 Draft PR **不可自行合併或發佈**；若在 CI 中不成功，清楚標明未達成，不得用假的 manifest 或裝飾性安裝提示算完成。

## 八、最新整合順序
1. `feat/v0.6-forging` `acde13f` 為 V1.0 新分支基底，保留原 PR #15 不動。
2. 從已通過 CI 的 `fix/v0.5.4.1-cloud-sell-resume` `fd21f5d` 整合修復，保留 PR #17 不動；合併衝突須人工逐檔確認與補回歸測試，絕不可直接覆蓋 `src/main.ts`。
3. Core Gameplay → Content → PWA → Integration Acceptance 順序，**同一大型任務與最終同一 Draft PR**，分 checkpoint Commit/Push 防環境中斷。

