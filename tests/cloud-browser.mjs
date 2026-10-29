import {openTab,blockProduction} from "./navigation.mjs";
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
export function startFirebase(changed){const user={uid:'test-owner',email:'owner@example.test',displayName:'測試冒險者',emailVerified:true,isAnonymous:false,providerData:[{providerId:'google.com'}]};let current=null;
 async function request(method,body){const r=await fetch('/__cloud_test',{method,body:body?JSON.stringify(body):undefined});const v=await r.json();if(r.status===409)throw new RevisionConflict(v);if(!r.ok)throw Object.assign(new Error('unavailable'),{code:'unavailable'});return v}
 return {
 register:async(email,password,name)=>{user.email=email;user.displayName=name;user.emailVerified=false;user.providerData=[{providerId:'password'}];current=user;changed(user)},
 emailLogin:async()=>{current=user;changed(user)},verifyEmail:async()=>{sessionStorage.setItem('verification-sent','1')},refresh:async()=>{user.emailVerified=true;changed(user)},
 resetEmail:async()=>{},rename:async name=>{user.displayName=name;changed(user)},
 linkPassword:async()=>{user.providerData.push({providerId:'password'});sessionStorage.setItem('password-linked','1');changed(user)},
 linkGoogle:async()=>{if(sessionStorage.getItem('credential-collision'))throw {code:'auth/credential-already-in-use'};user.providerData.push({providerId:'google.com'});sessionStorage.setItem('google-linked','1');changed(user)},
 ready:async()=>{},observe:()=>queueMicrotask(()=>changed(null)),current:()=>current,redirectResult:async()=>{},login:async()=>{if(sessionStorage.getItem('popup-blocked'))throw {code:'auth/popup-blocked'};current=user;changed(user)},logout:async()=>{current=null;changed(null)},redirect:async()=>{sessionStorage.setItem('redirect-attempt','1')},port:()=>({read:()=>request('GET'),write:(payload,expected)=>request('POST',{payload,expected})})}}
