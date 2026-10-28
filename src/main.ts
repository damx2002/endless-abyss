import { mountGameNavigation, mountCloudSummary } from "./mobile-tabs";
import { CombatStage } from "./combat-stage";
import {Combat,combatRandom} from "./combat";
import {combatMarkup,paintCombat,reportCombat} from "./combat-ui";
import { mountVisualUI, equipmentIcon } from "./visual-ui";
import { mountCloudUI } from "./cloud-ui";
import { BALANCE as B } from "./balance";
import Phaser from "phaser";
import { createRareDropNotice } from "./rare-drop";
import "./style.css";
import {
  fresh,
  setMode,
  onDefeat,
  sellItem,
  capacity,
  parseSave,
  inventory,
  power,
  type SortOrder,
  stats,
  monster,
  win,
  offline,
  offlineEncounter,
  slots,
  qualities,
  xpNeeded,
  type Item,
  type Stats,
} from "./game";
const KEY = "endless-abyss-v1";
let state = fresh();
let storageOK = true;
let blocked = false;
let originalRaw: string | null = null;
let filterQuality = -1;
let sortOrder: SortOrder = "acquired";
try {
  originalRaw = localStorage.getItem(KEY);
  if (originalRaw) {
    state = parseSave(originalRaw);
    if (
      JSON.parse(originalRaw).version < 3 &&
      !localStorage.getItem(KEY + "-before-v03")
    )
      localStorage.setItem(KEY + "-before-v03", originalRaw);
  }
} catch {
  storageOK = false;
  blocked = true;
}
const reward = offline(state);
let paused = blocked;
let heroHP = stats(state).hp;
let foeHP = monster(state).hp;
const combatSeed = crypto.getRandomValues(new Uint32Array(1))[0];
const lootRng = combatRandom(combatSeed ^ 0xa5a5a5a5);
let combat = new Combat(stats(state),state.level,combatRandom(combatSeed));
combat.start(monster(state));
let recovery = 0;
let encounter = 0;
let selected: Item | undefined;
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
$("app").innerHTML =
  `<header><div class="brand"><span class="sigil">✦</span>無盡深淵<small>THE ENDLESS ABYSS</small></div><span class="label">V0.5.2 <b>星輝旅途</b></span></header><main><div class="topline"><div><h1>以星光為刃，向未知啟程。</h1><p>星輝遺跡 · 魔法劍士的異世界旅途</p></div><span class="status" id="save-status"><span class="dot"></span>本機自動儲存</span><a id="cloud-summary" class="cloud-summary" href="#cloud-account">雲端：未登入</a></div><div class="layout"><section class="panel battle-panel" id="adventure" data-mobile-tab="adventure"><div class="panel-head"><span id="floor"></span><span class="label" id="progress"></span></div><div class="scene-heading"><div><span class="section-eyebrow">CHAPTER I · ASTRAL SANCTUM</span><h2>星輝古代遺跡</h2></div><span class="scene-tag">魔法劍士 · 自動探索</span></div><div class="stage-wrap"><div id="stage-loading" class="stage-loading" role="status">正在開啟星輝遺跡…</div><div id="stage" role="img" aria-label="銀髮魔法劍士在星輝古代遺跡自動戰鬥"></div><div id="rare-drop" role="status" hidden></div></div><div class="battle-info"><div><strong id="hero-name">流浪騎士</strong> <span class="tiny" id="hero-hp"></span><div class="bar"><i id="hero-bar"></i></div></div><div class="enemy"><strong id="enemy-name"></strong> <span class="tiny" id="enemy-hp"></span><div class="bar"><i id="enemy-bar"></i></div></div></div>${combatMarkup}<div class="controls"><span class="tiny" id="combat-status">⚔ 自動戰鬥中</span><button id="pause">暫停探索</button></div><div class="bag-tools exploration"><label>探索模式<select id="mode"><option value="advance">自動推進</option><option value="farm">指定樓層刷裝</option></select></label><label>已解鎖樓層<select id="farm-floor"></select></label><label>挑戰失敗後<select id="fallback"><option value="stay">留在原地重試</option><option value="farm">回安全樓層刷裝</option></select></label><p id="explore-info" class="tiny"></p></div><div class="journal" id="journal" aria-live="polite"></div></section><aside class="panel character" id="character" data-mobile-tab="character"><div class="portrait"><div class="avatar"><picture><source srcset="${import.meta.env.BASE_URL}art/v05/swordsman-idle.webp" type="image/webp"><img src="${import.meta.env.BASE_URL}art/v05/swordsman-idle.png" alt="銀髮魔法劍士"></picture></div><div><h2><span id="player-name">流浪騎士</span> <span class="gold" id="level"></span></h2><p>深淵行者 · <span id="kills"></span> 次勝利</p></div></div><div class="tiny" id="xp"></div><div class="bar"><i id="xp-bar" style="background:#b49bce"></i></div><div class="statgrid" id="stats"></div><div class="panel-head" style="padding:0 0 12px"><span>冒險裝備</span><span class="gold" id="gold"></span></div><div class="equipment" id="gear" style="margin-top:12px"></div><p class="toast" id="hint">輕觸裝備查看屬性，背包中可比較與替換。</p></aside></div><section class="panel inventory" id="inventory" data-mobile-tab="inventory"><div class="panel-head"><span>戰利品背包 <span class="tiny" id="bag-count"></span></span><button id="sell" style="font-size:11px;padding:6px 10px">出售普通裝備</button></div><div class="bag-tools"><label>品質<select id="quality"><option value="-1">全部</option>${qualities.map((q, i) => `<option value="${i}">${q}</option>`).join("")}</select></label><label>排序<select id="sort"><option value="acquired">取得順序（新→舊）</option><option value="quality">品質（高→低）</option><option value="level">裝備等級（高→低）</option></select></label><label>新掉落自動出售<select id="auto-sell"><option value="0">關閉</option><option value="1">普通</option><option value="2">普通＋優良</option></select></label></div><p class="tiny bag-note">史詩／傳說永不自動出售；滿包時優先替換低品質裝備，無空位則保留於溢出背包。</p><div class="items" id="items"></div></section><section class="panel save-tools" id="save-backup" data-mobile-tab="settings"><button id="export">匯出存檔</button><button id="import">匯入存檔</button><input id="save-file" type="file" accept=".json,application/json" hidden><p id="save-message" role="status">備份與還原 · 匯入前會驗證並要求確認；覆蓋前自動備份。</p></section><footer>離線探索最多累積 8 小時 · 進度保存在此瀏覽器 · 擊敗第 30 層後開啟更強的新輪迴</footer></main><dialog id="modal"><div id="modal-body"></div><div class="actions" id="modal-actions"></div></dialog>`;
