# 安全自動合併與 Pages 發布（預設停用）

本設定 PR 必須人工審核、人工合併。合併設定 PR 本身不代表啟用自動合併。請先確認策略與 GitHub Actions 實際結果，最後才手動設定啟用變數。

## 可自動處理的範圍

只允許同一 Repository、PR 作者具有 write / maintain / admin 權限、非草稿、目標 main 的 PR。

只允許修改既有 `src/ui-copy.json`、`src/cosmetic.css`，最多兩個檔案，不能新增、刪除或重新命名。

- JSON 只包含首頁非關鍵文案 `tagline`、`intro`，每段 1–120 字，不含 HTML 或控制字元。
- CSS 只允許 `.sigil`、`.brand small` 的六位十六進位 `color`。不允許 URL、import、註解、跳脫、布局或控制項樣式。這是刻意限縮的初始範圍。
- 現有 `src/style.css` 與 `src/main.ts` 混合遊戲及控制項，不能直接當低風險；其他文案、CSS、視覺調整仍需人工合併。
- 戰鬥、掉寶、成長、存檔、離線、依賴、測試、部署、安全、審核規則的變更，一律無法通過自動政策。標籤不是授權來源。

## 信任邊界

`PR validation` 使用 pull_request 事件，以只讀 token、停用 Git checkout credential persistence，執行鎖定依賴安裝、測試、正式建置、手機／桌機瀏覽器操作。

`Safe auto merge` 使用 workflow_run 事件，只 checkout main，從 main 執行可信任政策；不下載 PR artifact、不執行 PR script、不使用 PR body/label 拼接 shell。寫入 token 只存在該 job，不使用 PAT 或管理員 token。

合併前透過 GitHub API 重新查驗 workflow 路徑、作者權限、repo、SHA、所有修改檔案及內容、所有 check runs / commit statuses，以及分支保護。超出分頁上限、未知格式、失敗、跳過、取消、檢查尚未完成、保護設定讀取失敗等一律拒絕。

要求 main 的 classic branch protection 啟用 required status checks、strict up-to-date 與 enforce admins，且含 `Required validation`。最後使用指定 head SHA 的 REST merge（squash），由 GitHub 再次執行分支保護；不使用管理員 bypass。額外的 review / conversation 等保護要求亦必須滿足，否則不能合併。

GITHUB_TOKEN 的合併不會觸發一般 push workflow，因此 Pages 在 `Safe auto merge` 完成成功後，另由 workflow_run 觸發，僅 checkout main 並重新測試建置。未合併或被拒絕不會發布 PR 內容。設定未啟用時可能重新部署原 main，沒有 PR 內容會進入網站。

## 人工啟用清單（審核確認後執行）

現況調查：`allow_auto_merge=false`；main GraphQL branchProtectionRule 為 null；Rulesets 為空。REST branch protection 與 Actions workflow permissions 查詢被 integration 權限拒絕，不能宣稱已設定。

1. 人工合併此設定 PR。先提交一個低風險測試 PR，確認 `Required validation` 在 Actions 出現並成功。
2. Settings → Branches → classic branch protection，保護 main：Require status checks to pass，指定 GitHub Actions 的 `Required validation`；Require branches to be up to date；Do not allow bypassing / Include administrators。禁止 force push 和 branch deletion。若只設定 Rulesets，本實作會保守拒絕，須另行人工審核擴充 API 驗證。
3. 如組織要求人工 review，請保留；它會使低風險 PR 也等待必要 review，不得為了自動合併移除既有安全要求。
4. Settings → General → Pull Requests：允許 squash merge、Allow auto-merge。此設定作為顯式授權開關；控制器本身使用指定 SHA 的受保護 merge API。
5. Settings → Actions → General：允許這些 GitHub 官方 Actions 與工作流程所需的個別 job permissions。預設 token 保持 read-only；workflow 內僅合併 job 要求 contents write、pull-requests/checks/statuses/actions read。沒有新增管理員權杖。若組織限制拒絕該權限，保留人工流程，不繞過。
6. 確認 Pages Source = GitHub Actions（網址 `/endless-abyss/` 不變）。
7. **最後，經使用者確認後**，Settings → Secrets and variables → Actions → Variables 設定 `SAFE_AUTO_MERGE_ENABLED=true`。本 PR 不會建立該變數或修改 Repository 設定。
8. 新建只改允許文案的小 PR，觀察 CI → 自動政策 → 合併 → Pages 成功；再測試修改核心檔案必須被拒絕。受限環境若讀不到保護規則，即使 CI 通過仍拒絕合併，請人工處理，不添加 PAT 作為繞過。

## 停用與限制

刪除變數或設為 false 即停用後續合併；已在執行的 job 另須在 Actions 取消。高風險 PR 仍可人工合併，正常 push Pages 保持原流程。設定 PR、政策和部署修改永遠不能自行通過允許清單。

此 PR 的首次 CI 不是上線後自動合併／發布的端到端證明；需完成上述人工設定後再驗收。若 PR SHA 或 base 改變、其他檢查較晚完成，可能保守拒絕；待全部條件滿足後重跑 PR validation。不要為此放寬條件。