`;
async function pageFor(options = {}) {
  const c = await browser.newContext(options);
  await blockProduction(c);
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
    .waitFor({state:"attached"});
  await p.locator("#pause").click();
  await openTab(p,"settings");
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
  await phone.p.waitForFunction(()=>/請選擇|安全續接/.test(document.querySelector('#cloud-status').textContent));
  assert.equal(remote.revision, 1);
  if(await phone.p.locator('#cloud-choice').isVisible()){
    await phone.p.locator("#keep-cloud").click();await status(phone.p,"已載入");
  }else{
    await status(phone.p,"安全續接");
    const equal=await phone.p.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));
    assert.deepEqual({...equal,savedAt:0},{...JSON.parse(remote.payload),savedAt:0});
  }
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
  await desktop.c.close();
  await phone.c.close();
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
  await blocked.c.close();
  const linked = await pageFor({ ...devices["Pixel 7"] });
  await linked.p.locator("#cloud-login").click();
  await status(linked.p, "請選擇");
  await linked.p.locator("#keep-cloud").click();
  await status(linked.p, "已載入");
  const linkUid = await linked.p.locator("#account-uid").textContent();
  await linked.p.locator("#password-link summary").click();
  const linkForm = linked.p.locator("#link-password");
  await linkForm.locator("[name=password]").fill("Fixture-link-123!");
  await linkForm.locator("[name=confirm]").fill("Fixture-link-123!");
  linked.p.removeAllListeners("dialog");
  linked.p.once("dialog", (d) => d.dismiss());
  await linkForm.locator("button").click();
  assert.equal(
    await linked.p.evaluate(() => sessionStorage.getItem("password-linked")),
    null,
  );
  linked.p.on("dialog", (d) => d.accept());
  await linkForm.locator("[name=password]").fill("Fixture-link-123!");
  await linkForm.locator("[name=confirm]").fill("Fixture-link-123!");
  await linkForm.locator("button").click();
  await linked.p
    .locator("#account-message")
    .getByText("密碼登入已連結", { exact: false })
    .waitFor();
  assert.equal(await linked.p.locator("#account-uid").textContent(), linkUid);
  assert.equal(await linked.p.locator("#cloud-choice").isHidden(), true);
  assert.equal(
    await linked.p.evaluate(() =>
      Object.values(localStorage).some((v) => v.includes("Fixture-link-123!")),
    ),
    false,
  );
  await linked.c.close();
  const registered = await pageFor({ ...devices["Pixel 7"] });
  const oldRevision = remote.revision;
  await registered.p.locator("#account-guest details summary").click();
  const registerForm = registered.p.locator("#email-register");
  await registerForm.locator("[name=nickname]").fill("註冊測試騎士");
  await registerForm.locator("[name=email]").fill("registered@example.test");
  await registerForm.locator("[name=password]").fill("Fixture-register-123!");
  await registerForm.locator("[name=confirm]").fill("Fixture-register-123!");
  await registerForm.locator("button").click();
  await registered.p
    .locator("#account-message")
    .getByText("驗證信已寄出", { exact: false })
    .waitFor();
  assert.equal(remote.revision, oldRevision);
  assert.equal(await registered.p.locator("#cloud-sync").isDisabled(), true);
  assert.equal(await registered.p.locator("#cloud-choice").isHidden(), true);
  await registered.p.locator("#check-verification").click();
  await status(registered.p, "請選擇");
  const registeredUid = await registered.p
    .locator("#account-uid")
    .textContent();
  await registered.p.evaluate(() =>
    sessionStorage.setItem("credential-collision", "1"),
  );
  await registered.p.locator("#link-google").click();
  await registered.p
    .locator("#account-message")
    .getByText("不會自動合併", { exact: false })
    .waitFor();
  assert.equal(
    await registered.p.locator("#account-uid").textContent(),
    registeredUid,
  );
  assert.equal(remote.revision, oldRevision);
  await registered.p.evaluate(() =>
    sessionStorage.removeItem("credential-collision"),
  );
  await registered.p.locator("#link-google").click();
  await registered.p
    .locator("#account-message")
    .getByText("Google 已連結", { exact: false })
    .waitFor();
  assert.equal(
    await registered.p.locator("#account-uid").textContent(),
    registeredUid,
  );
  assert.equal(remote.revision, oldRevision);
  assert.equal(await registered.p.locator("#cloud-choice").isVisible(), true);
  assert.deepEqual(linked.errors, []);
  assert.deepEqual(registered.errors, []);
  await registered.c.close();
  // Hidden settings must retain the same cloud controller, timer and conflict gate.
  const background = await pageFor({ ...devices["Pixel 7"] });
  await background.p.locator("#cloud-login").click();
  await background.p.locator("#keep-cloud").click();
  await status(background.p,"已載入");
  await importGold(background.p, 9981);
  await openTab(background.p,"inventory");
  const cloudNode = await background.p.locator("#cloud-account").getAttribute("data-inactive");
  assert.equal(cloudNode,"true");
  await background.p.clock.fastForward(61_000);
  await background.p.waitForFunction(()=>document.querySelector('#cloud-status').textContent.includes('同步完成'));
  assert.equal(JSON.parse(remote.payload).gold,9981);
  assert.ok((await background.p.locator('#cloud-summary').textContent()).includes('上次同步完成'));
  remote={...remote,revision:remote.revision+1,payload:JSON.stringify({...JSON.parse(remote.payload),gold:9983})};
  await openTab(background.p,"settings");
  await importGold(background.p, 9982);
  await openTab(background.p,"character");
  await background.p.clock.fastForward(61_000);
  await background.p.waitForFunction(()=>document.querySelector('#cloud-status').textContent.includes('版本衝突'));
  assert.equal(JSON.parse(remote.payload).gold,9983);
  assert.ok((await background.p.locator('#cloud-summary').textContent()).includes('版本衝突'));
  await background.p.locator('#cloud-summary').click();
  assert.equal(await background.p.locator('#cloud-choice').isVisible(),true);
  assert.equal(await background.p.locator('#keep-cloud').isVisible(),true);
  assert.deepEqual(background.errors,[]);
  await background.c.close();
  // V0.5.3: actual batch UI mutations participate in the same revision gate.
  const lootPage=await pageFor({viewport:{width:390,height:844}}),lp=lootPage.p;
  const seeded=await lp.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')));
  const gear=(id)=>({id,name:'雲端測試裝備',slot:'武器',quality:0,level:30,cycle:13,affixes:[],locked:false,stats:{hp:10,atk:20,def:2,crit:0,critDmg:0}});
  seeded.bag=[gear('cloud-sale-a'),gear('cloud-sale-b')];seeded.stash=[{...gear('cloud-stash'),quality:4,locked:true}];seeded.gear={武器:gear('cloud-forge-gear')};seeded.gold=10000;seeded.forge={武器:2};seeded.lootPolicy='smart';seeded.cleanup={mode:'low',highQuality:true};seeded.savedAt=Date.now();
  await lp.locator('#save-file').setInputFiles({name:'inventory.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(seeded))});
  await lp.getByText('匯入成功。',{exact:false}).waitFor();await lp.locator('#cloud-login').click();await status(lp,'請選擇');await openTab(lp,'forge');assert.equal(await lp.locator('#forge-upgrade').isDisabled(),true);assert.equal((await lp.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')))).forge.武器,2);await openTab(lp,'character');await lp.locator('#growth-menu summary').click();assert.equal(await lp.locator('[data-talent=edge]').isDisabled(),true);await openTab(lp,'settings');await lp.locator('#keep-local').click();await status(lp,'同步完成');await openTab(lp,'character');assert.equal(await lp.locator('[data-talent=edge]').isDisabled(),false,'paused character controls unlock immediately after cloud choice');
  await lp.clock.fastForward(16000);await openTab(lp,'inventory');await lp.locator('#batch-mode').click();await lp.locator('[data-item="cloud-sale-a"]').click();await lp.locator('#sell-selected').click();
  await openTab(lp,'settings');await lp.locator('#cloud-sync').click();await status(lp,'同步完成');assert.ok(!JSON.parse(remote.payload).bag.some(i=>i.id==='cloud-sale-a'));assert.equal(JSON.parse(remote.payload).stash[0].id,'cloud-stash');assert.deepEqual(JSON.parse(remote.payload).cleanup,seeded.cleanup);
  await openTab(lp,'forge');await lp.locator('#forge-upgrade').click();assert.equal((await lp.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')))).forge.武器,3);
  await openTab(lp,'inventory');await lp.locator('#undo-sale').click();await lp.clock.fastForward(16000);await openTab(lp,'settings');await lp.locator('#cloud-sync').click();await status(lp,'同步完成');assert.ok(JSON.parse(remote.payload).bag.some(i=>i.id==='cloud-sale-a'));assert.equal(JSON.parse(remote.payload).forge.武器,3);
  const forgeOther=await pageFor({viewport:{width:1440,height:1000}});await forgeOther.p.locator('#cloud-login').click();await status(forgeOther.p,'請選擇');await forgeOther.p.locator('#keep-cloud').click();await status(forgeOther.p,'已載入');await openTab(forgeOther.p,'forge');assert.equal((await forgeOther.p.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')))).forge.武器,3);assert.deepEqual(forgeOther.errors,[]);await forgeOther.c.close();
  unavailable=true;await openTab(lp,'forge');await lp.locator('#forge-upgrade').click();assert.equal((await lp.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')))).forge.武器,4);await lp.clock.fastForward(16000);await openTab(lp,'settings');await lp.locator('#cloud-sync').click();await status(lp,'同步失敗');assert.equal(JSON.parse(remote.payload).forge.武器,3);unavailable=false;await lp.locator('#cloud-sync').click();await status(lp,'同步完成');assert.equal(JSON.parse(remote.payload).forge.武器,4);
  await openTab(lp,'inventory');await lp.locator('[data-item="cloud-sale-b"]').click();await lp.locator('#sell-selected').click();
  remote={...remote,revision:remote.revision+1,payload:JSON.stringify({...JSON.parse(remote.payload),gold:123987})};
  await lp.clock.fastForward(16000);await openTab(lp,'settings');await lp.locator('#cloud-sync').click();await status(lp,'版本衝突');await openTab(lp,'inventory');
  const beforeUndo=await lp.evaluate(()=>localStorage.getItem('endless-abyss-v1'));await lp.locator('#undo-sale').click();assert.ok((await lp.locator('#inventory-message').textContent()).includes('雲端待選擇'));
  assert.equal(await lp.evaluate(()=>localStorage.getItem('endless-abyss-v1')),beforeUndo);assert.equal(JSON.parse(remote.payload).gold,123987);assert.ok((await lp.locator('#confirm-sale').textContent()).includes('僅本機'));await lp.locator('#cancel-sale').click();await openTab(lp,'forge');assert.equal(await lp.locator('#forge-upgrade').isDisabled(),true);assert.equal((await lp.evaluate(()=>JSON.parse(localStorage.getItem('endless-abyss-v1')))).forge.武器,4);assert.deepEqual(lootPage.errors,[]);await lootPage.c.close();
  console.log(
    "PASS desktop + Android Chrome emulation: explicit first choice, cross-device load, conflict, backup, offline recovery, logout, popup-blocked fallback, email verification gate, explicit provider linking/cancellation; V0.5.3 batch sale/undo sync; V0.6 forge cross-device persistence, offline recovery, first-choice/conflict purchase gate (Firebase transport mocked)",
  );
} finally {
  await browser.close();
  server?.kill();
}
