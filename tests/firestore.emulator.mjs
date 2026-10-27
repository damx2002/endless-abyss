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
} from "firebase/firestore";
import { createCloudPort } from "../src/cloud-firestore.ts";
import { fresh } from "../src/game.ts";
import { payloadFor, RevisionConflict } from "../src/cloud-sync.ts";
test("Firestore reference rules and actual SDK transactions: owner isolation and stale-device conflicts", async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST)
    throw Error("Start the Firestore emulator first");
  const env = await initializeTestEnvironment({
    projectId: "demo-endless-abyss",
    firestore: { rules: fs.readFileSync("firebase/firestore.rules", "utf8") },
  });
  try {
    const alice = env.authenticatedContext("alice").firestore(),
      alice2 = env.authenticatedContext("alice").firestore(),
      bob = env.authenticatedContext("bob").firestore(),
      anon = env.unauthenticatedContext().firestore();
    const a = createCloudPort(alice, "alice"),
      b = createCloudPort(alice2, "alice");
    const payload = payloadFor(fresh());
    assert.equal(await a.read(), null);
    await a.write(payload, null);
    assert.equal((await b.read()).revision, 1);
    const results = await Promise.allSettled([
      a.write(payload, 1),
      b.write(payload, 1),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    const rejected = results.find((r) => r.status === "rejected");
    assert.ok(rejected.reason instanceof RevisionConflict);
    assert.equal((await a.read()).revision, 2);
    await assertFails(getDoc(doc(bob, "users/alice/saves/main")));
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
    await assertFails(deleteDoc(doc(alice, "users/alice/saves/main")));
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
    await assertSucceeds(getDoc(doc(alice, "users/alice/saves/main")));
  } finally {
    await env.cleanup();
  }
});
