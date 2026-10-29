# Issue #13：重開遊戲後出售與安全續接

基準：main V0.5.4 `bd735ea`。獨立分支 `fix/v0.5.4.1-cloud-sell-resume`，不包含V0.6或PWA。

## 修復內容

原先每次 `connect()` 都設定 `view.choice`，背包又將所有待選檔當成出售禁令，錯誤藏在畫面下方。現在分開處理雲端續接、選檔及本機交易。

- 同UID、有效的上次同步基準，先讀取並核對遠端revision與base fingerprint，確認未改變才續接。也允許內容完全相同且沒有不同帳號／已知遠端變更的進度安全接續。接續本身不寫入Firestore，不增加revision。
- 本機從已確認基準正常累積的離線／遊玩進度可以續接；下次真正有變更才沿用現有排程上傳，實際寫入仍採Firestore transaction CAS。
- 首次使用、無可信基準、不同UID、遠端revision或內容變更、無法讀取，都不會以推測的高等級／較多金幣判定勝負。需要選檔時仍保留比較與明確選擇；無法讀取時控制器保持停止上傳。
- 待選檔或實際衝突時，可以明確按「僅本機出售，不上傳」。單件、批量、快速整理及30秒撤銷均可使用；不會以此動作選擇保留本機雲端版本，也不會解除上傳保護。
- 背包頂部和底部固定操作列顯示待選檔／衝突及本機模式，提供直達雲端選檔入口。錯誤在固定操作列顯示，避免看似按鈕無反應。
- 每次出售／撤銷前必須先寫入 `endless-abyss-v1-before-local-sale` 備份，再持久化交易結果。備份或本機寫入失敗時，取消這次操作，不扣／加金幣、不遺失道具。
- 撤銷只恢復本次物品、扣回本次售價，不回復整份舊角色。切換帳號、讀入另一份角色會撤銷操作授權並讓舊撤銷憑證失效；載入雲端前仍備份最新本機，包括選檔期間的出售與遊玩進度。
- Google登入晚到、未登入、無網路仍能本機遊玩與整理；初始讀取尚未確認時控制器不會盲目上傳。壞掉的原存檔仍由既有blocked保護，不能用新角覆蓋。

## 續接基準與安全邊界

新增瀏覽器內部鍵 `endless-abyss-v1-cloud-resume`，包含格式版本、UID、revision、base SHA-256 fingerprint及最後本機SHA-256 fingerprint，不含密碼、權杖或完整角色副本。它不是伺服器權限或防作弊機制；Firebase UID授權及Firestore transaction仍是雲端寫入邊界。

基準綁定同一個執行中State；成功本機保存後才更新本機proof。啟動時先對照保存內容，再結算原有離線收益。若保存角色與寫入基準之間斷線／關頁、metadata損毀、儲存空間不足或匯入不相符角色，會保守要求選檔。不同帳號不得重用舊基準。非同步讀取／proof計算／寫入期間切換角色，也會停止接續，不能把前一角色的確認套給新角色。

**舊V0.5.4沒有此基準且兩份進度不同時，第一次更新仍需決定如何處理雲端。** 玩家可以先只做本機出售，無須強迫上傳；完成一次明確選檔／成功同步後，之後同UID重新開啟即可安全續接。清除瀏覽器資料、換新裝置或跨帳號仍應重新確認。

角色schema維持3，原KEY、裝備ID／stats／rolls／locks、等級、金幣、輪迴、120+40+1、JSON及cleanup opt-in不變；沒有改戰鬥、掉寶、Firebase設定／Rules、正式資料或Pages網址。不開發或宣稱測過尚未實作的PWA獨立模式。

## 驗證與檔案

- `npm test`：91/91，包含五次重開、線下本機進度、未知／不同UID／損毀基準、遠端更新／刪除／相同revision不同內容、CAS衝突、非同步切換角色、備份／存檔失敗原子性與安全撤銷。
- `npm run build`：TypeScript/Vite通過，仍有既有大型bundle警告。
- `npm run test:cloud-sell-resume`：360×800、390×844、1440×1000各重開5次；每次單件／批量／快速清理＋撤銷，不要求上傳、不增加雲端revision。另有首次選檔、本機授權、真正衝突、Google初始化晚到、離線、不同UID、備份／寫入quota失敗。
- 真實Firestore SDK＋Emulator：5/5，包含同UID五次重開、出售／撤銷、離線續接、跨裝置stale revision、其他UID隔離。Auth Emulator桌機及Android註冊／驗證／重設／保持登入／同UID回歸通過。
- 既有雲端UI mock及手機四分頁回歸通過；背包、戰鬥、美術等完整回歸也已通過；最終Actions見交付紀錄。

測試只使用合成角色、本機mock及 `demo-endless-abyss` Emulator，不存取正式玩家文件。手機為Chromium視窗／觸控模擬，S25 Ultra實機仍待人工驗收。

[機器可讀結果](browser-results.json) · [手機安全續接](media/phone390-resumed.png) · [僅本機模式](media/phone390-local-only.png) · [備份錯誤提示](media/phone390-backup-error.png) · [桌機](media/desktop-resumed.png)

首輪Actions未通過；本機也發現舊雲端測試要求「相同內容仍要選檔」，已調整為驗證安全續接不寫入及不同內容必須選檔。一次執行中的Vite HMR也中斷了戰鬥測試，因此凍結程式後重跑，不把中斷當成功。

連點回歸捕捉到第二下可能命中新出現的撤銷列（點擊紀錄確認），因此撤銷按鈕在出售後約310ms才啟用；仍保留30秒期限，不會誤賣下一列或被同一次連點立即撤銷。

同UID網路重試使用獨立連線世代，不改帳號身分世代；尚在30秒內的同角色撤銷仍有效。恢復連線會先核對revision／base再續接，不因此直接上傳。

最終整合提交bf7f3c8的Actions在既有美術測試步驟失敗（公開job annotation確認；詳細log需登入，未猜測為已通過）。測試clock.pauseAt原本只留50ms，已加大跨程序RPC等待餘裕至2000ms，仍精確runFor(140ms)檢查攻擊pose，不改動畫時序或斷言；增加失敗annotation與artifact診斷。完整CI另重跑。

續接fingerprint屬於可選metadata；計算失敗時不會讓已成功寫入的本機存檔被誤報失敗或回滾交易，缺少可驗證proof時仍要求選檔。
