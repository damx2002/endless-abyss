import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {readVisualSettings} from "../src/visual-settings";
import {fresh, parseSave, loot, stats, monster} from "../src/game";
import {payloadFor} from "../src/cloud-sync";

test("visual preferences have independent defaults, honor reduced motion, and tolerate corrupt data", () => {
  assert.deepEqual(readVisualSettings(null), {effects:true,reducedMotion:false,lowPower:false,sound:false});
  assert.equal(readVisualSettings("broken", true).reducedMotion, true);
  assert.deepEqual(readVisualSettings('{"effects":false,"lowPower":true,"sound":"yes"}'), {effects:false,reducedMotion:false,lowPower:true,sound:false});
});
test("V0.4 save roundtrip preserves old equipment IDs, locked legacy rolls and pending cycle Boss", () => {
  const s = fresh();
  Object.assign(s, {level:35, xp:9, gold:58419, clears:4, kills:1234, floor:30, battle:5, progress:{floor:30,battle:5}, autoSell:2});
  const old = loot(30, () => .3); old.id="legacy-v04-unchanged"; old.locked=true; delete old.rolls;
  s.gear[old.slot]=old; s.bag=[{...old,id:"locked-legacy-bag"}];
  const raw=JSON.stringify(s), cloud=payloadFor(s), beforeStats=stats(s), beforeBoss=monster(s);
  readVisualSettings('{"effects":false,"lowPower":true,"sound":true}');
  assert.deepEqual(parseSave(raw),s);
  assert.equal(payloadFor(parseSave(raw)), cloud);
  assert.deepEqual(stats(s),beforeStats);assert.deepEqual(monster(s),beforeBoss);
  assert.equal(s.version,3); assert.equal(s.gear[old.slot]!.id,"legacy-v04-unchanged");
});
test("presentation modules cannot consume combat RNG or import save, balance, Firebase or game runtime", () => {
  for (const file of ["battle-stage.ts","visual-settings.ts","visual-ui.ts","visual-demo.ts"]) {
    const source=fs.readFileSync(new URL(`../src/${file}`,import.meta.url),"utf8");
    assert.doesNotMatch(source,/Math\.random|\.\/balance|\.\/firebase|\.\/cloud-sync|\.\/cloud-firestore/);
    assert.doesNotMatch(source,/import\s*\{[^}]*\}\s*from\s*["']\.\/game/s);
  }
});
