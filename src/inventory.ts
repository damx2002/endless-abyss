import type { Item, State, Stats } from './game';
import { LOOT } from './loot-balance';
export const statKeys: (keyof Stats)[] = ['hp', 'atk', 'def', 'crit', 'critDmg'];
export const saleValue = (item: Item) => 10 * (item.quality + 1);
export const stash = (s: State) => s.stash ?? [];
export const allStored = (s: State) => [...s.bag, ...stash(s), ...(s.pendingLoot ? [s.pendingLoot] : [])];
export function specialUse(item: Item) {
  const known = ['id','slot','quality','name','stats','affixes','level','locked','rolls','cycle'];
  return Object.keys(item).some(k => !known.includes(k)) || Object.keys(item.stats).some(k => !statKeys.includes(k as keyof Stats));
}
export const canManuallySell = (item: Item) => !item.locked && (!specialUse(item)||Object.keys(item).every(k=>['id','slot','quality','name','stats','affixes','level','locked','rolls','cycle','setId','effectId'].includes(k))&&(!item.setId||['blade','storm','guardian'].includes(item.setId))&&(!item.effectId||['sunder','leech','aegis','ignite','echo','execute'].includes(item.effectId))&&Object.keys(item.stats).every(k=>statKeys.includes(k as keyof Stats)));
export function protection(item: Item): string | undefined {
  if (item.locked) return '已鎖定';
  if (item.quality >= 3) return '史詩／傳說';
  // Extension boundary: future special skills, sets or crafting tags must stay safe
  // until their comparison logic is explicitly implemented. Unknown metadata is retained.
  if (specialUse(item)) return '特殊用途';
}
export function dominated(item: Item, equipped: Item | undefined) {
  return !!equipped && item.slot === equipped.slot &&
    statKeys.every(k => item.stats[k] <= equipped.stats[k]) &&
    statKeys.some(k => item.stats[k] < equipped.stats[k]);
}
// Bulk selection is conservative; individually selected high-rarity items remain
// sellable after the UI's explicit high-rarity confirmation.
export function defaultBulkSelection(items: Item[]) {
  return items.filter(item => !protection(item)).map(item => item.id);
}
export function shouldAutoSell(s: State, item: Item) {
  if (protection(item)) return false;
  // Preserve legacy 0/1/2 exactly unless the player explicitly opts into a new policy.
  if (s.lootPolicy === undefined) return item.quality < 2 && item.quality < s.autoSell;
  if (s.lootPolicy === 'off') return false;
  if (!s.gear[item.slot]) {
    const allowed = item.quality < 2 || (s.lootPolicy === 'smart' && item.quality < 3);
    // One actual candidate must dominate every stat. Never combine the best
    // attributes of several items into a fictional equipped item, or sell a
    // sidegrade/equal roll merely because this empty slot already has a candidate.
    return allowed && allStored(s).some(candidate => candidate.id !== item.id && dominated(item, candidate));
  }
  return item.quality < 2 || (s.lootPolicy === 'smart' && dominated(item, s.gear[item.slot]));
}
export function storageBytes(s: State) { return new TextEncoder().encode(JSON.stringify(s)).byteLength; }
export function storageBlocked(s: State) {
  return !!s.pendingLoot || storageBytes(s) > LOOT.localMaxBytes - LOOT.localReserveBytes;
}
export type ReceiptResult = 'bag' | 'stash' | 'sold' | 'pending';
export function acceptLoot(s: State, item: Item): ReceiptResult {
  if (allStored(s).some(i => i.id === item.id) || Object.values(s.gear).some(i => i?.id === item.id)) throw Error('裝備 ID 重複');
  if (s.pendingLoot) throw Error('請先整理待領戰利品');
  if (shouldAutoSell(s, item)) {
    const gold = s.gold + saleValue(item);
    if (!Number.isSafeInteger(gold)) throw Error('金幣超過安全範圍');
    s.gold = gold; return 'sold';
  }
  if (s.bag.length < LOOT.bagCapacity) { s.bag.push(item); return 'bag'; }
  if (stash(s).length < LOOT.stashCapacity) { (s.stash ??= []).push(item); return 'stash'; }
  // One persisted pending slot, then the application stops all new encounters/rewards.
  s.pendingLoot = item; return 'pending';
}
export function movePending(s: State) {
  if (!s.pendingLoot) return false;
  if (s.bag.length < LOOT.bagCapacity) s.bag.push(s.pendingLoot);
  else if (stash(s).length < LOOT.stashCapacity) (s.stash ??= []).push(s.pendingLoot);
  else return false;
  delete s.pendingLoot; return true;
}
export function moveStash(s: State, id: string) {
  if (s.bag.length >= LOOT.bagCapacity) return false;
  const at = stash(s).findIndex(i => i.id === id); if (at < 0) return false;
  s.bag.push(s.stash!.splice(at, 1)[0]); return true;
}
export function equipStored(s: State, id: string) {
  const source = s.bag.some(i => i.id === id) ? s.bag : stash(s);
  const at = source.findIndex(i => i.id === id);
  const pending = s.pendingLoot?.id === id;
  const item = pending ? s.pendingLoot : source[at];
  if (!item) return false;
  const prior = s.gear[item.slot];
  if (pending) { if (prior) s.pendingLoot = prior; else delete s.pendingLoot; }
  else { source.splice(at, 1); if (prior) source.push(prior); }
  s.gear[item.slot] = item; return true;
}
export interface CleanPlan { ids: string[]; gold: number; counts: number[]; retained: Record<string, number> }
export function cleanPreview(s: State, items = [...s.bag, ...stash(s)]): CleanPlan {
  const plan: CleanPlan = { ids: [], gold: 0, counts: [0,0,0,0,0], retained: {} };
  for (const item of items) {
    const reason = protection(item) ?? (!s.gear[item.slot] ? '部位尚未裝備' : !dominated(item, s.gear[item.slot]) ? '有潛力／屬性取捨' : undefined);
    if (reason) plan.retained[reason] = (plan.retained[reason] ?? 0) + 1;
    else { plan.ids.push(item.id); plan.gold += saleValue(item); plan.counts[item.quality]++; }
  }
  return plan;
}
export interface SaleReceipt { owner: State; items: { item: Item; source: 'bag' | 'stash' | 'pending'; index: number }[]; gold: number; expiresAt: number; used: boolean }
export function sellMany(s: State, ids: string[], now = Date.now()): SaleReceipt {
  if (!ids.length || new Set(ids).size !== ids.length) throw Error('請選取裝備');
  const items = ids.map(id => {
    const source = s.bag.some(i => i.id === id) ? 'bag' as const : s.pendingLoot?.id === id ? 'pending' as const : 'stash' as const;
    const list = source === 'bag' ? s.bag : source === 'pending' ? [s.pendingLoot!] : stash(s), index = list.findIndex(i => i.id === id), item = list[index];
    if (!item || !canManuallySell(item) || Object.values(s.gear).some(i => i?.id === id)) throw Error('選取內容已變更或包含鎖定／特殊用途裝備，請重新確認');
    return { item, source, index };
  });
  const gold = items.reduce((n, r) => n + saleValue(r.item), 0);
  if (!Number.isSafeInteger(s.gold + gold)) throw Error('金幣超過安全範圍');
  const selected = new Set(ids);
  s.bag = s.bag.filter(i => !selected.has(i.id));
  if (s.stash) s.stash = s.stash.filter(i => !selected.has(i.id));
  if (s.pendingLoot && selected.has(s.pendingLoot.id)) delete s.pendingLoot;
  s.gold += gold;
  return { owner: s, items, gold, expiresAt: now + LOOT.undoMs, used: false };
}
export function undoSale(s: State, receipt: SaleReceipt, conflict = false, now = Date.now()) {
  if (conflict || receipt.owner !== s) throw Error('帳號／存檔已切換或雲端待選擇，請先處理同步；未撤銷');
  if (receipt.used || now > receipt.expiresAt) throw Error('撤銷已使用或超過 30 秒');
  if (s.gold < receipt.gold) throw Error('金幣不足，無法安全撤銷');
  const bag = receipt.items.filter(r => r.source === 'bag'), box = receipt.items.filter(r => r.source === 'stash');
  const pending = receipt.items.find(r => r.source === 'pending');
  if (pending && s.pendingLoot) throw Error('已有新的待領裝備，無法安全撤銷');
  if (s.bag.length + bag.length > LOOT.bagCapacity || stash(s).length + box.length > LOOT.stashCapacity) throw Error('容量不足，請先整理空間；未撤銷');
  const ids = new Set([...allStored(s), ...Object.values(s.gear)].map(i => i!.id));
  if (receipt.items.some(r => ids.has(r.item.id))) throw Error('裝備 ID 已存在，未撤銷');
  // Check projected JSON size before mutating any live arrays or balances.
  const projected = {...s, bag:[...s.bag,...bag.map(r=>r.item)], stash:[...stash(s),...box.map(r=>r.item)], ...(pending ? {pendingLoot:pending.item} : {})};
  if (storageBytes(projected) > LOOT.localMaxBytes - LOOT.localReserveBytes) throw Error('存檔容量不足，未撤銷');
  for (const rows of [bag, box]) for (const r of rows.sort((a,b)=>a.index-b.index)) {
    const list = r.source === 'bag' ? s.bag : (s.stash ??= []);
    list.splice(Math.min(r.index, list.length), 0, r.item);
  }
  if (pending) s.pendingLoot = pending.item;
  s.gold -= receipt.gold; receipt.used = true;
}
