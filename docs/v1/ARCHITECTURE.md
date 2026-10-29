# V1.0 架構與 ADR

## Gate 0／Checkpoint A

來源：V0.6 `acde13f` + Issue13 `fd21f5d`。由前者建立V1分支，Git merge整合後者；原PR15/17不動。逐段整合main imports、雲端observer、package scripts、CSS與visual測試註解，保留鍛造和安全續接雙方功能，不用整檔覆蓋。

## 模組與資料依賴

```mermaid
flowchart TD
 UI[五主分頁／遠征次選單] --> Domain[世界／成長／打造／目標 domain]
 Domain --> State[角色狀態與版本驗證]
 Combat[固定20ms Combat + effect resolver] --> Events[擊殺／掉落／探索／試煉事件]
 Events --> Domain
 State --> Save[本機備份及單一寫入閘門]
 Save --> Cloud[原UID與revision CAS]
 Save --> PWA[安全更新閘門]
 Combat --> Render[既有Phaser演出]
```

main只裝配回呼。世界內容表定義區域／敵人／事件／試煉；Combat透過可選profile/effects參數擴充，預設保持舊戰鬥等價。養成資料與渲染RNG分離。Forge、inventory、CloudSync沿用已驗證實作。

## ADR-001：採顯式 schema 4 遷移

大型系統採version4；不以schema3新增大量欄位冒險讓舊客戶端覆寫。舊1/2先經既有升級到3，再將新增bounded RPG資料補預設值，不改任何舊角色／裝備／forge／貨幣／座標。遷移在首次本機落盤前保存原JSON；JSON匯入和雲端載入亦沿用備份。舊版parseSave拒絕未知4並保護原檔，不能自動覆蓋；新程式拒絕未來5以上版本。新版本雲端metadata同樣保守驗證，revision／路徑不改。

未知新版仍須可匯出原始JSON。原過量背包不截斷。750KB雲端上限／本機保護沿用；新增collections採有固定內容ID的短陣列／計數，材料為安全整數且有上限。既有最大JSON匯入保留歷史大背包例外，新增系統嚴格bounded；正常匯出目標2MB內。

## ADR-002：所有資源動作原子且可拒絕

Domain函式在檢查所有成本、條件、容量、claim key後才同步修改；UI再通過本機保存，失敗回復此次交易欄位。不回復整份較舊角色。唯一claim ID＋完成紀錄防雙擊；委託依累計擊殺／製作／試煉進度的門檻，不採可改日期的每日重置。跨裝置由原CAS保護，不合併兩份不相容角色。

## ADR-003：PWA更新與私人網路

使用Node22/Vite相容PWA工具，prompt註冊。SW只對同源靜態資源生效，Auth/OAuth/Firestore網路不攔截、不快取。版本刷新需使用者明確按下，先保存、拒絕未決雲端選檔／modal／未過期undo／資源交易。所有必要美術採明確資源清單與大小預算，真斷網冷啟測試。保留舊快取直到新worker可用，無強制reload。

## 各模組完整定義

A整合：鍛造與續接／本機出售共同運作，全部既有測試通過。
B世界：3區12普通6精英3Boss、12事件、3試煉，真機制／資源／解鎖／返回進度，UI可操作。
C養成：3流派12天賦＋3可選技能、3套裝6特效、8配方、分解和材料，真Combat效果。
D目標：6里程碑6委託18成就24圖鑑，條件／claim／獎勵／下一目標與離線材料。
EPWA：manifest/原創icons/SW/冷啟/安全更新/standalone Auth mock與Emulator。實機Google登入另列人工gate。
F整合：完整循環、新／舊角色、多配置模擬、360/390/412/desktop、錄影與真實CI證據。

## 已實作檔案與一致性邊界

- rpg-content：固定內容ID；rpg-state：schema4子資料、限額、嚴格驗證；rpg-effects：只讀角色與裝備的效果解析。
- rpg-world：區域profile、事件序號與成本預檢、三波試煉及主線返回；combat維持唯一20ms時鐘，狀態與DoT不使用JS計時器。
- rpg-economy：nonce、天賦、配方、分解；rpg-goals：條件、重複門檻與唯一claim；UI模組只透過RpgPort提交。
- RpgPort先複製最新角色、同步完成操作、parse驗證、備份、落盤後才更新活體；儲存或預檢失敗不扣款。既有出售／undo／forge沿用原模組的回復與備份。UI內沒有等待伺服器後直接回寫舊快照的資源交易。
- local-writer的Web Lock覆蓋同源角色生命週期；pagehide先讓原保存handler完成，再撤銷權限。歷史快取pageshow須reload重新取得鎖，還原的舊頁不能恢復成另一位寫入者。沒有Web Locks時保守唯讀。
- 雲端選檔狀態的observer同時更新既有forge/inventory及新增RPG按鈕；暫停遊戲也能在完成選檔後立即使用資源操作，不需等下一場戰鬥。
- 新增材料／目標／裝備metadata都在原State payload裡，原750KB驗證、UID、路徑、revision transaction與ResumeJournal不變。沒有新增管理員憑證或正式Rules變更。
- SW僅靜態預快取，更新需保存、無undo/modal/cloud choice/busy且有寫入權；真正OS安裝受環境政策限制，證據只宣稱實際執行範圍。
