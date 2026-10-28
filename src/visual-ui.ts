import { applyVisualSettings, visuals, type VisualSettings } from "./visual-settings";
import type { Slot } from "./game";
const iconNames: Record<Slot, string> = { 武器: "sword", 頭盔: "helm", 盔甲: "armor", 手套: "glove", 鞋子: "boots", 戒指: "ring" };
export function equipmentIcon(slot: Slot) {
  return `<svg class="equipment-icon" viewBox="0 0 64 64" aria-hidden="true"><use href="${import.meta.env.BASE_URL}art/v05/equipment-icons.svg#${iconNames[slot]}"/></svg>`;
}
export function mountVisualUI() {
  const root = document.createElement("section");
  root.id = "visual-settings";
  root.className = "panel visual-settings";
  root.dataset.mobileTab = "settings";
  root.innerHTML = `<div class="section-eyebrow">旅途偏好</div><h2>旅途設定</h2><div class="settings-links"><a href="#cloud-account">玩家帳號與雲端同步</a><a href="#save-backup">JSON 存檔備份</a></div><div class="visual-options">${([
    ["effects", "魔法光效", "劍光、命中與掉落光粒"],
    ["reducedMotion", "減少動畫", "關閉鏡頭震動、視差與呼吸動作"],
    ["lowPower", "低效能模式", "減少動畫、視差及光粒數量，移除環境粒子"],
    ["sound", "戰鬥音效", "輕量合成劍聲與 Boss 出場音（預設關閉）"],
  ] as [keyof VisualSettings, string, string][]).map(([key, label, hint]) => `<label><input id="visual-${key}" type="checkbox" ${visuals[key] ? "checked" : ""}><span>${label}<small>${hint}</small></span></label>`).join("")}</div><p>僅影響演出，不改變戰鬥速度或傷害。偏好保存在這個瀏覽器，角色及雲端存檔格式不變。</p><div class="art-note"><span>星輝古代遺跡</span><small>各樓層暫共用星輝遺跡與骸骨敵人外觀，實際名稱與能力依迷宮進度顯示。</small></div>`;
  document.querySelector("main")!.insertBefore(root, document.querySelector(".save-tools"));
  root.querySelectorAll<HTMLInputElement>("input").forEach(input => input.addEventListener("change", () => {
    const key = input.id.replace("visual-", "") as keyof VisualSettings;
    applyVisualSettings({ [key]: input.checked });
  }));
  const nav = document.createElement("nav");
  nav.className = "rpg-nav";
  nav.setAttribute("aria-label", "遊戲導航");
  nav.innerHTML = `<a href="#adventure" aria-current="location"><span>◇</span>冒險</a><a href="#character"><span>♧</span>角色</a><a href="#inventory"><span>▱</span>背包</a><button disabled title="後續版本開放"><span>⚒</span>鍛造<small>未開放</small></button><a href="#visual-settings"><span>☷</span>設定</a>`;
  document.body.append(nav);
  const portrait = document.querySelector<HTMLImageElement>(".avatar img");
  portrait?.addEventListener("error", () => {
    portrait.closest("picture")?.querySelector("source")?.remove();
    portrait.src = `${import.meta.env.BASE_URL}art/v05/swordsman-idle.png`;
  }, { once: true });
  applyVisualSettings({});
}