const notifyRareDrop = createRareDropNotice($("rare-drop"));
function log(message: string) {
  const row = document.createElement("div");
  row.textContent = `${new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })}　${message}`;
  $("journal").prepend(row);
  while ($("journal").children.length > 30) $("journal").lastChild?.remove();
}
function save() {
  if (blocked) {
    $("save-status").textContent = "⚠ 原存檔受保護，請先匯出備份";
    return;
  }
  state.savedAt = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    storageOK = true;
  } catch {
    storageOK = false;
  }
  $("save-status").textContent = storageOK
    ? "● 本機已儲存"
    : "⚠ 無法儲存，請檢查瀏覽器空間";
}
const names: Record<keyof Stats, string> = {
  hp: "生命",
  atk: "攻擊",
  def: "防禦",
  crit: "暴擊率",
  critDmg: "暴擊傷害",
};
const format = (key: keyof Stats, n: number) =>
  key === "crit" || key === "critDmg"
    ? `${Math.round(n * 100)}%`
    : `${Math.round(n)}`;
function render() {
  const focused = document.activeElement as HTMLElement | null;
  const focusId = focused?.closest<HTMLElement>("[data-item]")?.dataset.item;
  const focusSlot = focused?.closest<HTMLElement>("[data-slot]")?.dataset.slot;
  $<HTMLSelectElement>("mode").value = state.mode;
  $<HTMLSelectElement>("farm-floor").innerHTML = Array.from(
    { length: state.progress.floor },
    (_, i) => `<option value="${i + 1}">地下 ${i + 1} 層</option>`,
  ).join("");
  $<HTMLSelectElement>("farm-floor").value = String(state.floor);
  $<HTMLSelectElement>("farm-floor").disabled = state.mode !== "farm";
  $<HTMLSelectElement>("fallback").value = state.fallback ? "farm" : "stay";
  $("explore-info").textContent =
    `${state.mode === "farm" ? "定點刷裝" : "自動推進"} · 推進記錄 ${state.progress.floor} 層 ${state.progress.battle}/5 · ${capacity(offlineEncounter(state)).safe ? "離線可狩獵" : "目前戰力不足，離線無收益"}（離線僅刷一般怪物，不推進）`;

  const v = stats(state),
    m = monster(state);
  $("floor").textContent =
    `✦ 地下 ${String(state.floor).padStart(2, "0")} 層${state.clears ? " · 輪迴 " + (state.clears + 1) : ""}`;
  $("progress").textContent =
    `${m.boss ? "BOSS 戰" : "戰鬥"} ${state.battle} / 5`;
  $("level").textContent = `Lv.${state.level}`;
  $("kills").textContent = String(state.kills);
  $("xp").textContent = `經驗值 ${state.xp} / ${xpNeeded(state.level)}`;
  $("xp-bar").style.width = `${(state.xp / xpNeeded(state.level)) * 100}%`;
  $("stats").innerHTML = Object.entries(v)
    .map(
      ([k, n]) =>
        `<div class="stat"><span>${names[k as keyof Stats]}</span><strong>${format(k as keyof Stats, n)}</strong></div>`,
    )
    .join("");
  $("gold").textContent = `◈ ${state.gold.toLocaleString()} 金幣`;
  $("bag-count").textContent = `${state.bag.length} / 120`;
  $("gear").innerHTML = slots
    .map((slot) => {
      const item = state.gear[slot];
      return `<button data-slot="${slot}" class="${item ? "q" + item.quality : ""}">${equipmentIcon(slot)}<small>${slot}</small>${item ? escape(item.name) : "— 空置 —"}</button>`;
    })
    .join("");
  $<HTMLSelectElement>("auto-sell").value = String(state.autoSell);
  const visible = inventory(state.bag, filterQuality, sortOrder);
  $("items").innerHTML = visible.length
    ? visible
        .map(
          (i) =>
            `<button class="item q${i.quality}" data-item="${escape(i.id)}">${equipmentIcon(i.slot)}<span class="item-copy"><strong class="item-name">${i.locked ? '<span class="lock-label">🔒 已鎖定</span> ' : ""}${escape(i.name)}</strong><small>${qualities[i.quality]} · ${i.slot} · 地下 ${i.level} 層</small><span class="item-summary">${Object.entries(i.stats).filter(([, n]) => n > 0).slice(0, 2).map(([k, n]) => `${names[k as keyof Stats]} +${format(k as keyof Stats, n)}`).join(" · ")}</span><span class="power-delta ${power(i) >= power(state.gear[i.slot]) ? "positive" : "negative"}">戰力參考 ${power(i) - power(state.gear[i.slot]) >= 0 ? "+" : ""}${power(i) - power(state.gear[i.slot])}</span></span><span class="item-open">比較 ›</span></button>`,
        )
        .join("")
    : '<div class="empty">沒有符合條件的裝備。繼續探索或調整篩選。</div>';
  if (focusId || focusSlot) {
    const node = Array.from(document.querySelectorAll<HTMLElement>(focusId ? "[data-item]" : "[data-slot]")).find(el => focusId ? el.dataset.item === focusId : el.dataset.slot === focusSlot);
    node?.focus({ preventScroll: true });
  }
  updateBars();
}
function updateBars() {
  const m = monster(state),
    v = stats(state);
  document.querySelector(".battle-info")!.classList.toggle("boss-fight", m.boss);
  $("hero-hp").textContent = `${Math.max(0, Math.ceil(heroHP))} / ${v.hp}`;
  $("enemy-hp").textContent = `${Math.max(0, Math.ceil(foeHP))} / ${m.hp}`;
  $("enemy-name").textContent = m.name;
  $("hero-bar").style.width = `${(Math.max(0, heroHP) / v.hp) * 100}%`;
  $("enemy-bar").style.width = `${(Math.max(0, foeHP) / m.hp) * 100}%`;
  paintCombat(combat);
  $("combat-status").textContent = recovery
    ? "✦ 營火休整中，即將再次挑戰"
    : paused
      ? "Ⅱ 探索已暫停"
      : "⚔ 自動戰鬥中";
}
function showItem(item: Item, equipped = false) {
  selected = item;
  const old = state.gear[item.slot];
  $("modal-body").innerHTML =
    `<p class="label">${equipped ? "目前裝備" : "戰利品比較"} · ${item.slot}</p><h2 class="q${item.quality}">${escape(item.name)}</h2><p>${qualities[item.quality]} · ${item.rolls ? item.rolls.map((r) => `${names[r.key]} +${format(r.key, r.value)}`).join(" / ") : item.affixes.map(escape).join(" / ") + "（舊版裝備，總加成見下方）"}</p>${!equipped ? `<p>目前：${old ? escape(old.name) : "未裝備"}</p>` : ""}<p class="comparison-power">戰力參考：${power(old)} → ${power(item)} <strong class="${power(item) >= power(old) ? "positive" : "negative"}">${power(item) >= power(old) ? "+" : ""}${power(item) - power(old)}</strong></p><p class="tiny">估值僅供參考，請比較完整屬性後自行換裝。</p><div class="comparison">${(
      Object.keys(names) as (keyof Stats)[]
    )
      .map((k) => {
        const diff = item.stats[k] - (old?.stats[k] ?? 0);
        return `<div class="comparison-row"><span>${names[k]}</span><span>${format(k, old?.stats[k] ?? 0)} → ${format(k, item.stats[k])}</span>${!equipped ? `<strong class="${diff >= 0 ? "positive" : "negative"}">${diff >= 0 ? "+" : ""}${format(k, diff)}</strong>` : ""}</div>`;
      })
      .join("")}</div>`;
  $("modal-actions").innerHTML =
    `${equipped ? "" : '<button id="equip" class="primary">裝備</button><button id="sell-item">出售</button>'}<button id="lock-item">${item.locked ? "解除鎖定" : "鎖定裝備"}</button><button id="close-modal">關閉</button>`;
  $("lock-item").onclick = () => {
    item.locked = !item.locked;
    save();
    render();
    showItem(item, equipped);
    $("lock-item").focus();
  };
  if (!equipped) {
    $<HTMLButtonElement>("sell-item").disabled = !!item.locked;
    $("equip").onclick = () => {
      if (!selected) return;
      const item = selected;
      const at = state.bag.findIndex((i) => i.id === item.id);
      if (at < 0) return;
      state.bag.splice(at, 1);
      const prior = state.gear[item.slot];
      if (prior) state.bag.push(prior);
      state.gear[item.slot] = item;
      heroHP = Math.min(
        stats(state).hp,
        heroHP + Math.max(0, item.stats.hp - (prior?.stats.hp ?? 0)),
      );
      log(`裝備了${item.name}`);
      save();
      render();
      closeModal();
    };
    $("sell-item").onclick = () => {
      if (!confirm(`出售「${item.name}」？出售後無法復原。`)) return;
      if (!sellItem(state, item.id)) return;
      save();
      render();
      closeModal();
    };
  }
  $("close-modal").onclick = closeModal;
  if (!$<HTMLDialogElement>("modal").open)
    $<HTMLDialogElement>("modal").showModal();
}
function closeModal() {
  $<HTMLDialogElement>("modal").close();
  selected = undefined;
}
$("items").onclick = (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>("[data-item]")
    ?.dataset.item;
  const item = state.bag.find((i) => i.id === id);
  if (item) showItem(item);
};
$("gear").onclick = (e) => {
  const slot = (e.target as HTMLElement).closest<HTMLElement>("[data-slot]")
    ?.dataset.slot;
  const item = state.gear[slot as keyof typeof state.gear];
  if (item) showItem(item, true);
  else $("hint").textContent = "這個部位尚未裝備。擊敗怪物取得戰利品。";
};
$("pause").onclick = () => {
  paused = !paused;
  $("pause").textContent = paused ? "繼續探索" : "暫停探索";
  updateBars();
  save();
};
$("sell").onclick = () => {
  const count = state.bag.filter((i) => i.quality === 0 && !i.locked).length;
  if (!count || !confirm(`出售 ${count} 件未鎖定的普通裝備？已鎖定裝備會保留，出售後無法復原。`)) return;
  state.bag = state.bag.filter((i) => i.quality !== 0 || i.locked);
  state.gold += count * 10;
  log(`出售 ${count} 件普通裝備，獲得 ${count * 10} 金幣`);
  save();
  render();
};
let stage: CombatStage | undefined;
let combatStarted = false;
let presentationDirty=false;
const canPresent=()=>!document.body.classList.contains("mobile-pages")||document.body.dataset.activeTab==="adventure";
let seenEncounter = 0;
class Dungeon extends CombatStage {
  create() {
    super.create();stage=this;this.presentEnemy(combat.enemy);combatStarted=true;
  }
  update(time:number) {
    if(!canPresent())return;
    if(presentationDirty){presentationDirty=false;this.presentEnemy(combat.enemy);if(combat.phase===2)this.combatEvent({type:"phase",phase:2});}
    this.animateWorld(time);this.project(combat.heroShield,combat.enemyShield,time);
  }
}
function presentEncounter() {
  if(!canPresent()){presentationDirty=true;return;}
  try { stage?.presentEnemy(combat.enemy); } catch { /* Presentation never controls a reward. */ }
}
function resetCombatSession() {
  combat=new Combat(stats(state),state.level,combatRandom(crypto.getRandomValues(new Uint32Array(1))[0]));
  combat.start(monster(state));
}
let previousCombatTick=performance.now();
// A single application clock owns battle logic. Phaser only consumes events.
setInterval(() => {
  const now=performance.now(),elapsed=now-previousCombatTick;previousCombatTick=now;
  if(!combatStarted)return;
  if(seenEncounter!==encounter){
    seenEncounter=encounter;combat.updateHero(stats(state),state.level);combat.heroHP=heroHP;combat.start(monster(state));presentEncounter();
    $("combat-warning").textContent="";
  }
  if(paused||document.hidden)return;
  if(recovery){
    if(now>=recovery){
      recovery=0;heroHP=stats(state).hp;combat.updateHero(stats(state),state.level);combat.heroHP=heroHP;combat.rest(3500);combat.start(monster(state));foeHP=combat.enemyHP;presentEncounter();updateBars();
    }
    return;
  }
  combat.updateHero(stats(state),state.level);combat.heroHP=heroHP;
  const events=combat.advance(Math.min(1000,Math.max(0,elapsed)));
  heroHP=combat.heroHP;foeHP=combat.enemyHP;
  for(const event of events){
    reportCombat(event);
    try { if(canPresent())stage?.combatEvent(event);else presentationDirty=true; } catch { /* Logic and saves continue if an effect fails. */ }
    if(event.type==='cast')log(`自動技能：${{dance:'三連劍舞',thunder:'雷霆魔劍',ward:'星光護盾'}[event.skill]} Lv.${event.rank}`);
    if(event.type==='phase')log('Boss 進入第二階段：魔力解放，注意護盾與施法預警。');
  }
  if(combat.result==='victory'){
    const m=monster(state),oldLevel=state.level,oldFloor=state.floor;
    const item=win(state,lootRng);
    heroHP=Math.min(stats(state).hp,heroHP+Math.round(stats(state).hp*B.healOnWin));
    if(state.level>oldLevel){heroHP=stats(state).hp;log(`升級！現在是 Lv.${state.level}，技能能力依等級成長。`);}
    if(item){notifyRareDrop(item);try{if(canPresent())stage?.rareDrop(item.quality);}catch{}}
    if(item)log(`擊敗${m.name}，發現【${qualities[item.quality]}】${item.name}${state.bag.some(i=>i.id===item.id)?'':'（已自動出售）'}`);
    else log(`擊敗${m.name}，經驗 +${m.xp} / 金幣 +${m.gold}`);
    if(state.floor!==oldFloor)log(state.floor===1?'永夜魔王倒下了！開啟新的深淵輪迴。':`向下深入，抵達地下 ${state.floor} 層。`);
    combat.updateHero(stats(state),state.level);combat.heroHP=heroHP;combat.start(monster(state));foeHP=combat.enemyHP;presentEncounter();save();render();
  }else if(combat.result==='defeat'){
    heroHP=0;onDefeat(state);recovery=now+3500;encounter++;save();render();log('騎士倒下了……營火休整後繼續探索，不會失去裝備。');
  }
  if(events.length)updateBars();else paintCombat(combat);
},50);
mountVisualUI();
render();
log("營火漸暗。你的深淵探索，從此刻開始。");
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "stage",
  width: 960,
  height: 540,
  pixelArt: false,
  antialias: true,
  fps: { target: 60, limit: 60 },
  backgroundColor: "#171822",
  scene: Dungeon,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  audio: { noAudio: true },
});
if (reward) {
  $("modal-body").innerHTML =
    `<p class="label">OFFLINE EXPLORATION</p><h2>歡迎回到深淵</h2><p>離線探索 ${Math.floor(reward.seconds / 60)} 分鐘（上限 8 小時）<br>經驗 +${reward.xp.toLocaleString()}<br>金幣 +${reward.gold.toLocaleString()}<br>裝備 +${reward.items} 件</p><p>離線期間在選定樓層狩獵一般怪物，不挑戰 Boss、不推進樓層。</p>`;
  $("modal-actions").innerHTML =
    '<button id="claim" class="primary">繼續冒險</button>';
  $("claim").onclick = closeModal;
  $<HTMLDialogElement>("modal").showModal();
  save();
}
setInterval(() => {
  if (!document.hidden) save();
}, 5000);
window.addEventListener("pagehide", save);
document.addEventListener("visibilitychange", () => {
  previousCombatTick=performance.now();
  if (document.hidden) save();
  else {
    const r = offline(state);
    if (r) {
      heroHP = stats(state).hp;
      log(`離線收益：經驗 +${r.xp}、金幣 +${r.gold}、裝備 +${r.items}`);
      save();
      render();
    }
  }
});

