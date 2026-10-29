import {openTab,blockProduction} from "./navigation.mjs";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
// Real Firebase Authentication SDK + local Auth Emulator. No real accounts, email delivery or Firestore.
import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
const base =
  process.env.ACCOUNT_TEST_URL || "http://127.0.0.1:4187/endless-abyss/";
const server = process.env.ACCOUNT_TEST_URL
  ? null
  : spawn(
      process.execPath,
      [
        "node_modules/vite/bin/vite.js",
        "--host",
        "127.0.0.1",
        "--port",
        "4187",
        "--strictPort",
      ],
      {
        env: { ...process.env, VITE_FIREBASE_EMULATORS: "true" },
        stdio: "ignore",
      },
    );
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await delay(100);
  }
  if (!ready) throw Error("Account test Vite server unavailable");
} catch (e) {
  server?.kill();
  throw e;
}

const password = "Test-only-Abyss-123!",
  nextPassword = "Reset-only-Abyss-456!";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox"],
});
async function oob(email, mode) {
  const r = await fetch(
    "http://127.0.0.1:9099/emulator/v1/projects/demo-endless-abyss/oobCodes",
  );
  assert.equal(r.ok, true);
  const codes = (await r.json()).oobCodes;
  const code = codes
    .filter(
      (c) =>
        c.email === email &&
        new URL(c.oobLink).searchParams.get("mode") === mode,
    )
    .at(-1);
  assert.ok(code, "Emulator OOB code exists");
  return code.oobCode;
}
async function noPasswordStorage(page) {
  assert.equal(
    await page.evaluate(
      (secrets) =>
        Object.values(localStorage).some((v) =>
          secrets.some((s) => v.includes(s)),
        ),
      [password, nextPassword],
    ),
    false,
  );
}
try {
  for (const device of ["desktop", "android"]) {
    const context = await browser.newContext(
      device === "android"
        ? { ...devices["Pixel 7"] }
        : { viewport: { width: 1440, height: 1000 } },
    );
    await blockProduction(context);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    assert.equal(
      await page.evaluate(async () => {
        const m = await import("/endless-abyss/src/firebase.ts");
        return m.firebaseConfig.projectId;
      }),
      "demo-endless-abyss",
    );
    await page
      .locator("#email-register fieldset")
      .waitFor({ state: "attached" });
    await page.locator("#pause").click();
    await openTab(page,"settings");
    const email = `abyss-${device}-${Date.now()}@example.test`,
      name = `深淵${device === "android" ? "手機" : "桌機"}騎士`;
    await page.locator("#account-guest details summary").click();
    const form = page.locator("#email-register");
    await form.locator("[name=nickname]").fill(name);
    await form.locator("[name=email]").fill(email);
    await form.locator("[name=password]").fill(password);
    await form.locator("[name=confirm]").fill(password);
    await form.getByRole("button", { name: "註冊帳號", exact: true }).click();
    await page
      .locator("#account-message")
      .getByText("驗證信已寄出", { exact: false })
      .waitFor();
    assert.equal(await page.locator("#cloud-choice").isHidden(), true);
    assert.equal(await page.locator("#cloud-sync").isDisabled(), true);
    assert.equal(await form.locator("[name=password]").inputValue(), "");
    await noPasswordStorage(page);
    await page.locator("#send-verification").click();
    await page.waitForFunction(
      () => !document.querySelector("#send-verification").disabled,
    );
    const uid = await page.locator("#account-uid").innerText();
    assert.ok(uid.length > 8);
    const verify = await oob(email, "verifyEmail");
    await page.goto(
      base + "?mode=verifyEmail&oobCode=" + encodeURIComponent(verify),
    );
    await page.locator("#account-action").waitFor({state:"visible"});
    assert.equal(new URL(page.url()).searchParams.has("oobCode"), false);
    await page.locator("#action-verify").click();
    await page
      .locator("#account-message")
      .getByText("電子郵件驗證完成", { exact: false })
      .waitFor();
    assert.equal(await page.locator("#account-uid").innerText(), uid);
    await page.locator("#cloud-logout").click();
    await page.locator("#email-forgot [name=email]").fill(email);
    await page.locator("#email-forgot button").click();
    await page
      .locator("#account-message")
      .getByText("將收到重設密碼信", { exact: false })
      .waitFor();
    const reset = await oob(email, "resetPassword");
    await page.goto(
      base + "?mode=resetPassword&oobCode=" + encodeURIComponent(reset),
    );
    await page.locator("#action-reset").waitFor();
    await page.locator("#action-reset [name=password]").fill(nextPassword);
    await page.locator("#action-reset [name=confirm]").fill(nextPassword);
    await page.locator("#action-reset button").click();
    await page
      .locator("#account-message")
      .getByText("密碼重設成功", { exact: false })
      .waitFor();
    await page.locator("#email-login [name=email]").fill(email);
    await page.locator("#email-login [name=password]").fill(password);
    await page.locator("#email-login button").click();
    await page
      .locator("#account-message")
      .getByText("登入資料不正確", { exact: false })
      .waitFor();
    assert.equal(
      await page.locator("#email-login [name=password]").inputValue(),
      "",
    );
    await page.locator("#email-login [name=email]").fill(email);
    await page.locator("#email-login [name=password]").fill(nextPassword);
    await page.locator("#email-login button").click();
    await page
      .locator("#cloud-user")
      .getByText(name, { exact: false })
      .waitFor();
    assert.equal(await page.locator("#account-uid").innerText(), uid);
    await page.reload();
    await page
      .locator("#cloud-user")
      .getByText(name, { exact: false })
      .waitFor();
    await noPasswordStorage(page);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    const other = await browser.newContext({ ...devices["Pixel 7"] }),
      second = await other.newPage();
    await blockProduction(other);
    await second.goto(base);
    await openTab(second,"settings");
    await second.locator("#email-login [name=email]").fill(email);
    await second.locator("#email-login [name=password]").fill(nextPassword);
    await second.locator("#email-login button").click();
    await second
      .locator("#cloud-user")
      .getByText(name, { exact: false })
      .waitFor();
    assert.equal(await second.locator("#account-uid").innerText(), uid);
    await noPasswordStorage(second);
    assert.deepEqual(errors, []);
    console.log(
      `${device}: actual Auth Emulator SDK registration/nickname, verification, reset, persistence, two-context same UID, password storage checks PASS`,
    );
    await other.close();
    await context.close();
  }
} finally {
  await browser.close();
  server?.kill();
}
