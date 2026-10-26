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
  assert.equal(r.fights, 1600);
  assert.equal(s.bag.length, 20);
  assert.equal(offline(s, now), null);
  s.bag = Array.from({ length: 120 }, () => loot(1));
  offline(s, now + 3600000);
  assert.equal(s.bag.length, 120);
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
