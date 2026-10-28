import { test } from "node:test";
import assert from "node:assert/strict";
import {
  nickname,
  passwordPair,
  accountMessage,
  canSyncAccount,
} from "../src/account-policy";
test("nickname validates Unicode length and prevents markup/control characters", () => {
  assert.equal(nickname(" 深淵騎士 "), "深淵騎士");
  assert.equal(nickname("😀".repeat(20)).length, 40);
  for (const value of ["", "<img>", "a\u202e", "a".repeat(21)])
    assert.throws(() => nickname(value));
});
test("password validation checks confirmation without returning or storing credentials", () => {
  assert.equal(passwordPair("fixture-pass-123", "fixture-pass-123"), undefined);
  assert.throws(() => passwordPair("short", "short"));
  assert.throws(() => passwordPair("fixture-pass-123", "other"));
  assert.throws(() => passwordPair("a".repeat(129), "a".repeat(129)));
});
test("only verified email/password accounts may bind saves; visitors remain local", () => {
  const user = {
    emailVerified: false,
    isAnonymous: false,
    providerData: [{ providerId: "password" }],
  };
  assert.equal(canSyncAccount(user), false);
  assert.equal(canSyncAccount({ ...user, emailVerified: true }), true);
  assert.equal(
    canSyncAccount({ ...user, isAnonymous: true, emailVerified: true }),
    false,
  );
  assert.equal(
    canSyncAccount({
      ...user,
      emailVerified: true,
      providerData: [{ providerId: "google.com" }, { providerId: "password" }],
    }),
    true,
  );
});
test("collision errors require existing login and explicit linking; no credential content is rendered", () => {
  assert.match(
    accountMessage({ code: "auth/account-exists-with-different-credential" }),
    /既有登入/,
  );
  assert.match(
    accountMessage({ code: "auth/credential-already-in-use" }),
    /不會自動合併/,
  );
  assert.match(
    accountMessage({ code: "auth/requires-recent-login" }),
    /重新登入/,
  );
  assert.doesNotMatch(
    accountMessage({
      code: "auth/invalid-credential",
      message: "fixture-pass-123",
    }),
    /fixture-pass/,
  );
});
