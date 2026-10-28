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
  `<header><div class="brand"><span class="sigil">✦</span>無盡深淵<small>THE ENDLESS ABYSS</small></div><span class="label">放置冒險 · 第一章</span></header><main><div class="topline"><div><h1>深入黑暗，尋找微光。</h1><p>三十層地下迷宮。無數次戰鬥。屬於你的傳說。</p></div><span class="status" id="save-status"><span class="dot"></span>自動存檔已啟用</span></div><div class="layout"><section class="panel"><div class="panel-head"><span id="floor"></span><span class="label" id="progress"></span></div><div class="bag-tools exploration"><label>探索模式<select id="mode"><option value="advance">自動推進</option><option value="farm">指定樓層刷裝</option></select></label><label>已解鎖樓層<select id="farm-floor"></select></label><label>挑戰失敗後<select id="fallback"><option value="stay">留在原地重試</option><option value="farm">回安全樓層刷裝</option></select></label><p id="explore-info" class="tiny"></p></div><div id="rare-drop" role="status" hidden></div><div id="stage" role="img" aria-label="像素地下城自動戰鬥場景"></div><div class="battle-info"><div><strong id="hero-name">流浪騎士</strong> <span class="tiny" id="hero-hp"></span><div class="bar"><i id="hero-bar"></i></div></div><div class="enemy"><strong id="enemy-name"></strong> <span class="tiny" id="enemy-hp"></span><div class="bar"><i id="enemy-bar"></i></div></div></div><div class="controls"><span class="tiny" id="combat-status">⚔ 自動戰鬥中</span><button id="pause">暫停探索</button></div><div class="journal" id="journal" aria-live="polite"></div></section><aside class="panel character"><div class="portrait"><div class="avatar">♜</div><div><h2><span id="player-name">流浪騎士</span> <span class="gold" id="level"></span></h2><p>深淵行者 · <span id="kills"></span> 次勝利</p></div></div><div class="tiny" id="xp"></div><div class="bar"><i id="xp-bar" style="background:#b49bce"></i></div><div class="statgrid" id="stats"></div><div class="panel-head" style="padding:0 0 12px"><span>冒險裝備</span><span class="gold" id="gold"></span></div><div class="equipment" id="gear" style="margin-top:12px"></div><p class="toast" id="hint">輕觸裝備查看屬性，背包中可比較與替換。</p></aside></div><section class="panel inventory"><div class="panel-head"><span>戰利品背包 <span class="tiny" id="bag-count"></span></span><button id="sell" style="font-size:11px;padding:6px 10px">出售普通裝備</button></div><div class="bag-tools"><label>品質<select id="quality"><option value="-1">全部</option>${qualities.map((q, i) => `<option value="${i}">${q}</option>`).join("")}</select></label><label>排序<select id="sort"><option value="acquired">取得順序（新→舊）</option><option value="quality">品質（高→低）</option><option value="level">裝備等級（高→低）</option></select></label><label>新掉落自動出售<select id="auto-sell"><option value="0">關閉</option><option value="1">普通</option><option value="2">普通＋優良</option></select></label></div><p class="tiny bag-note">史詩／傳說永不自動出售；滿包時優先替換低品質裝備，無空位則保留於溢出背包。</p><div class="items" id="items"></div></section><section class="panel save-tools"><button id="export">匯出存檔</button><button id="import">匯入存檔</button><input id="save-file" type="file" accept=".json,application/json" hidden><p id="save-message" role="status">V0.3 · 匯入前會驗證並要求確認；覆蓋前自動備份。</p></section><footer>離線探索最多累積 8 小時 · 進度保存在此瀏覽器 · 擊敗第 30 層後開啟更強的新輪迴</footer></main><dialog id="modal"><div id="modal-body"></div><div class="actions" id="modal-actions"></div></dialog>`;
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
    ? "● 進度已自動儲存"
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
      return `<button data-slot="${slot}" class="${item ? "q" + item.quality : ""}"><small>${slot}</small>${item ? escape(item.name) : "— 空置 —"}</button>`;
    })
    .join("");
  $<HTMLSelectElement>("auto-sell").value = String(state.autoSell);
  const visible = inventory(state.bag, filterQuality, sortOrder);
  $("items").innerHTML = visible.length
    ? visible
        .map(
          (i) =>
            `<button class="item q${i.quality}" data-item="${escape(i.id)}">${i.locked ? "🔒 " : ""}${escape(i.name)}<small>${qualities[i.quality]} · ${i.slot} · 地下 ${i.level} 層</small><small>${Object.entries(
              i.stats,
            )
              .filter(([, n]) => n > 0)
              .map(
                ([k, n]) =>
                  `${names[k as keyof Stats]} +${format(k as keyof Stats, n)}`,
              )
              .join(" / ")}</small></button>`,
        )
        .join("")
    : '<div class="empty">沒有符合條件的裝備。繼續探索或調整篩選。</div>';
  updateBars();
}
function updateBars() {
  const m = monster(state),
    v = stats(state);
  $("hero-hp").textContent = `${Math.max(0, Math.ceil(heroHP))} / ${v.hp}`;
  $("enemy-hp").textContent = `${Math.max(0, Math.ceil(foeHP))} / ${m.hp}`;
  $("enemy-name").textContent = m.name;
  $("hero-bar").style.width = `${(Math.max(0, heroHP) / v.hp) * 100}%`;
  $("enemy-bar").style.width = `${(Math.max(0, foeHP) / m.hp) * 100}%`;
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
    `<p class="label">${equipped ? "目前裝備" : "戰利品比較"} · ${item.slot}</p><h2 class="q${item.quality}">${escape(item.name)}</h2><p>${qualities[item.quality]} · ${item.rolls ? item.rolls.map((r) => `${names[r.key]} +${format(r.key, r.value)}`).join(" / ") : item.affixes.map(escape).join(" / ") + "（舊版裝備，總加成見下方）"}</p>${!equipped ? `<p>目前：${old ? escape(old.name) : "未裝備"}</p>` : ""}<p>戰力參考：${power(old)} → ${power(item)}（僅供參考，請自行選擇）</p><div class="comparison">${(
      Object.keys(names) as (keyof Stats)[]
    )
      .map((k) => {
        const diff = item.stats[k] - (old?.stats[k] ?? 0);
        return `<div>${names[k]}：${format(k, old?.stats[k] ?? 0)} → ${format(k, item.stats[k])}${!equipped ? ` <span class="${diff >= 0 ? "positive" : "negative"}">（${diff >= 0 ? "+" : ""}${format(k, diff)}）</span>` : ""}</div>`;
      })
      .join("")}</div>`;
  $("modal-actions").innerHTML =
    `${equipped ? "" : '<button id="equip" class="primary">裝備</button><button id="sell-item">出售</button>'}<button id="lock-item">${item.locked ? "解除鎖定" : "鎖定裝備"}</button><button id="close-modal">關閉</button>`;
  $("lock-item").onclick = () => {
    item.locked = !item.locked;
    save();
    render();
    showItem(item, equipped);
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
  state.bag = state.bag.filter((i) => i.quality !== 0 || i.locked);
  state.gold += count * 10;
  log(`出售 ${count} 件普通裝備，獲得 ${count * 10} 金幣`);
  save();
  render();
};
class Dungeon extends Phaser.Scene {
  hero!: Phaser.GameObjects.Container;
  foe!: Phaser.GameObjects.Container;
  foeType = "";
  seenEncounter = 0;
  lastHero = 0;
  lastFoe = 0;
  torches: Phaser.GameObjects.Arc[] = [];
  constructor() {
    super("dungeon");
  }
  create() {
    const g = this.add.graphics();
    g.fillStyle(0x171822);
    g.fillRect(0, 0, 640, 320);
    for (let y = 0; y < 240; y += 32)
      for (let x = -32; x < 640; x += 64) {
        const xx = x + (y % 64 === 0 ? 0 : 32);
        g.fillStyle(((x + y) / 32) % 3 === 0 ? 0x252631 : 0x20212c);
        g.fillRect(xx + 2, y + 2, 60, 28);
        g.fillStyle(0x2b2c36);
        g.fillRect(xx + 4, y + 3, 56, 2);
      }
    for (let x = 0; x < 640; x += 64) {
      g.fillStyle(0x31303c);
      g.fillRect(x, 240, 62, 4);
      g.fillStyle(0x22232d);
      g.fillRect(x, 246, 62, 72);
    }
    for (const x of [42, 565]) {
      g.fillStyle(0x34333e);
      g.fillRect(x, 0, 30, 245);
      g.fillStyle(0x46414a);
      for (let y = 0; y < 240; y += 40) g.fillRect(x - 4, y, 38, 6);
    }
    g.fillStyle(0x101119);
    g.fillRect(260, 100, 115, 140);
    g.fillStyle(0x383541);
    g.fillRect(251, 93, 9, 147);
    g.fillRect(375, 93, 9, 147);
    g.fillRect(260, 84, 115, 16);
    for (const x of [130, 500]) {
      g.fillStyle(0x65422c);
      g.fillRect(x, 122, 7, 30);
      this.add.circle(x + 4, 121, 28, 0xffa348, 0.06);
      this.torches.push(this.add.circle(x + 4, 121, 7, 0xffad55));
      this.add.rectangle(x + 4, 118, 5, 10, 0xffdf8c);
    }
    this.add.ellipse(180, 256, 100, 13, 0x000000, 0.35);
    this.add.ellipse(458, 256, 110, 14, 0x000000, 0.35);
    this.hero = this.makeHero();
    this.foe = this.add.container(455, 250);
    this.setFoe();
    this.add.text(16, 16, "ABYSS / AUTO EXPLORATION", {
      fontFamily: "monospace",
      fontSize: "10px",
      color: "#777180",
    });
    this.lastHero = this.time.now;
    this.lastFoe = this.time.now;
  }
  makeHero() {
    const c = this.add.container(180, 250),
      g = this.add.graphics();
    const p = (color: number, x: number, y: number, w: number, h: number) => {
      g.fillStyle(color);
      g.fillRect(x, y, w, h);
    };
    p(0x733e56, -22, -53, 32, 48);
    p(0x3e4056, -14, -10, 10, 12);
    p(0x3e4056, 5, -10, 10, 12);
    p(0x9aa5b7, -18, -52, 36, 37);
    p(0xc0c7ca, -13, -49, 26, 8);
    p(0x686b87, -3, -49, 6, 34);
    p(0xd1b798, -11, -70, 24, 18);
    p(0x9ba9bd, -15, -83, 32, 17);
    p(0x717b94, -15, -70, 8, 13);
    p(0x202535, 5, -69, 4, 4);
    p(0xc8d5dd, 29, -58, 6, 43);
    p(0xe2e8de, 29, -67, 6, 12);
    p(0xcba96b, 20, -22, 23, 5);
    p(0x795940, 29, -16, 6, 13);
    p(0x6b7d95, -28, -42, 13, 28);
    c.add(g);
    return c;
  }
  setFoe() {
    this.foe.removeAll(true);
    const m = monster(state);
    this.foeType = m.name;
    const g = this.add.graphics();
    const p = (color: number, x: number, y: number, w: number, h: number) => {
      g.fillStyle(color);
      g.fillRect(x, y, w, h);
    };
    if (m.name.includes("史萊姆")) {
      p(0x48796d, -30, -30, 60, 29);
      p(0x619b85, -23, -43, 46, 30);
      p(0x81b59b, -13, -48, 26, 12);
      p(0xd4dfa1, -18, -29, 8, 6);
      p(0xd4dfa1, 10, -29, 8, 6);
    } else if (m.name.includes("蝙蝠")) {
      p(0x77618f, -15, -48, 30, 32);
      p(0x514368, -49, -57, 34, 19);
      p(0x514368, 15, -57, 34, 19);
      p(0x77618f, -42, -41, 27, 13);
      p(0x77618f, 15, -41, 27, 13);
      p(0xe5a7a1, -10, -41, 6, 5);
      p(0xe5a7a1, 5, -41, 6, 5);
    } else {
      const color = m.boss ? 0x9c6689 : 0xbbb6a8;
      p(color, -19, -79, 38, 29);
      p(0x282431, -13, -68, 9, 8);
      p(0x282431, 5, -68, 9, 8);
      p(color, -20, -44, 40, 28);
      p(color, -17, -12, 11, 13);
      p(color, 6, -12, 11, 13);
      p(color, -31, -45, 9, 30);
      p(color, 24, -45, 9, 30);
      p(0x3d3745, -13, -36, 26, 4);
      p(0x3d3745, -13, -27, 26, 4);
      if (m.boss) {
        p(0xd6b36c, -24, -87, 48, 9);
        p(0xd6b36c, -24, -99, 8, 14);
        p(0xd6b36c, -4, -103, 8, 18);
        p(0xd6b36c, 16, -99, 8, 14);
        p(0x814b68, -34, -50, 10, 45);
      }
    }
    this.foe.add(g);
    this.foe.setScale(m.boss ? 1.25 : 1);
  }
  hit(target: Phaser.GameObjects.Container, amount: number, crit = false) {
    const x = target.x,
      y = target.y;
    const t = this.add
      .text(x, y - 95, `${crit ? "暴擊 " : ""}${amount}`, {
        fontFamily: "monospace",
        fontSize: crit ? "22px" : "17px",
        color: target === this.hero ? "#ef9a9a" : crit ? "#ffe3a2" : "#eee5d3",
        stroke: "#16151f",
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: t,
      y: y - 138,
      alpha: 0,
      duration: 800,
      onComplete: () => t.destroy(),
    });
    this.tweens.add({ targets: target, alpha: 0.35, duration: 80, yoyo: true });
  }
  update(time: number) {
    this.torches.forEach((t, i) =>
      t.setAlpha(0.7 + Math.sin(time / 130 + i) * 0.25),
    );
    if (this.seenEncounter !== encounter) {
      this.seenEncounter = encounter;
      this.lastHero = time;
      this.lastFoe = time;
      this.setFoe();
    }
    if (paused || document.hidden) return;
    if (recovery) {
      if (time >= recovery) {
        recovery = 0;
        heroHP = stats(state).hp;
        foeHP = monster(state).hp;
        this.lastHero = time;
        this.lastFoe = time;
        updateBars();
      }
      return;
    }
    if (this.foeType !== monster(state).name) this.setFoe();
    if (time - this.lastHero >= B.heroInterval * 1000) {
      this.lastHero = time;
      const v = stats(state),
        m = monster(state),
        crit = Math.random() < v.crit;
      const damage = Math.max(
        1,
        Math.round((v.atk - m.def) * (crit ? v.critDmg : 1)),
      );
      this.tweens.add({
        targets: this.hero,
        x: 205,
        duration: 110,
        yoyo: true,
      });
      foeHP -= damage;
      this.hit(this.foe, damage, crit);
      if (foeHP <= 0) {
        const oldLevel = state.level,
          oldFloor = state.floor;
        const item = win(state);
        heroHP = Math.min(
          stats(state).hp,
          heroHP + Math.round(stats(state).hp * B.healOnWin),
        );
        if (state.level > oldLevel) {
          heroHP = stats(state).hp;
          log(`升級！現在是 Lv.${state.level}`);
        }
        if (item) notifyRareDrop(item);
        if (item)
          log(
            `擊敗${m.name}，發現【${qualities[item.quality]}】${item.name}${state.bag.some((i) => i.id === item.id) ? "" : "（已自動出售）"}`,
          );
        else log(`擊敗${m.name}，經驗 +${m.xp} / 金幣 +${m.gold}`);
        if (state.floor !== oldFloor)
          log(
            state.floor === 1
              ? "永夜魔王倒下了！開啟新的深淵輪迴。"
              : `向下深入，抵達地下 ${state.floor} 層。`,
          );
        foeHP = monster(state).hp;
        this.setFoe();
        this.lastFoe = time;
        save();
        render();
      }
      updateBars();
    }
    if (time - this.lastFoe >= B.enemyInterval * 1000) {
      this.lastFoe = time;
      const damage = Math.max(1, monster(state).atk - stats(state).def);
      heroHP -= damage;
      this.tweens.add({ targets: this.foe, x: 435, duration: 120, yoyo: true });
      this.hit(this.hero, damage);
      if (heroHP <= 0) {
        heroHP = 0;
        onDefeat(state);
        save();
        render();
        recovery = time + 3500;
        log("騎士倒下了……營火休整 3 秒後依設定繼續探索，不會失去裝備。");
      }
      updateBars();
    }
  }
}
render();
log("營火漸暗。你的深淵探索，從此刻開始。");
new Phaser.Game({
  type: Phaser.AUTO,
  parent: "stage",
  width: 640,
  height: 320,
  pixelArt: true,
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
