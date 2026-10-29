// Presentation routing only. Character data, Phaser lifecycle and sync live elsewhere.
export const TAB_IDS = ["adventure", "character", "inventory", "forge", "settings"] as const;
export type GameTab = (typeof TAB_IDS)[number];
const targets: Record<string, GameTab> = {
  adventure: "adventure", character: "character", inventory: "inventory", forge: "forge",
  "visual-settings": "settings", "cloud-account": "settings", "save-backup": "settings",
};
const TAB_KEY = "endless-abyss-ui-tab";
export function tabForTarget(hash: string): GameTab | undefined {
  const key = hash.replace(/^#/, "");
  return Object.hasOwn(targets, key) ? targets[key] : undefined;
}
export function mountGameNavigation(refreshStage: () => void) {
  const media = matchMedia("(max-width: 760px)");
  const panels = Array.from(document.querySelectorAll<HTMLElement>("[data-mobile-tab]"));
  const nav = document.querySelector<HTMLElement>(".rpg-nav")!;
  let remembered = "adventure";
  try { remembered = sessionStorage.getItem(TAB_KEY) || remembered; } catch {}
  // Account action UI is already mounted and has consumed its sensitive query code.
  const accountAction = document.querySelector<HTMLElement>("#account-action");
  let target = tabForTarget(location.hash) ? location.hash.slice(1)
    : accountAction && !accountAction.hidden ? "cloud-account"
    : tabForTarget(remembered) ? remembered : "adventure";
  function show(nextTarget: string, focus = false, scroll = false) {
    const tab = tabForTarget(nextTarget);
    if (!tab) return;
    target = nextTarget;
    document.body.dataset.activeTab = tab;
    document.body.classList.toggle("mobile-pages", media.matches);
    try { sessionStorage.setItem(TAB_KEY, target); } catch {}
    for (const panel of panels) {
      const inactive = media.matches && panel.dataset.mobileTab !== tab;
      panel.dataset.inactive = String(inactive);
      // A fixed offscreen adventure retains positive parent bounds for Phaser FIT.
      // It never occupies document flow or receives focus/AT while another tab is open.
      panel.hidden = inactive && panel.id !== "adventure";
      panel.inert = inactive;
      if (inactive) panel.setAttribute("aria-hidden", "true");
      else panel.removeAttribute("aria-hidden");
    }
    nav.querySelectorAll<HTMLAnchorElement>("a").forEach(link => {
      if (tabForTarget(link.hash) === tab) link.setAttribute("aria-current", media.matches ? "page" : "location");
      else link.removeAttribute("aria-current");
    });
    const destination = document.getElementById(target);
    if (scroll) {
      if (media.matches && target !== "cloud-account" && target !== "save-backup") window.scrollTo(0, 0);
      else destination?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    if (focus && destination) {
      destination.tabIndex = -1;
      destination.focus({ preventScroll: true });
    }
    if (!media.matches || tab === "adventure") requestAnimationFrame(refreshStage);
  }
  // Keep hrefs for keyboard, copy-link, browser history and no-JS semantics.
  document.addEventListener("click", event => {
    if (!(event instanceof MouseEvent) || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || !tabForTarget(link.hash)) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    show(link.hash.slice(1), true, true);
  });
  const fromHistory = () => show(tabForTarget(location.hash) ? location.hash.slice(1) : "adventure", true, true);
  window.addEventListener("popstate", fromHistory);
  window.addEventListener("hashchange", fromHistory);
  media.addEventListener("change", () => show(target, false, true));
  show(target, false, Boolean(location.hash));
  if (accountAction && !accountAction.hidden && tabForTarget(target) === "settings")
    requestAnimationFrame(() => accountAction.scrollIntoView({ block: "start" }));
}

export function mountCloudSummary() {
  const source = document.getElementById("cloud-status")!;
  const summary = document.getElementById("cloud-summary")!;
  const update = () => {
    const text = source.textContent || "未登入";
    // This is the sync controller's latest report, never a localStorage success.
    // Successful status is deliberately past tense: newer gameplay may still be pending.
    const value = /衝突|其他裝置|又有變更/.test(text) ? "版本衝突，需選擇"
      : /請選擇/.test(text) ? "請選擇存檔"
      : /未登入/.test(text) ? "未登入"
      : /離線/.test(text) ? "離線，暫存本機"
      : /同步完成|已載入|已是最新|已安全續接/.test(text) ? "上次同步完成"
      : /正在/.test(text) ? "同步處理中"
      : /稍候|變更已保留/.test(text) ? "待同步"
      : /失敗|無法|受保護|未驗證/.test(text) ? "需處理，查看設定"
      : "查看同步狀態";
    summary.textContent = "雲端：" + value;
    summary.title = "最近雲端回報：" + text + "。最新本機進度仍須依同步排程確認。";
    summary.dataset.attention = String(/衝突|請選擇|需處理/.test(value));
    summary.setAttribute("aria-label", summary.textContent + "，前往設定");
  };
  new MutationObserver(update).observe(source, { childList: true, subtree: true, characterData: true });
  update();
}
