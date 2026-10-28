import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  win,
  monster,
  loot,
  stats,
  offline,
  load,
  xpNeeded,
  addXp,
  slots,
} from "../src/game";
test("150 wins traverse 30 floors, with three bosses, then begin a new cycle", () => {
  const s = fresh();
  let bosses = 0;
  for (let i = 0; i < 150; i++) {
    if (monster(s).boss) bosses++;
    win(s, () => 0.99);
  }
  assert.equal(bosses, 3);
  assert.equal(s.floor, 1);
  assert.equal(s.battle, 1);
  assert.equal(s.clears, 1);
  assert.equal(s.kills, 150);
});
test("experience levels and equipped stats increase", () => {
  const s = fresh();
  addXp(s, xpNeeded(1));
  assert.equal(s.level, 2);
  assert.equal(s.xp, 0);
  const before = stats(s);
  const item = loot(10, () => 0);
  s.gear[item.slot] = item;
  assert.ok(stats(s).atk > before.atk);
});
test("loot covers all six slots and five qualities with random affixes", () => {
  const found = new Set();
  const parts = new Set();
  for (let i = 0; i < 2000; i++) {
    const item = loot(12);
    found.add(item.quality);
    parts.add(item.slot);
    assert.ok(item.affixes.length >= 1);
    assert.ok(Object.values(item.stats).every((n) => n >= 0));
  }
  assert.equal(found.size, 5);
  assert.equal(parts.size, slots.length);
});
test("offline rewards cap at eight hours, bag caps at 120, rewards cannot double claim", () => {
  const s = fresh();
  const now = s.savedAt + 24 * 3600 * 1000;
  const r = offline(s, now)!;
  assert.equal(r.seconds, 8 * 3600);
  assert.ok(r.fights>0);
  assert.equal(s.bag.length, 20);
  assert.equal(offline(s, now), null);
  s.bag = Array.from({ length: 120 }, () => loot(1));
  offline(s, now + 3600000);
  assert.ok(s.bag.length >= 120);
});
test("save roundtrip and malformed save recovery", () => {
  const s = fresh();
  win(s, () => 0);
  assert.deepEqual(load(JSON.stringify(s)), s);
  assert.equal(load("{bad").level, 1);
  assert.equal(load(JSON.stringify({ ...s, floor: 31 })).floor, 1);
  assert.equal(
    load(JSON.stringify({ ...s, gear: { 武器: { bad: true } } })).level,
    1,
  );
});

import { parseSave, inventory, receiveItem, power } from "../src/game";
test("v1 save migrates without losing progression or equipment", () => {
  const s = fresh();
  s.level = 12;
  s.gold = 1234;
  s.bag = [loot(8)];
  s.gear.武器 = loot(5, () => 0);
  const old = { ...s, version: 1, autoSell: undefined };
  const migrated = parseSave(JSON.stringify(old));
  assert.equal(migrated.version, 3);
  assert.equal(migrated.autoSell, 0);
  assert.deepEqual(migrated.bag, s.bag);
  assert.deepEqual(migrated.gear, s.gear);
  assert.equal(migrated.level, 12);
  assert.equal(migrated.gold, 1234);
});
test("strict import rejects invalid and future data without mutating original", () => {
  const s = fresh(),
    raw = JSON.stringify(s);
  for (const bad of [
    "{}",
    "null",
    "{broken",
    JSON.stringify({ ...s, version: 99 }),
    JSON.stringify({ ...s, autoSell: 4 }),
    JSON.stringify({ ...s, bag: [{ ...loot(1), level: -1 }] }),
    JSON.stringify({ ...s, xp: 1e100 }),
  ])
    assert.throws(() => parseSave(bad));
  assert.equal(JSON.stringify(s), raw);
  s.autoSell = 2;
  assert.deepEqual(parseSave(JSON.stringify(s)), s);
});
test("filter and stable sorting leave acquisition order untouched", () => {
  const items = [loot(3, () => 0), loot(8, () => 0.99), loot(5, () => 0.8)];
  const before = items.map((i) => i.id);
  assert.equal(inventory(items, 4, "quality")[0].id, items[1].id);
  assert.deepEqual(
    inventory(items, -1, "level").map((i) => i.level),
    [8, 5, 3],
  );
  assert.deepEqual(
    inventory(items, -1, "acquired").map((i) => i.id),
    before.slice().reverse(),
  );
  assert.equal(inventory(items, 1, "quality").length, 0);
  assert.deepEqual(
    items.map((i) => i.id),
    before,
  );
});
test("auto sell applies only to new common/good loot and preserves high rarity at capacity", () => {
  const s = fresh();
  s.autoSell = 1;
  const common = loot(1, () => 0);
  assert.equal(receiveItem(s, common), false);
  assert.equal(s.gold, 10);
  const good = { ...loot(1), quality: 1 };
  assert.equal(receiveItem(s, good), true);
  s.autoSell = 2;
  assert.equal(receiveItem(s, { ...good, id: "second" }), false);
  for (const quality of [2, 3, 4])
    assert.equal(receiveItem(s, { ...loot(1), quality }), true);
  s.bag = Array.from({ length: 120 }, () => ({ ...loot(1), quality: 4 }));
  const gold = s.gold;
  assert.equal(receiveItem(s, { ...loot(1), quality: 3 }), true);
  assert.equal(s.bag.length, 120);
  assert.equal(s.stash?.length, 1);
  assert.equal(s.stash?.[0].quality, 3);
  assert.equal(s.gold, gold);
  assert.equal(parseSave(JSON.stringify(s)).bag.length, 120);
  assert.deepEqual(parseSave(JSON.stringify(s)).stash, s.stash);
  assert.ok(power(common) > 0);
});
test("offline drops respect saved auto sale setting", () => {
  const s = fresh();
  s.autoSell = 2;
  offline(s, s.savedAt + 3600000);
  assert.ok(s.bag.every((i) => i.quality >= 2));
  assert.equal(parseSave(JSON.stringify(s)).autoSell, 2);
});
