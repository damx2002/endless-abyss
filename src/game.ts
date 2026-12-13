import {validateRail,type Journey} from './rail';
import {autoDismantle,enrichDrop} from './rpg-economy';
import {worldProfile,worldVictory,abandonTrial,encounterFloor,worldRewardGold} from './rpg-world';
import {createRpg,validateRpg,type RpgState} from "./rpg-state";
import {applyCharacterEffects} from "./rpg-effects";
import {SETS,EQUIPMENT_EFFECTS,type SetId,type EquipmentEffectId} from "./rpg-content";
import {effectiveItemStats, forgeLevel} from "./forge";
import {enemyProfile} from "./combat-balance";
import {simulateCombat} from "./combat";
import { lootGrowth, LOOT } from './loot-balance';
import { allStored, acceptLoot, movePending, storageBlocked, sellMany } from './inventory';
import { BALANCE as B } from "./balance";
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
  locked?: boolean;
  rolls?: { key: keyof Stats; value: number }[];
  cycle?: number;
  setId?:SetId;
  effectId?:EquipmentEffectId;
}
export interface State {
  version: 3|4;
  rpg?:RpgState;
  rail?: Journey;
  autoSell: 0 | 1 | 2;
  mode: "advance" | "farm";
  progress: { floor: number; battle: number };
  fallback: boolean;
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
  // Optional additive schema-3 fields. Absence retains the exact legacy policy.
  lootPolicy?: 'off' | 'conservative' | 'smart';
  stash?: Item[];
  pendingLoot?: Item;
  deferredLoot?: { floor: number; cycle: number; count: number };
  cleanup?: { mode:'safe'|'low'; highQuality:boolean };
  forge?: Partial<Record<Slot, number>>;
}
export const emptyStats = (): Stats => ({
  hp: 0,
  atk: 0,
  def: 0,
  crit: 0,
  critDmg: 0,
});
export const fresh = (): State => {const state:State={
  version: 4,
  autoSell: 0,
  mode: "advance",
  progress: { floor: 1, battle: 1 },
  fallback: false,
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
};state.rpg=createRpg(state);return state;};
export const xpNeeded = (level: number) => 40 + level * 25;
export function stats(s: State): Stats {
  const v: Stats = {
    hp: 140 + (s.level - 1) * 24,
    atk: 15 + (s.level - 1) * 4,
    def: 4 + (s.level - 1) * 2,
    crit: 0.08,
    critDmg: 1.5,
  };
  for (const item of Object.values(s.gear)) {
    const contribution=effectiveItemStats(item,forgeLevel(s,item.slot));
    for (const k of Object.keys(v) as (keyof Stats)[]) v[k] += contribution[k];
  }
  v.crit = Math.min(0.75, v.crit);
  return applyCharacterEffects(s,v);
}
export function addXp(s: State, amount: number) {
  s.xp += amount;
  while (s.xp >= xpNeeded(s.level)) {
    s.xp -= xpNeeded(s.level);
    s.level++;
  }
}
export function loot(floor: number, rng = Math.random, cycle = 1): Item {
  const growth = lootGrowth(cycle);
  let roll = rng(),
    quality = 0;
  while (quality < 4 && roll >= B.qualityWeights[quality]) {
    roll -= B.qualityWeights[quality];
    quality++;
  }
  const slot = slots[Math.floor(rng() * slots.length)];
  const v = emptyStats(),
    power = (3 + floor * 1.4) * B.qualityPower[quality] * growth.flat;
  if (slot === "武器") v.atk = Math.round(power);
  else if (slot === "戒指") v.crit = Math.round((0.02 + quality * 0.01) * growth.percent * 10000) / 10000;
  else {
    v.hp = Math.round(power * 3);
    v.def = Math.round(power * 0.4);
  }
  const available = (["hp", "atk", "def", "crit", "critDmg"] as const).slice();
  const affixes: string[] = [],
    rolls: { key: keyof Stats; value: number }[] = [];
  for (let i = 0; i < B.affixCounts[quality]; i++) {
    const [key] = available.splice(Math.floor(rng() * available.length), 1);
    const factor = B.rollMin + (B.rollMax - B.rollMin) * rng();
    const base =
      key === "crit"
        ? 0.012 * (1 + quality * 0.2) * growth.percent
        : key === "critDmg"
          ? 0.06 * (1 + quality * 0.2) * growth.percent
          : power * (key === "hp" ? 2 : 0.35);
    const value =
      key === "crit" || key === "critDmg"
        ? Math.round(base * factor * 10000) / 10000
        : Math.max(1, Math.round(base * factor));
    v[key] += value;
    rolls.push({ key, value });
    affixes.push(
      { hp: "活力", atk: "猛攻", def: "堅韌", crit: "精準", critDmg: "毀滅" }[
        key
      ],
    );
  }
  return {
    id: globalThis.crypto.randomUUID(),
    slot,
    quality,
    name: `${affixes[0]}${{ 武器: "長劍", 頭盔: "戰盔", 盔甲: "胸甲", 手套: "護手", 鞋子: "戰靴", 戒指: "指環" }[slot]}`,
    stats: v,
    rolls,
    locked: false,
    affixes,
    level: floor,
    cycle,
  };
}
export function monster(s: State) {
  const enemy=s.rpg?worldProfile(s):enemyProfile(s);
  const scale=1+(encounterFloor(s)-1)*B.floorScale+s.clears*B.cycleScale;
  const reward=enemy.kind==="shield"||enemy.kind==="mage"?2:1;
  return {...enemy,xp:Math.round((enemy.boss?B.bossXp:B.baseXp)*scale)*reward,gold:worldRewardGold(s,Math.round((enemy.boss?B.bossGold:B.baseGold)*scale)*reward)};
}
export function win(s: State, rng = Math.random) {
  if (storageBlocked(s) || s.deferredLoot) throw Error('戰利品待整理，探索已暫停');
  const m = monster(s);
  addXp(s, m.xp);
  s.gold += m.gold;
  s.kills++;
  let item: Item | undefined;
  if (m.boss || rng() < B.dropRate) {
    item = loot(encounterFloor(s), rng, Math.min(Number.MAX_SAFE_INTEGER, s.clears + 1));
    if(s.rpg)enrichDrop(item,rng,m.kind);
    receiveItem(s, item);
  }
  if(s.rpg&&worldVictory(s,m,rng))return item;
  if (s.mode === "farm") {
    s.battle = (s.battle % 5) + 1;
    return item;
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
  s.progress = { floor: s.floor, battle: s.battle };
  return item;
}
// Offline exploration safely farms ordinary monsters on the selected floor in
// either mode. Never repeat the saved encounter (which may be a Boss), nor win
// battles or mutate frontier/cycle state. A pending Boss remains pending.
export function offlineEncounter(s: State): State {
  return { ...s, battle: 1, ...(s.rpg?{rpg:{...s.rpg,trial:undefined,buff:undefined}}:{}) };
}
export function offline(s: State, now = Date.now(), rng = Math.random) {
  if(!Number.isSafeInteger(now)||now<0)throw Error("離線時間無效");
  const highWater=Math.max(s.savedAt,s.rpg?.lastOfflineAt??0);
  const seconds = Math.max(0, Math.min(B.offlineMax, (now - highWater) / 1000));
  if (seconds < 60) return null;
  const target = offlineEncounter(s);
  const capability = capacity(target),
    m = monster(target);
  const fights = capability.safe && !storageBlocked(s) && !s.deferredLoot
    ? Math.floor(
        (seconds / Math.max(B.offlineMinSeconds, capability.seconds)) *
          B.offlineEfficiency,
      )
    : 0;
  const xp = fights * m.xp,
    initialGold = s.gold;
  addXp(s, xp);
  s.gold += fights * m.gold;
  let items = 0;
  const drops = Math.min(B.offlineLootCap, Math.floor(fights * B.dropRate));
  for (let i = 0; i < drops; i++) {
    const item=loot(s.floor,rng,Math.min(Number.MAX_SAFE_INTEGER,s.clears+1));
    if(s.rpg)enrichDrop(item,rng,'normal');
    if (receiveItem(s,item)) items++;
    if (storageBlocked(s)) {
      if (drops - i - 1 > 0) s.deferredLoot = { floor:s.floor, cycle:Math.min(Number.MAX_SAFE_INTEGER, s.clears + 1), count:drops-i-1 };
      break;
    }
  }
  if(s.rpg){s.rpg.lastOfflineAt=Math.max(highWater,now);s.rpg.materials.dust=Math.min(1_000_000,s.rpg.materials.dust+fights);}
  s.savedAt = Math.max(highWater,now);
  return { seconds, fights, xp, gold: s.gold - initialGold, items, pending:!!s.pendingLoot, deferred:s.deferredLoot?.count ?? 0, blocked:storageBlocked(s) };
}
// Resolve existing pending loot before rolling deferred offline items; no rerolls,
// new combat wins, XP or Boss rewards. The original source cycle/floor is retained.
export function claimLoot(s: State, rng = Math.random) {
  movePending(s);
  while (!storageBlocked(s) && s.deferredLoot) {
    const queue = s.deferredLoot;
    const item = loot(queue.floor, rng, queue.cycle);
    if(s.rpg)enrichDrop(item,rng,'normal');
    receiveItem(s, item);
    if (--queue.count === 0) delete s.deferredLoot;
  }
}
export function capacity(s: State) {
  // Conservative sustained farming: no crits or assumptions about ready cooldowns.
  const hero=stats(s),fight=simulateCombat(hero,s.level,monster(s),{rng:()=>1,skills:false,maxMs:120000});
  return {safe:fight.result==="victory"&&fight.incoming<=Math.round(hero.hp*B.healOnWin),seconds:fight.seconds+1.5};
}
export function setMode(s: State, mode: State["mode"], floor = s.floor) {
  if(s.rpg?.trial)throw Error("請先退出試煉，再切換探索模式");
  if (
    mode === "farm" &&
    (!Number.isInteger(floor) || floor < 1 || floor > s.progress.floor)
  )
    throw Error("樓層尚未解鎖");
  if (s.mode === "advance") s.progress = { floor: s.floor, battle: s.battle };
  s.mode = mode;
  if (mode === "advance") {
    s.floor = s.progress.floor;
    s.battle = s.progress.battle;
  } else {
    s.floor = floor;
    s.battle = 1;
  }
}
export function onDefeat(s: State) {
  if(abandonTrial(s))return;
  if (!s.fallback) return;
  const frontier = s.progress.floor;
  let floor = 1;
  for (let f = 1; f <= frontier; f++)
    if (capacity({ ...s, floor: f, battle: 1 }).safe)
      floor = f;
  setMode(s, "farm", floor);
}
export function sellItem(s: State, id: string) {
  try { sellMany(s, [id]); return true; } catch { return false; }
}
export function parseSave(raw: string): State {
  if (raw.length > 2_000_000 || new TextEncoder().encode(raw).byteLength > LOOT.importMaxBytes) throw new Error("存檔過大");
  const s = JSON.parse(raw);
  if (
    ![1, 2, 3, 4].includes(s.version) ||
    !Number.isInteger(s.level) ||
    s.level < 1 ||
    s.level > 100000 ||
    s.xp >= xpNeeded(s.level) ||
    !Number.isInteger(s.floor) ||
    s.floor < 1 ||
    s.floor > 30 ||
    !Number.isInteger(s.battle) ||
    s.battle < 1 ||
    s.battle > 5 ||
    !Array.isArray(s.bag) ||
    s.bag.length > 10000 ||
    !s.gear ||
    typeof s.gear !== "object" ||
    Array.isArray(s.gear) ||
    !["xp", "gold", "clears", "kills", "savedAt"].every(
      (k) => Number.isSafeInteger(s[k]) && s[k] >= 0,
    )
  )
    throw new Error("存檔格式無效或版本尚未支援");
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
        i.stats[k as keyof Stats] >= 0 &&
        i.stats[k as keyof Stats] <= 1e9,
    );
  if (
    !s.bag.every(valid) ||
    !Object.values(s.gear).every((i) => valid(i as Item))
  )
    throw new Error("存檔格式無效或版本尚未支援");
  if (s.version === 1) {
    s.version = 2;
    s.autoSell = 0;
  }
  if (![0, 1, 2].includes(s.autoSell)) throw new Error("自動出售設定無效");
  if (s.lootPolicy !== undefined && !['off','conservative','smart'].includes(s.lootPolicy)) throw Error('自動清理設定無效');
  if (s.cleanup !== undefined && (!s.cleanup || Array.isArray(s.cleanup) || !['safe','low'].includes(s.cleanup.mode) || typeof s.cleanup.highQuality !== 'boolean' || Object.keys(s.cleanup).some(k=>!['mode','highQuality'].includes(k)))) throw Error('快速整理設定無效');
  if (s.forge !== undefined && (!s.forge || typeof s.forge !== 'object' || Array.isArray(s.forge) || Object.entries(s.forge).some(([slot,level])=>!slots.includes(slot as Slot)||!Number.isInteger(level)||(level as number)<0||(level as number)>10))) throw Error('星紋資料無效');
  if (s.stash !== undefined && (!Array.isArray(s.stash) || s.stash.length > LOOT.stashCapacity || !s.stash.every(valid))) throw Error('暫存箱無效');
  if (s.pendingLoot !== undefined && !valid(s.pendingLoot)) throw Error('待領裝備無效');
  const queue = s.deferredLoot;
  if (queue !== undefined && (!queue || !Number.isInteger(queue.floor) || queue.floor < 1 || queue.floor > 30 || !Number.isSafeInteger(queue.cycle) || queue.cycle < 1 || !Number.isInteger(queue.count) || queue.count < 1 || queue.count > B.offlineLootCap)) throw Error('離線待領資料無效');
  const all: Item[] = [...s.bag, ...(s.stash ?? []), ...(s.pendingLoot ? [s.pendingLoot] : []), ...(Object.values(s.gear) as Item[])];
  if (
    new Set(all.map((i) => i.id)).size !== all.length ||
    !all.every(
      (i) =>
        i.id.length > 0 &&
        i.name.length <= 200 &&
        Number.isInteger(i.level) &&
        i.level >= 1 &&
        i.level <= 30 &&
        i.affixes.every((a) => typeof a === "string" && a.length <= 100),
    ) ||
    !Object.entries(s.gear).every(
      ([slot, i]) => slots.includes(slot as Slot) && (i as Item).slot === slot,
    )
  )
    throw new Error("裝備資料無效");
  if (s.version < 3) {
    s.mode = "advance";
    s.progress = { floor: s.floor, battle: s.battle };
    s.fallback = false;
    s.version = 3;
  }
  if (
    !["advance", "farm"].includes(s.mode) ||
    typeof s.fallback !== "boolean" ||
    !s.progress ||
    !Number.isInteger(s.progress.floor) ||
    s.progress.floor < 1 ||
    s.progress.floor > 30 ||
    !Number.isInteger(s.progress.battle) ||
    s.progress.battle < 1 ||
    s.progress.battle > 5 ||
    s.floor > s.progress.floor ||
    (s.mode === "advance" &&
      (s.floor !== s.progress.floor || s.battle !== s.progress.battle))
  )
    throw Error("探索進度無效");
  for (const i of all) {
    if(i.setId!==undefined&&!SETS.some(t=>t.id===i.setId)||i.effectId!==undefined&&!EQUIPMENT_EFFECTS.some(t=>t.id===i.effectId))throw Error("套裝／特殊效果無效");
    if (i.cycle !== undefined && (!Number.isSafeInteger(i.cycle) || i.cycle < 1)) throw Error('裝備輪迴無效');
    if (i.locked !== undefined && typeof i.locked !== "boolean")
      throw Error("鎖定狀態無效");
    if (
      i.rolls !== undefined &&
      (!Array.isArray(i.rolls) ||
        i.rolls.length > 5 ||
        new Set(i.rolls.map((r) => r.key)).size !== i.rolls.length ||
        !i.rolls.every(
          (r) =>
            Object.keys(emptyStats()).includes(r.key) &&
            Number.isFinite(r.value) &&
            r.value > 0 &&
            r.value <= i.stats[r.key],
        ))
    )
      throw Error("詞綴無效");
  }
  if(s.version<4){s.version=4;if(s.rpg===undefined)s.rpg=createRpg(s);}
  validateRpg(s.rpg,s);
  if(s.rail!==undefined)validateRail(s.rail);
  return s;
}
// Legacy API for callers that intentionally need a new-game fallback; startup uses strict parsing.
export function load(raw: string | null): State {
  if (!raw) return fresh();
  try {
    return parseSave(raw);
  } catch {
    return fresh();
  }
}
export function receiveItem(s: State, item: Item): boolean {
  if(allStored(s).some(i=>i.id===item.id)||Object.values(s.gear).some(i=>i?.id===item.id))throw Error("裝備 ID 重複");
  if(s.pendingLoot)throw Error("請先整理待領戰利品");
  if(s.rpg&&autoDismantle(s,item))return false;
  if(item.setId&&s.rpg&&!s.rpg.codex.includes('set:'+item.setId))s.rpg.codex.push('set:'+item.setId);
  return acceptLoot(s, item) !== 'sold';
}
export type SortOrder = "quality" | "level" | "acquired";
export function inventory(
  items: Item[],
  quality: number,
  order: SortOrder,
): Item[] {
  return items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => quality < 0 || item.quality === quality)
    .sort(
      (a, b) =>
        (order === "quality"
          ? b.item.quality - a.item.quality
          : order === "level"
            ? b.item.level - a.item.level
            : 0) || b.index - a.index,
    )
    .map(({ item }) => item);
}
export function power(item: Item | undefined): number {
  if (!item) return 0;
  const v = item.stats;
  return Math.round(
    v.hp * 0.2 + v.atk * 3 + v.def * 2 + v.crit * 150 + v.critDmg * 50,
  );
}
