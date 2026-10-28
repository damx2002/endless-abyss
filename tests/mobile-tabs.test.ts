import {test} from "node:test";
import assert from "node:assert/strict";
import {tabForTarget} from "../src/mobile-tabs";
test("UI route resolves four pages and account/backup deep links without accepting arbitrary fragments",()=>{
  for (const id of ['adventure','character','inventory'] as const) assert.equal(tabForTarget('#'+id),id);
  for (const id of ['visual-settings','cloud-account','save-backup']) assert.equal(tabForTarget('#'+id),'settings');
  for (const id of ['#forge','#unknown','#<script>','#__proto__','#toString','']) assert.equal(tabForTarget(id),undefined);
});
