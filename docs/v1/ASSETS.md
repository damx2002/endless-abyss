# V1 原創素材與沿用界線

新增public/icons/starblade-source.svg為此專案從零撰寫的原創魔劍／星環向量圖，沒有使用第三方圖片。scripts/render-pwa-icons.mjs以本機Chromium輸出192/512 PNG及maskable512；中央主體位於maskable安全區。maskable為原創完整底色圖，不裁切既有他人作品。

角色、三個姿態、一般骷髏、骨騎士、背景與六裝備SVG沿用V0.5原創素材，來源見../v05/ASSETS.md；不宣稱V1新增十八套敵人sprite sheet。三區使用原場景分層與不同環境色，十八個敵人以同一套骨骼剪影表現、附不同真實戰術。新技能使用現有姿態＋程式特效，並非新增手繪逐格動畫。後續美術仍需區域背景與敵人輪廓的獨立插畫／動畫；目前優先完成正式玩法、資料與PWA。

Workbox/vite-plugin-pwa與既有Phaser/Firebase授權由npm套件隨附LICENSE管理；沒有引用第三方遊戲角色或外部圖片URL。
