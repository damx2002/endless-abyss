export const slots = ["武器", "頭盔", "盔甲", "手套", "鞋子", "戒指"] as const;
export type Slot = (typeof slots)[number];
export const qualities = ["普通", "優良", "稀有", "史詩", "傳說"];
export interface Stats {
  hp: number;
  atk: number;
  def: number;
  crit: number;
  critDmg: number;
}
export interface Item {
  id: string;
  slot: Slot;
  quality: number;
  name: string;
  stats: Stats;
  affixes: string[];
  level: number;
}
export interface State {
  version: 1;
  level: number;
  xp: number;
  gold: number;
  floor: number;
  battle: number;
  clears: number;
  kills: number;
  bag: Item[];
  gear: Partial<Record<Slot, Item>>;
  savedAt: number;
}
export const emptyStats = (): Stats => ({
  hp: 0,
  atk: 0,
  def: 0,
  crit: 0,
  critDmg: 0,
});
export const fresh = (): State => ({
  version: 1,
  level: 1,
  xp: 0,
  gold: 0,
  floor: 1,
  battle: 1,
  clears: 0,
  kills: 0,
  bag: [],
  gear: {},
  savedAt: Date.now(),
});
export const xpNeeded = (level: number) => 40 + level * 25;
export function stats(s: State): Stats {
  const v: Stats = {
    hp: 140 + (s.level - 1) * 24,
    atk: 15 + (s.level - 1) * 4,
    def: 4 + (s.level - 1) * 2,
    crit: 0.08,
    critDmg: 1.5,
  };
  for (const item of Object.values(s.gear))
    for (const k of Object.keys(v) as (keyof Stats)[]) v[k] += item.stats[k];
  v.crit = Math.min(0.75, v.crit);
  return v;
}
export function addXp(s: State, amount: number) {
  s.xp += amount;
  while (s.xp >= xpNeeded(s.level)) {
    s.xp -= xpNeeded(s.level);
    s.level++;
  }
}
export function loot(floor: number, rng = Math.random): Item {
  const roll = rng();
  const quality =
    roll < 0.42 ? 0 : roll < 0.72 ? 1 : roll < 0.9 ? 2 : roll < 0.985 ? 3 : 4;
  const slot = slots[Math.floor(rng() * slots.length)];
  const v = emptyStats();
  const power = (3 + floor * 1.4) * (1 + quality * 0.65);
  if (slot === "武器") v.atk = Math.round(power);
  else if (slot === "戒指") v.crit = 0.02 + quality * 0.01;
  else {
    v.hp = Math.round(power * 3);
    v.def = Math.round(power * 0.4);
  }
  const affixes: string[] = [];
  for (let i = 0; i < 1 + Math.floor(quality / 2); i++) {
    const k = (["hp", "atk", "def", "crit", "critDmg"] as const)[
      Math.floor(rng() * 5)
    ];
    const n =
      k === "crit"
        ? 0.015 + floor * 0.0005
        : k === "critDmg"
          ? 0.08
          : Math.ceil(power * (k === "hp" ? 2 : 0.35));
    v[k] += n;
    affixes.push(
      { hp: "活力", atk: "猛攻", def: "堅韌", crit: "精準", critDmg: "毀滅" }[
        k
      ],
    );
  }
  return {
    id: globalThis.crypto.randomUUID(),
    slot,
    quality,
    name: `${affixes[0]}${{ 武器: "長劍", 頭盔: "戰盔", 盔甲: "胸甲", 手套: "護手", 鞋子: "戰靴", 戒指: "指環" }[slot]}`,
    stats: v,
    affixes,
    level: floor,
  };
}
export function monster(s: State) {
  const boss = s.floor % 10 === 0 && s.battle === 5;
  const scale = 1 + (s.floor - 1) * 0.19 + s.clears * 0.15;
  return {
    boss,
    name: boss
      ? ["骸骨君王", "深淵監視者", "永夜魔王"][s.floor / 10 - 1]
      : ["洞窟史萊姆", "迷途骷髏", "深淵蝙蝠", "腐化守衛"][
          (s.floor + s.battle) % 4
        ],
    hp: Math.round((boss ? 240 : 65) * scale),
    atk: Math.round((boss ? 18 : 8) * scale),
    def: Math.round(s.floor * 0.7),
    xp: Math.round((boss ? 90 : 20) * scale),
    gold: Math.round((boss ? 100 : 12) * scale),
  };
}
export function win(s: State, rng = Math.random) {
  const m = monster(s);
  addXp(s, m.xp);
  s.gold += m.gold;
  s.kills++;
  let item: Item | undefined;
  if (m.boss || rng() < 0.4) {
    item = loot(s.floor, rng);
    if (s.bag.length < 120) s.bag.push(item);
    else s.gold += 10 * (item.quality + 1);
  }
  s.battle++;
  if (s.battle > 5) {
    s.battle = 1;
    s.floor++;
    if (s.floor > 30) {
      s.floor = 1;
      s.clears++;
    }
  }
  return item;
}
export function offline(s: State, now = Date.now()) {
  const seconds = Math.max(0, Math.min(8 * 3600, (now - s.savedAt) / 1000));
  const fights = Math.floor(seconds / 18);
  if (seconds < 60) return null;
  const m = monster(s);
  const xp = fights * m.xp;
  const gold = fights * m.gold;
  addXp(s, xp);
  s.gold += gold;
  const items = Math.min(20, Math.floor(fights / 5), 120 - s.bag.length);
  for (let i = 0; i < items; i++) s.bag.push(loot(s.floor));
  s.savedAt = now;
  return { seconds, fights, xp, gold, items };
}
export function load(raw: string | null): State {
  if (!raw) return fresh();
  try {
    const s = JSON.parse(raw);
    if (
      s.version !== 1 ||
      !Number.isInteger(s.level) ||
      s.level < 1 ||
      s.level > 100000 ||
      !Number.isInteger(s.floor) ||
      s.floor < 1 ||
      s.floor > 30 ||
      !Number.isInteger(s.battle) ||
      s.battle < 1 ||
      s.battle > 5 ||
      !Array.isArray(s.bag) ||
      s.bag.length > 120 ||
      !s.gear ||
      !["xp", "gold", "clears", "kills", "savedAt"].every(
        (k) => Number.isFinite(s[k]) && s[k] >= 0,
      )
    )
      return fresh();
    const valid = (i: Item) =>
      i &&
      slots.includes(i.slot) &&
      Number.isInteger(i.quality) &&
      i.quality >= 0 &&
      i.quality < 5 &&
      typeof i.id === "string" &&
      typeof i.name === "string" &&
      Array.isArray(i.affixes) &&
      Object.keys(emptyStats()).every(
        (k) =>
          Number.isFinite(i.stats?.[k as keyof Stats]) &&
          i.stats[k as keyof Stats] >= 0,
      );
    if (
      !s.bag.every(valid) ||
      !Object.values(s.gear).every((i) => valid(i as Item))
    )
      return fresh();
    return s;
  } catch {
    return fresh();
  }
}
