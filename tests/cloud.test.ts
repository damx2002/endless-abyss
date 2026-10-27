import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CloudSync,
  RevisionConflict,
  payloadFor,
  fingerprint,
  decodeRecord,
  type CloudPort,
  type CloudRecord,
} from "../src/cloud-sync";
import { fresh, parseSave } from "../src/game";
function fixture() {
  let clock = 100000,
    remote: CloudRecord | null = null,
    reads = 0,
    writes = 0,
    fail = false;
  const port: CloudPort = {
    read: async () => {
      reads++;
      if (fail) throw Error("unavailable");
      return remote ? structuredClone(remote) : null;
    },
    write: async (payload, expected) => {
      if (fail) throw Error("unavailable");
      if ((remote?.revision ?? null) !== expected)
        throw new RevisionConflict(remote);
      writes++;
      remote = { revision: (expected ?? 0) + 1, payload, updatedAt: clock };
      return remote;
    },
  };
  let local = fresh();
  const c = new CloudSync(
    () => local,
    (s) => {
      local = s;
    },
    () => {},
    () => clock,
  );
  return {
    c,
    port,
    get local() {
      return local;
    },
    setLocal(s: ReturnType<typeof fresh>) {
      local = s;
    },
    get remote() {
      return remote;
    },
    setRemote(r: CloudRecord | null) {
      remote = r;
    },
    get writes() {
      return writes;
    },
    get reads() {
      return reads;
    },
    advance() {
      clock += 60000;
    },
    fail(v: boolean) {
      fail = v;
    },
  };
}
test("first login never writes before explicit choice, even empty cloud; changes-only and throttle", async () => {
  const f = fixture();
  await f.c.connect(f.port);
  assert.equal(f.writes, 0);
  assert.ok(f.c.view.choice);
  await f.c.sync(true);
  assert.equal(f.writes, 0);
  await f.c.choose("local");
  assert.equal(f.writes, 1);
  f.local.savedAt++;
  await f.c.sync();
  assert.equal(f.writes, 1);
  assert.equal(f.reads, 1);
  f.local.gold++;
  await f.c.sync(true);
  assert.equal(f.writes, 1);
  f.advance();
  await f.c.sync();
  assert.equal(f.writes, 2);
});
test("two devices conflict instead of overwriting, auto stops, explicit cloud choice restores other device", async () => {
  const f = fixture();
  await f.c.connect(f.port);
  await f.c.choose("local");
  const other = structuredClone(f.local);
  other.level = 5;
  f.setRemote({ revision: 2, payload: payloadFor(other), updatedAt: 200000 });
  f.local.gold = 99;
  f.advance();
  await f.c.sync();
  assert.match(f.c.view.phase, /版本衝突/);
  const count = f.writes;
  await f.c.sync();
  assert.equal(f.writes, count);
  await f.c.choose("cloud");
  assert.equal(f.local.level, 5);
  assert.equal(f.local.gold, other.gold);
});
test("cloud load rechecks stale revision and prompts again; sign-out never applies in-flight read", async () => {
  const f = fixture();
  f.setRemote({ revision: 1, payload: payloadFor(f.local), updatedAt: 1 });
  await f.c.connect(f.port);
  f.setRemote({
    revision: 2,
    payload: payloadFor({ ...f.local, level: 6 }),
    updatedAt: 2,
  });
  await f.c.choose("cloud");
  assert.equal(f.local.level, 1);
  assert.equal(f.c.view.choice?.remote?.revision, 2);
  let resolve!: (v: CloudRecord | null) => void;
  const connecting = f.c.connect({
    read: () => new Promise((r) => (resolve = r)),
    write: f.port.write,
  });
  f.c.disconnect();
  resolve(f.remote);
  await connecting;
  assert.equal(f.c.view.phase, "未登入 · 本機遊玩");
});
test("offline errors keep local, recovery uploads dirty data; import changes cannot be silently ignored", async () => {
  const f = fixture();
  await f.c.connect(f.port);
  await f.c.choose("local");
  f.advance();
  f.fail(true);
  f.local.gold = 77;
  await f.c.sync();
  assert.equal(f.local.gold, 77);
  assert.equal(f.writes, 1);
  f.fail(false);
  f.advance();
  await f.c.sync();
  assert.equal(f.writes, 2);
  assert.equal(parseSave(f.remote!.payload).gold, 77);
  f.advance();
  f.setLocal({ ...f.local, level: 10 });
  await f.c.sync();
  assert.equal(parseSave(f.remote!.payload).level, 10);
});
test("invalid cloud and oversize multibyte payload are refused; timestamps do not count as progression changes", () => {
  const s = fresh();
  assert.equal(
    fingerprint(s),
    fingerprint({ ...s, savedAt: s.savedAt + 5000 }),
  );
  assert.throws(() =>
    decodeRecord({ revision: 0, payload: "{}", updatedAt: 0 }),
  );
  assert.throws(() =>
    decodeRecord({ revision: 1, payload: '{"version":99}', updatedAt: 0 }),
  );
  s.bag = Array.from({ length: 2000 }, (_, i) => ({
    id: String(i),
    name: "深".repeat(200),
    slot: "武器",
    quality: 0,
    stats: { hp: 0, atk: 1, def: 0, crit: 0, critDmg: 0 },
    affixes: ["猛攻"],
    level: 1,
  }));
  assert.throws(() => payloadFor(s), /save-too-large/);
});
test("failed local backup prevents cloud selection from changing baseline", async () => {
  const s = fresh();
  const c = new CloudSync(
    () => s,
    () => {
      throw Error("quota");
    },
    () => {},
  );
  await c.connect({
    read: async () => ({
      revision: 1,
      payload: payloadFor({ ...s, level: 8 }),
      updatedAt: 1,
    }),
    write: async () => {
      throw Error("unexpected");
    },
  });
  await c.choose("cloud");
  assert.equal(s.level, 1);
  assert.ok(c.view.choice);
  assert.match(c.view.phase, /失敗/);
});
test("progress changed during an upload remains dirty for the next upload", async () => {
  let local = fresh(),
    clock = 100000,
    release!: (r: CloudRecord) => void;
  let writes = 0;
  const c = new CloudSync(
    () => local,
    (s) => (local = s),
    () => {},
    () => clock,
  );
  const port: CloudPort = {
    read: async () => null,
    write: async (payload) => {
      writes++;
      if (writes === 1) return new Promise((r) => (release = r));
      return { revision: 2, payload, updatedAt: clock };
    },
  };
  await c.connect(port);
  const first = c.choose("local");
  const snapshot = payloadFor(local);
  local.gold = 15;
  release({ revision: 1, payload: snapshot, updatedAt: clock });
  await first;
  clock += 60000;
  await c.sync();
  assert.equal(writes, 2);
});
test("initial read failure cannot upload blindly; manual retry asks again, and logout ignores late upload response", async () => {
  const f = fixture();
  f.fail(true);
  await f.c.connect(f.port);
  await f.c.sync();
  assert.equal(f.writes, 0);
  f.fail(false);
  await f.c.sync(true);
  assert.ok(f.c.view.choice);
  let release!: (r: CloudRecord) => void;
  const c = new CloudSync(
    () => f.local,
    () => {},
    () => {},
  );
  await c.connect({
    read: async () => null,
    write: async () => new Promise((r) => (release = r)),
  });
  const writing = c.choose("local");
  c.disconnect();
  release({ revision: 1, payload: payloadFor(f.local), updatedAt: 1 });
  await writing;
  assert.equal(c.view.phase, "未登入 · 本機遊玩");
});
test("choosing identical local/cloud progress checks revision without writing duplicates", async () => {
  const f = fixture();
  f.setRemote({
    revision: 4,
    payload: payloadFor({ ...f.local, savedAt: f.local.savedAt - 5000 }),
    updatedAt: 1,
  });
  await f.c.connect(f.port);
  await f.c.choose("local");
  assert.equal(f.writes, 0);
  assert.equal(f.reads, 2);
  assert.match(f.c.view.phase, /已是最新/);
});
