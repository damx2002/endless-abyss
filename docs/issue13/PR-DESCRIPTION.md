Closes #13

修復 V0.5.4 重開後必須先上傳本機才能出售的問題。以 main `bd735ea` 建立獨立修復，不包含 V0.6 PR #15 或 PWA。

`connect()` 改為區分可信續接、首次選檔與實際衝突。同 UID 的上次成功同步基準會綁定 revision、base SHA-256 與最後保存的本機 SHA-256；啟動先驗證原檔，再核對遠端，內容相同或可信本機正常前進才安全接續，接續本身不寫Firestore。不同 UID、無基準且資料不同、遠端改版或無法確認時不盲目上傳，實際寫入仍採原有 transaction CAS。

待選檔／版本衝突時，新增明確的「僅本機出售，不上傳」，單件、批量、快速清理與30秒撤銷可正常使用。背包頂部與固定操作列提示未決雲端狀態與選檔入口。出售／撤銷前先保存備份，持久化失敗則回復該次交易的物品及金幣；撤銷不回復整份角色。帳號／角色切換及非同步續接中換角會使舊授權失效；雲端載入前備份最新本機。

原 schema 3、角色、等級、裝備ID／rolls／locks、背包、金幣、輪迴、cleanup、750KB安全上限與JSON匯出入保留。沒有修改戰鬥、掉寶、Firebase Console／Rules、正式玩家資料或Pages部署。

本機驗證：Node.js22 strict clean install、91項單元、TypeScript/Vite，手機360×800／390×844及桌機各5次重開，每次單件／批量／快速清理與撤銷均不要求上傳。Cloud mock、真實Firestore SDK Emulator 5項、Auth Emulator桌機／Android、舊遊戲／分頁／背包／技能Boss／美術回歸。完整結果：[說明](docs/issue13/README.md)、[測試結果](docs/issue13/browser-results.json)、[手機畫面](docs/issue13/media/phone390-local-only.png)。

回歸時修正了連點第二下可能碰到新出現撤銷列的問題：撤銷約310ms後才可點，仍保留30秒安全期間。舊測試「同內容仍必選檔」更新為驗證安全續接不寫入；先前失敗與Vite HMR中斷未當作通過紀錄。

舊V0.5.4沒有續接基準且兩端不同時，首次更新仍需明確選檔，或可先僅做本機出售；不會猜哪份進度更好。成功確認／同步後才能安全續接。PWA尚未實作，本PR不宣稱已驗證獨立PWA模式。請保持Draft待S25 Ultra實機驗收；不合併、不部署。

同UID網路重試使用獨立連線世代，不改帳號身分世代；尚在30秒內的同角色撤銷仍有效。恢復連線會先核對revision／base再續接，不因此直接上傳。

CI美術步驟曾失敗，另修正既有50ms clock RPC目標競態：等待餘裕2000ms，攻擊pose仍精確140ms且保留所有斷言，失敗時輸出annotation與診斷檔，沒有跳過測試。最終Actions必須全綠再人工驗收。

續接fingerprint屬於可選metadata；計算失敗時不會讓已成功寫入的本機存檔被誤報失敗或回滾交易，缺少可驗證proof時仍要求選檔。
