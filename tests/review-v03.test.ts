import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  offline,
  monster,
  capacity,
  offlineEncounter,
  type State,
} from "../src/game";
import { createRareDropNotice, RARE_DROP_DURATION } from "../src/rare-drop";
function scenario(mode: State["mode"], battle: number, floor = 10) {
  const s = fresh();
  s.level = 80;
  s.floor = floor;
  s.battle = battle;
  s.progress = { floor: 30, battle: 5 };
  s.mode = mode;
  if (mode === "advance") s.progress = { floor, battle };
  return s;
}
test("all five saved encounters earn identical normal-monster offline XP and base gold in both modes", () => {
  for (const mode of ["advance", "farm"] as const)
    for (const floor of [10, 20, 30]) {
      const results = [];
      for (let battle = 1; battle <= 5; battle++) {
        const s = scenario(mode, battle, floor),
          before = {
            floor: s.floor,
            battle: s.battle,
            progress: { ...s.progress },
            clears: s.clears,
            mode: s.mode,
          };
        const m = monster(offlineEncounter(s));
        assert.equal(m.boss, false);
        const r = offline(s, s.savedAt + 3600000)!;
        assert.ok(r.fights > 0);
        assert.equal(r.xp, r.fights * m.xp);
        // Fresh bag and auto-sale disabled isolate the exact monster gold reward.
        assert.equal(r.gold, r.fights * m.gold);
        results.push({ fights: r.fights, xp: r.xp });
        assert.deepEqual(
          {
            floor: s.floor,
            battle: s.battle,
            progress: s.progress,
            clears: s.clears,
            mode: s.mode,
          },
          before,
        );
        assert.equal(offline(s, s.savedAt), null);
      }
      for (const result of results) assert.deepEqual(result, results[0]);
    }
});
test("offline uses normal combat capability even when stopped at an unbeatable Boss", () => {
  const s = scenario("advance", 5);
  s.level = 3;
  assert.equal(capacity(s).safe, false);
  assert.equal(capacity(offlineEncounter(s)).safe, true);
  assert.ok(offline(s, s.savedAt + 3600000)!.fights > 0);
  assert.deepEqual(s.progress, { floor: 10, battle: 5 });
  assert.equal(s.battle, 5);
});
test("rare notice replaces timer, ignores ordinary drops and cannot hide newer notice with stale callback", () => {
  const element = { hidden: true, className: "", textContent: "" };
  const jobs: { fn: () => void; ms: number }[] = [],
    cancelled: number[] = [];
  const show = createRareDropNotice(
    element,
    (fn, ms) => {
      jobs.push({ fn, ms });
      return jobs.length;
    },
    (id) => cancelled.push(id),
  );
  show({ quality: 2, name: "稀有" });
  assert.equal(element.hidden, true);
  assert.equal(jobs.length, 0);
  show({ quality: 3, name: "史詩一" });
  assert.equal(element.hidden, false);
  assert.equal(jobs[0].ms, 4000);
  show({ quality: 4, name: "傳說二" });
  assert.deepEqual(cancelled, [1]);
  assert.match(element.textContent, /傳說二/);
  assert.equal(element.className, "rare-drop q4");
  jobs[0].fn();
  assert.equal(element.hidden, false);
  jobs[1].fn();
  assert.equal(element.hidden, true);
  assert.equal(element.textContent, "");
  show({ quality: 3, name: "史詩三" });
  assert.equal(element.hidden, false);
  assert.equal(RARE_DROP_DURATION, 4000);
});
