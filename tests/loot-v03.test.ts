import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  win,
  setMode,
  onDefeat,
  capacity,
  loot,
  parseSave,
  sellItem,
  receiveItem,
  offline,
  stats,
} from "../src/game";
import { BALANCE as B } from "../src/balance";
function frontier(floor: number, battle = 1) {
  const s = fresh();
  s.floor = floor;
  s.battle = battle;
  s.progress = { floor, battle };
  return s;
}
test("farm loops without changing frontier; resume restores pending boss exactly", () => {
  const s = frontier(10, 5);
  setMode(s, "farm", 3);
  for (let i = 0; i < 12; i++) win(s, () => 0.99);
  assert.equal(s.floor, 3);
  assert.deepEqual(s.progress, { floor: 10, battle: 5 });
  setMode(s, "advance");
  assert.equal(s.floor, 10);
  assert.equal(s.battle, 5);
  assert.throws(() => setMode(s, "farm", 11));
  win(s, () => 0.99);
  assert.equal(s.floor, 11);
});
test("farming frontier boss cannot unlock next floor or cycle", () => {
  const s = frontier(30, 5);
  setMode(s, "farm", 30);
  for (let i = 0; i < 5; i++) win(s, () => 0.99);
  assert.equal(s.clears, 0);
  assert.deepEqual(s.progress, { floor: 30, battle: 5 });
  setMode(s, "advance");
  win(s, () => 0.99);
  assert.equal(s.clears, 1);
  assert.deepEqual(s.progress, { floor: 1, battle: 1 });
  assert.throws(() => setMode(s, "farm", 30));
  assert.deepEqual(parseSave(JSON.stringify(s)), s);
});
test("optional failure fallback uses sustainable unlocked floor without touching frontier", () => {
  const s = frontier(20, 5);
  const before = { ...s.progress };
  onDefeat(s);
  assert.equal(s.mode, "advance");
  s.fallback = true;
  onDefeat(s);
  assert.equal(s.mode, "farm");
  assert.ok(s.floor <= 20);
  assert.ok(capacity(s).safe);
  assert.deepEqual(s.progress, before);
});
test("quality weights and unique affix counts; bounded rolls vary within each quality", () => {
  assert.ok(Math.abs(B.qualityWeights.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  let sum = 0;
  for (let q = 0; q < 5; q++) {
    const first = sum + B.qualityWeights[q] / 2;
    sum += B.qualityWeights[q];
    const values = [];
    for (const factor of [0.01, 0.99]) {
      let call = 0;
      const i = loot(15, () => (call++ === 0 ? first : factor));
      assert.equal(i.quality, q);
      assert.equal(i.rolls!.length, B.affixCounts[q]);
      assert.equal(new Set(i.rolls!.map((r) => r.key)).size, i.rolls!.length);
      assert.ok(
        i.rolls!.every((r) => r.value > 0 && r.value <= i.stats[r.key]),
      );
      values.push(i);
    }
    assert.notDeepEqual(values[0].stats, values[1].stats);
  }
});
test("identical slot/affix rolls have bounded numeric range and scale with rarity", () => {
  const gen = (qualityRoll: number, value: number) => {
    let n = 0;
    return loot(
      10,
      () =>
        [qualityRoll, 0, 0, value, 0, value, 0, value, 0, value, 0, value][
          n++
        ] ?? 0,
    );
  };
  const lo = gen(0, 0),
    hi = gen(0, 0.999);
  assert.equal(lo.rolls![0].key, hi.rolls![0].key);
  assert.ok(hi.rolls![0].value > lo.rolls![0].value);
  assert.ok(hi.rolls![0].value / lo.rolls![0].value < 1.8);
  assert.ok(gen(0.999, 0).stats.atk > lo.stats.atk);
});
test("locked items survive direct, automatic and capacity sales; unlock permits sale", () => {
  const s = fresh();
  s.autoSell = 2;
  const item = { ...loot(1, () => 0), locked: true };
  receiveItem(s, item);
  assert.equal(sellItem(s, item.id), false);
  s.bag.push(
    ...Array.from({ length: 119 }, () => ({ ...loot(1), quality: 4 })),
  );
  receiveItem(s, { ...loot(1), quality: 4 });
  assert.ok(s.bag.includes(item));
  assert.equal(parseSave(JSON.stringify(s)).bag[0].locked, true);
  item.locked = false;
  assert.equal(sellItem(s, item.id), true);
});
test("offline capability gates rewards, preserves farm mode and cannot bypass boss", () => {
  const weak = frontier(30, 5);
  const before = { ...weak.progress };
  const r = offline(weak, weak.savedAt + 3600000)!;
  assert.equal(r.fights, 0);
  assert.equal(r.xp, 0);
  assert.deepEqual(weak.progress, before);
  assert.equal(weak.clears, 0);
  const strong = frontier(10, 5);
  strong.level = 100;
  setMode(strong, "farm", 2);
  const f = offline(strong, strong.savedAt + 9 * 3600000)!;
  assert.equal(f.seconds, 28800);
  assert.ok(f.fights > 0);
  assert.equal(strong.floor, 2);
  assert.equal(strong.mode, "farm");
  assert.deepEqual(strong.progress, { floor: 10, battle: 5 });
  assert.equal(offline(strong, strong.savedAt), null);
});
test("v2 upgrades preserve character, equipment, cycle, balances and pending boss", () => {
  const old = {
    ...frontier(20, 5),
    version: 2,
    level: 15,
    gold: 4567,
    clears: 3,
    bag: [loot(10)],
  };
  delete (old as any).progress;
  delete (old as any).mode;
  delete (old as any).fallback;
  const migrated = parseSave(JSON.stringify(old));
  for (const key of [
    "level",
    "xp",
    "gold",
    "floor",
    "battle",
    "clears",
    "kills",
    "bag",
    "gear",
  ] as const)
    assert.deepEqual(migrated[key], old[key]);
  assert.equal(migrated.version, 3);
  assert.deepEqual(migrated.progress, { floor: 20, battle: 5 });
  assert.equal(migrated.fallback, false);
});
test("invalid exploration or lock/affix metadata is rejected", () => {
  const s = fresh();
  for (const bad of [
    { ...s, mode: "teleport" },
    { ...s, mode: "farm", floor: 30 },
    { ...s, progress: { floor: 1, battle: 6 } },
    { ...s, bag: [{ ...loot(1), locked: "true" }] },
    { ...s, bag: [{ ...loot(1), rolls: [{ key: "speed", value: 1 }] }] },
  ])
    assert.throws(() => parseSave(JSON.stringify(bad)));
});
test("new character can win floor one; level and gear growth allow stronger enemies", () => {
  assert.equal(capacity(fresh()).safe, true);
  const s = frontier(30, 5);
  assert.equal(capacity(s).safe, false);
  s.level = 30;
  for (let i = 0; i < 6; i++) {
    const item = loot(30, () => 0.99);
    s.gear[item.slot] = item;
  }
  assert.ok(stats(s).atk > 100);
  assert.equal(capacity(s).safe, true);
});
