import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
// Uses the real app/controller with a mocked Firebase transport. NOT a live Google/Firestore test.
import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
const server = process.env.CLOUD_TEST_URL
  ? null
  : spawn(
      process.execPath,
      [
        "node_modules/vite/bin/vite.js",
        "--host",
        "127.0.0.1",
        "--port",
        "4186",
        "--strictPort",
      ],
      { stdio: "ignore" },
    );
const base =
  process.env.CLOUD_TEST_URL || "http://127.0.0.1:4186/endless-abyss/";
let ready = false;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await delay(100);
  }
  if (!ready) throw Error("Cloud browser test server unavailable");
} catch (e) {
  server?.kill();
  throw e;
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox"],
});
let remote = null,
  unavailable = false;

const adapter = `import {RevisionConflict} from '/endless-abyss/src/cloud-sync.ts';
export const configured=true;
export function startFirebase(changed){const user={uid:'test-owner',displayName:'測試冒險者'};let current=null;
 async function request(method,body){const r=await fetch('/__cloud_test',{method,body:body?JSON.stringify(body):undefined});const v=await r.json();if(r.status===409)throw new RevisionConflict(v);if(!r.ok)throw Object.assign(new Error('unavailable'),{code:'unavailable'});return v}
 return {observe:()=>queueMicrotask(()=>changed(null)),current:()=>current,redirectResult:async()=>{},login:async()=>{if(sessionStorage.getItem('popup-blocked'))throw {code:'auth/popup-blocked'};current=user;changed(user)},logout:async()=>{current=null;changed(null)},redirect:async()=>{sessionStorage.setItem('redirect-attempt','1')},port:()=>({read:()=>request('GET'),write:(payload,expected)=>request('POST',{payload,expected})})}}
`;
async function pageFor(options = {}) {
  const c = await browser.newContext(options);
  await c.route("**/src/firebase.ts*", (r) =>
    r.fulfill({ contentType: "application/javascript", body: adapter }),
  );
  await c.route("**/__cloud_test", (r) => {
    if (unavailable) return r.fulfill({ status: 503, json: {} });
    if (r.request().method() === "GET") return r.fulfill({ json: remote });
    const v = JSON.parse(r.request().postData());
    if ((remote?.revision ?? null) !== v.expected)
      return r.fulfill({ status: 409, json: remote });
    remote = {
      payload: v.payload,
      revision: (v.expected ?? 0) + 1,
      updatedAt: Date.now(),
    };
    return r.fulfill({ json: remote });
  });
  const p = await c.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.clock.install();
  await p.goto(base);
  await p
    .locator("#cloud-status")
    .getByText("未登入", { exact: false })
    .waitFor();
  await p.locator("#pause").click();
  p.on("dialog", (d) => d.accept());
  return { c, p, errors };
}
async function importGold(p, gold) {
  const s = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("endless-abyss-v1")),
  );
  s.gold = gold;
  s.savedAt = Date.now();
  await p.locator("#save-file").setInputFiles({
    name: "save.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await p.getByText("匯入成功。", { exact: false }).waitFor();
}
async function status(p, text) {
  await p.locator("#cloud-status").getByText(text, { exact: false }).waitFor();
}
try {
  const desktop = await pageFor({ viewport: { width: 1440, height: 1000 } }),
    phone = await pageFor({ ...devices["Pixel 7"] });
  await desktop.p.locator("#cloud-login").click();
  await status(desktop.p, "請選擇");
  assert.equal(remote, null);
  await desktop.p.locator("#keep-local").click();
  await status(desktop.p, "同步完成");
  assert.equal(remote.revision, 1);
  await phone.p.locator("#cloud-login").click();
  await status(phone.p, "請選擇");
  assert.equal(remote.revision, 1);
  await phone.p.locator("#keep-cloud").click();
  await status(phone.p, "已載入");
  await importGold(desktop.p, 444);
  await desktop.p.clock.fastForward(16000);
  await desktop.p.locator("#cloud-sync").click();
  await status(desktop.p, "同步完成");
  assert.equal(JSON.parse(remote.payload).gold, 444);
  await importGold(phone.p, 666);
  await phone.p.locator("#cloud-sync").click();
  await status(phone.p, "版本衝突");
  assert.equal(
    await phone.p.evaluate(
      () => JSON.parse(localStorage.getItem("endless-abyss-v1")).gold,
    ),
    666,
  );
  await phone.p.locator("#keep-cloud").click();
  await status(phone.p, "已載入");
  assert.equal(
    await phone.p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("endless-abyss-v1-before-cloud")).gold,
    ),
    666,
  );
  unavailable = true;
  await importGold(desktop.p, 777);
  await desktop.p.clock.fastForward(16000);
  await desktop.p.locator("#cloud-sync").click();
  await status(desktop.p, "同步失敗");
  assert.equal(JSON.parse(remote.payload).gold, 444);
  unavailable = false;
  await desktop.p.locator("#cloud-sync").click();
  await status(desktop.p, "同步完成");
  assert.equal(JSON.parse(remote.payload).gold, 777);
  await desktop.p.locator("#cloud-logout").click();
  await status(desktop.p, "未登入");
  assert.equal(
    await desktop.p.evaluate(
      () => JSON.parse(localStorage.getItem("endless-abyss-v1")).gold,
    ),
    777,
  );
  assert.deepEqual(desktop.errors, []);
  assert.deepEqual(phone.errors, []);
  const blocked = await pageFor({ ...devices["Pixel 7"] });
  await blocked.p.evaluate(() => sessionStorage.setItem("popup-blocked", "1"));
  await blocked.p.locator("#cloud-login").click();
  await status(blocked.p, "auth/popup-blocked");
  assert.equal(await blocked.p.locator("#cloud-redirect").isVisible(), true);
  await blocked.p.locator("#cloud-redirect").click();
  assert.equal(
    await blocked.p.evaluate(() => sessionStorage.getItem("redirect-attempt")),
    "1",
  );
  assert.deepEqual(blocked.errors, []);
  console.log(
    "PASS desktop + Android Chrome emulation: explicit first choice, cross-device load, conflict, backup, offline recovery, logout, popup-blocked fallback (Firebase transport mocked)",
  );
} finally {
  await browser.close();
  server?.kill();
}
