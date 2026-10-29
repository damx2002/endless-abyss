# V0.6 驗證紀錄

合成測試資料，沒有正式 Firebase 讀寫。基準 main `bd735ea`；Node.js22。全部回歸完成後，再做 npm ci --engine-strict、npm test、npm run build 及 simulate:forge。

- 單元測試：87/87（78項既有＋9項鍛造）。
- TypeScript/Vite：通過；仍有既有大型 bundle 警告。
- 固定 seed 鍛造模擬：240組狀態，每組四類敵人各7次。實作結果與預實作倍率逐項一致。保留各類敗北結果。
- V0.5.2 戰鬥及 V0.5.3 掉寶模擬：通過，無既有報告變更。
- 鍛造瀏覽器：360×800、390×844、412×915、1440×1000 通過。涵蓋舊檔讀取、預覽無扣款、雙擊只扣一次、換裝保留、背景戰鬥、重新整理、JSON匯出與匯入、低效能無動畫；空槽、滿級、金幣不足、儲存quota錯誤皆不扣款。
- Cloud UI mock：已通過首次選檔與衝突禁止鍛造、出售撤銷保留星紋、跨裝置載入；離線鍛造後恢復同步情境也已通過。
- Firestore實際SDK／Emulator：4/4通過。本人路徑與其他UID隔離、revision CAS、不同裝置競爭、拒絕刪除／list、存檔metadata限制、讀取有權而寫入無權錯誤、鍛造／出售／撤銷／暫存／待領／清理設定共同往返；舊裝置撤銷不得覆蓋另一裝置新增星紋。
- Auth Emulator桌機註冊、暱稱、驗證、密碼重設、登入持續、同UID多context、密碼不入存檔通過；Android完整流程也已獨立重跑通過。
- V0.5.2實際Phaser戰鬥：通過。三技能、真實連擊、護盾、Boss兩階段與新星、特效開／低效能關閉完整events相同；seed123 Boss21.92秒勝利，剩2914HP；32物件、0 pending、0 Phaser計時器。
- 既有遊戲瀏覽器：手機／桌機通過，包括canvas、自動勝利、暫停、離線、裝備、重整與無錯誤。
- 手機真分頁（含第五頁）、背包與美術瀏覽器：全部依序重跑通過。67件快速清理仍為1次操作，保護規則及撤銷不變；舊5000件背包不截斷。

前次併行執行時，tabs與inventory的page.reload逾時、visual的pauseAt目標時間已過、Auth Android導覽逾時。這些不是成功紀錄；tabs、inventory、Auth在降低併行負載後均通過。visual在獨立重跑仍重現50ms目標競態，因此只修改測試的clock.pauseAt目標餘裕至2000ms；攻擊本身仍精確runFor(140ms)，重跑通過，遊戲動畫／戰鬥時序未改。新增測試曾遇到本機未指定Playwright ffmpeg cache路徑，已使用現有 `/workspace/.cache/ms-playwright`；未加入任何遊戲依賴。

## 畫面與操作錄影

- [360×800鍛造](media/phone360-forge.png)
- [390×844鍛造](media/phone390-forge.png)
- [412×915瀏覽器模擬](media/s25css-forge.png)
- [桌機鍛造](media/desktop-forge.png)
- [角色部位星紋](media/phone390-character.png)
- [45.88秒操作影片](media/forge-workflow.mp4)：實際瀏覽器錄影，角色→鍛造武器／盔甲→增加能力→冒險自動戰鬥→換新武器→角色／鍛造保留星紋。僅轉碼，沒有加速或剪接虛構操作。影片錄於第一次完整流程，後續只微調當前增益說明；截圖為更新後文字。
- [機器可讀鍛造測試結果](browser-results.json)

412×915只是headless Chromium CSS尺寸模擬，不代表S25 Ultra實機驗收或GPU效能保證。仍需實機確認觸控、可讀性、金幣速度與真實登入；PR應維持Draft。

## 遠端狀態

已分段推送 `feat/v0.6-forging`。首個功能版CI成功（715a245，7m9s）：[GitHub Actions](https://github.com/damx2002/endless-abyss/actions/runs/40773104929)。後續提交的完整Actions見 [分支驗證紀錄](https://github.com/damx2002/endless-abyss/actions?query=branch%3Afeat%2Fv0.6-forging)；最終交付另附實際run與commit。

建立Draft PR時 `gh pr create --draft` 回傳 `Post https://api.github.com/graphql: Forbidden`；沒有可用內建Create PR工具。因此目前不能宣稱已建立PR。完整描述見 [PR-DESCRIPTION.md](PR-DESCRIPTION.md)，建立入口：https://github.com/damx2002/endless-abyss/pull/new/feat/v0.6-forging 。不調整環境白名單、不合併main、不部署Pages、不改PR #2。
