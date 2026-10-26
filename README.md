# 無盡深淵 The Endless Abyss

Vite + TypeScript + Phaser 原創像素放置 RPG，手機直式與桌機皆可玩。不需要後端、金鑰或外部圖片／字型。

## 本機開發

Node.js 22 或更新版本。

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

開發與預覽路徑為 `/endless-abyss/`。瀏覽器自動儲存在 localStorage；清除網站資料會失去進度。不同瀏覽器與裝置的存檔彼此獨立。

## 玩法

騎士自動攻擊並推進 30 層，每層五戰；第 10、20、30 層第五戰為 Boss。擊敗最終 Boss 開啟更強輪迴。倒下後營火恢復，重新挑戰目前戰鬥。升級恢復生命，每次勝利恢復 12% 生命。點擊背包可比較、裝備或出售；替換的裝備回到背包。

掉落有普通、優良、稀有、史詩、傳說品質，以及隨機屬性詞綴。背包上限 120 件，滿載後新掉落自動換成金幣。金幣目前作為累積資源，商店留待後續版本。

離線最多八小時，每 18 秒按目前樓層結算一次經驗與金幣；離線不推進樓層，最多獲得 20 件裝備，受背包容量限制。這是本機單人遊戲，裝置時間會影響離線結算。

## 驗證

`npm test` 驗證樓層／Boss／輪迴、成長、掉落、離線上限、存檔防護。

瀏覽器驗證（先啟動 `npm run preview -- --port 4173`）：

```sh
CHROMIUM_PATH=/usr/bin/chromium npm run test:browser
```

包括 390×844 手機及 1440×1000 桌機，檢查戰鬥勝利、暫停、版面寬度、離線收益、換裝及重載保存。截圖輸出 `.local/`。

## GitHub Pages

推送 `main` 後 `.github/workflows/deploy.yml` 自動建置並部署。Repository Settings → Pages → Source 必須是 GitHub Actions。

部署成功後： https://damx2002.github.io/endless-abyss/