$("quality").onchange = () => {
  filterQuality = Number($<HTMLSelectElement>("quality").value);
  render();
};
$("sort").onchange = () => {
  sortOrder = $<HTMLSelectElement>("sort").value as SortOrder;
  render();
};
$("auto-sell").onchange = () => {
  state.autoSell = Number($<HTMLSelectElement>("auto-sell").value) as 0 | 1 | 2;
  save();
};
function download(raw: string) {
  const url = URL.createObjectURL(
    new Blob([raw], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `endless-abyss-${new Date().toISOString().replace(/:/g, "-")}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("export").onclick = () => {
  if (blocked && originalRaw) {
    download(originalRaw);
    return;
  }
  save();
  download(JSON.stringify(state, null, 2));
};
$("import").onclick = () => $<HTMLInputElement>("save-file").click();
$("save-file").onchange = async () => {
  const input = $<HTMLInputElement>("save-file"),
    file = input.files?.[0];
  if (!file) return;
  try {
    if (file.size > 2_000_000) throw new Error("檔案超過 2 MB");
    const candidate = parseSave(await file.text());
    if (
      !window.confirm(
        `匯入 Lv.${candidate.level}、地下 ${candidate.floor} 層的存檔？這將覆蓋目前進度。建議先匯出存檔。`,
      )
    )
      return;
    // Commit to storage before touching runtime state; quota errors leave current progress intact.
    const previous = blocked
      ? localStorage.getItem(KEY)
      : JSON.stringify({ ...state, savedAt: Date.now() });
    if (previous) localStorage.setItem(KEY + "-before-import", previous);
    localStorage.setItem(KEY, JSON.stringify(candidate));
    state = candidate;
    blocked = false;
    heroHP = stats(state).hp;
    foeHP = monster(state).hp;
    recovery = 0;
    resetCombatSession();
    encounter++;
    closeModal();
    const r = offline(state);
    if (r) log(`匯入離線收益：經驗 +${r.xp}、金幣 +${r.gold}`);
    save();
    render();
    $("save-message").textContent = "匯入成功。覆蓋前備份已保存在此瀏覽器。";
  } catch {
    $("save-message").textContent =
      "匯入失敗：格式、版本或資料無效，或儲存空間不足。原進度未被覆蓋。";
  } finally {
    input.value = "";
  }
};
if (blocked) {
  $("save-message").textContent =
    "原存檔無法安全讀取，已停止自動存檔以避免覆蓋。請先匯出備份。";
  save();
}

function changeExploration(mode: "advance" | "farm", floor = state.floor) {
  try {
    setMode(state, mode, floor);
    foeHP = monster(state).hp;
    encounter++;
    save();
    render();
    log(
      `切換為${mode === "farm" ? "指定樓層刷裝" : "自動推進"}：地下 ${state.floor} 層`,
    );
  } catch {
    render();
  }
}
$("mode").onchange = () =>
  changeExploration($<HTMLSelectElement>("mode").value as "advance" | "farm");
$("farm-floor").onchange = () =>
  changeExploration("farm", Number($<HTMLSelectElement>("farm-floor").value));
$("fallback").onchange = () => {
  state.fallback = $<HTMLSelectElement>("fallback").value === "farm";
  save();
};

const cloudRoot = document.createElement("section");
cloudRoot.className = "panel cloud-panel";
cloudRoot.id = "cloud-account";
cloudRoot.dataset.mobileTab = "settings";
document
  .querySelector("main")!
  .insertBefore(cloudRoot, document.querySelector("footer"));
mountCloudUI(
  cloudRoot,
  () => {
    if (blocked) throw Error("cloud/local-save-protected");
    return state;
  },
  (candidate) => {
    if (blocked) throw Error("cloud/local-save-protected");
    // Both writes must succeed before changing the running character. Never skip backup.
    const copy = parseSave(JSON.stringify(candidate));
    copy.savedAt = Date.now();
    localStorage.setItem(KEY + "-before-cloud", JSON.stringify(state));
    localStorage.setItem(KEY, JSON.stringify(copy));
    state = copy;
    heroHP = stats(state).hp;
    foeHP = monster(state).hp;
    recovery = 0;
    resetCombatSession();
    encounter++;
    closeModal();
    render();
    save();
    log("已備份本機並載入雲端進度；雲端讀檔不重複發放離線收益。");
  },
  (name) => {
    $("player-name").textContent = name;
    $("hero-name").textContent = name;
  },
);

mountCloudSummary();
mountGameNavigation(() => { if (game.isBooted) game.scale.refresh(); });
