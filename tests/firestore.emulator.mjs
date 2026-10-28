// rules-unit-testing v5 uses compat contexts; register the official Firestore adapter.
import "firebase/compat/firestore";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  collection,
  getDocs,
} from "firebase/firestore";
import { createCloudPort } from "../src/cloud-firestore.ts";
import { fresh, loot, parseSave } from "../src/game.ts";
import {forgeSlot,forgeQuote} from "../src/forge.ts";
import { sellMany, undoSale } from "../src/inventory.ts";
import { payloadFor, RevisionConflict } from "../src/cloud-sync.ts";
for (const [label, rulesFile, strict] of [
  ["reference", "firebase/firestore.rules", true],
  ["user-provided", "firebase/user-provided.rules", false],
])
  test(`Firestore ${label} rules and actual SDK transactions: owner isolation and stale-device conflicts`, async () => {
    if (!process.env.FIRESTORE_EMULATOR_HOST)
      throw Error("Start the Firestore emulator first");
    const env = await initializeTestEnvironment({
      projectId: "demo-endless-abyss",
      firestore: { rules: fs.readFileSync(rulesFile, "utf8") },
    });
    try {
      await env.clearFirestore();
      const alice = env.authenticatedContext("alice").firestore(),
        alice2 = env.authenticatedContext("alice").firestore(),
        bob = env.authenticatedContext("bob").firestore(),
        anon = env.unauthenticatedContext().firestore();
      const a = createCloudPort(alice, "alice"),
        b = createCloudPort(alice2, "alice");
      const payload = payloadFor(fresh());
      assert.equal(await a.read(), null);
      const creation = await Promise.allSettled([
        a.write(payload, null),
        b.write(payload, null),
      ]);
      assert.equal(creation.filter((r) => r.status === "fulfilled").length, 1);
      assert.ok(
        creation.find((r) => r.status === "rejected").reason instanceof
          RevisionConflict,
      );
      assert.equal((await b.read()).revision, 1);
      const results = await Promise.allSettled([
        a.write(payload, 1),
        b.write(payload, 1),
      ]);
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      const rejected = results.find((r) => r.status === "rejected");
      assert.ok(
        rejected.reason instanceof RevisionConflict,
        `unexpected error: ${rejected.reason?.code ?? rejected.reason?.name}`,
      );
      assert.equal((await a.read()).revision, 2);
      await assertFails(getDoc(doc(bob, "users/alice/saves/main")));
      await assert.rejects(
        () => createCloudPort(bob, "alice").write(payload, 2),
        (e) =>
          e.code === "permission-denied" && !(e instanceof RevisionConflict),
      );
      await assertFails(getDoc(doc(anon, "users/alice/saves/main")));
      await assertFails(
        setDoc(doc(bob, "users/alice/saves/main"), {
          schema: 1,
          revision: 3,
          payload,
          updatedAt: serverTimestamp(),
        }),
      );
      await assertFails(getDoc(doc(alice, "users/alice/saves/other")));
      await assertFails(getDocs(collection(alice, "users/alice/saves")));
      await assertFails(deleteDoc(doc(alice, "users/alice/saves/main")));
      if (strict) {
        await assertFails(
          setDoc(doc(alice, "users/alice/saves/main"), {
            schema: 1,
            revision: 2,
            payload,
            updatedAt: serverTimestamp(),
          }),
        );
        await assertFails(
          setDoc(doc(alice, "users/alice/saves/main"), {
            schema: 1,
            revision: 3,
            payload,
            updatedAt: 0,
          }),
        );
        await assertFails(
          setDoc(doc(alice, "users/alice/saves/main"), {
            schema: 1,
            revision: 3,
            payload: "a".repeat(750001),
            updatedAt: serverTimestamp(),
          }),
        );
      } else {
        // Supplied owner-only rules intentionally demonstrate the missing metadata enforcement.
        await assertSucceeds(
          setDoc(doc(alice, "users/alice/saves/main"), {
            schema: 1,
            revision: 99,
            payload: "not valid game JSON",
            updatedAt: 0,
          }),
        );
      }
      await assertSucceeds(getDoc(doc(alice, "users/alice/saves/main")));
    } finally {
      await env.cleanup();
    }
  });

test("readable but non-writable document preserves permission-denied when revision is unchanged", async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST)
    throw Error("Start the Firestore emulator first");
  const env = await initializeTestEnvironment({
    projectId: "demo-endless-abyss",
    firestore: {
      rules: `rules_version = '2'; service cloud.firestore { match /databases/{db}/documents { match /users/{uid}/saves/main { allow get: if request.auth != null && request.auth.uid == uid; allow write: if false; } } }`,
    },
  });
  try {
    await env.clearFirestore();
    const payload = payloadFor(fresh());
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "users/alice/saves/main"), {
        schema: 1,
        revision: 1,
        payload,
        updatedAt: serverTimestamp(),
      });
    });
    const port = createCloudPort(
      env.authenticatedContext("alice").firestore(),
      "alice",
    );
    await assert.rejects(
      () => port.write(payload, 1),
      (e) => e.code === "permission-denied" && !(e instanceof RevisionConflict),
    );
    assert.equal((await port.read()).revision, 1);
  } finally {
    await env.cleanup();
  }
});

test('V0.5.3 inventory sale/undo and overflow metadata round-trip through real SDK; stale undo cannot overwrite another device',async()=>{
  if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Start Firestore emulator first');
  const env=await initializeTestEnvironment({projectId:'demo-endless-abyss',firestore:{rules:fs.readFileSync('firebase/firestore.rules','utf8')}});
  try{
    await env.clearFirestore();
    const a=createCloudPort(env.authenticatedContext('loot-owner').firestore(),'loot-owner');
    const b=createCloudPort(env.authenticatedContext('loot-owner').firestore(),'loot-owner');
    const s=fresh();s.gold=1000;s.gear.武器=loot(30,()=>0,13);s.lootPolicy='smart';s.cleanup={mode:'low',highQuality:true};s.bag=[loot(30,()=>0,13)];s.stash=[loot(30,()=>.99,13)];s.pendingLoot=loot(30,()=>.99,13);s.deferredLoot={floor:30,cycle:13,count:3};
    await a.write(payloadFor(s),null);const receipt=sellMany(s,[s.bag[0].id]);forgeSlot(s,'武器',forgeQuote(s,'武器'));await a.write(payloadFor(s),1);
    const read=parseSave((await b.read()).payload);assert.equal(read.bag.length,0);assert.deepEqual(read.stash,s.stash);assert.deepEqual(read.pendingLoot,s.pendingLoot);assert.deepEqual(read.deferredLoot,s.deferredLoot);assert.deepEqual(read.cleanup,s.cleanup);assert.equal(read.forge.武器,1);assert.deepEqual(read.gear,s.gear);
    forgeSlot(read,'武器',forgeQuote(read,'武器'));read.gold+=100;await b.write(payloadFor(read),2);undoSale(s,receipt);
    await assert.rejects(()=>a.write(payloadFor(s),2),e=>e instanceof RevisionConflict);
    const latest=await b.read();assert.equal(latest.revision,3);assert.equal(parseSave(latest.payload).bag.length,0);assert.equal(parseSave(latest.payload).gold,read.gold);assert.equal(parseSave(latest.payload).forge.武器,2);assert.equal(s.forge.武器,1);await assertFails(getDoc(doc(env.authenticatedContext('different-forge-owner').firestore(),'users/loot-owner/saves/main')));
  }finally{await env.cleanup();}
});
