import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox"],
});
await fs.mkdir(".local", { recursive: true });
try {
  for (const [name, viewport] of [
    ["mobile", { width: 390, height: 844 }],
    ["desktop", { width: 1440, height: 1000 }],
  ]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const responses = [];
    page.on("response", (r) => {
      if (r.status() >= 400) responses.push(`${r.status()} ${r.url()}`);
    });
    await page.goto("http://127.0.0.1:4173/endless-abyss/");
    await page.locator("canvas").waitFor();
    assert.equal(await page.title(), "無盡深淵 · The Endless Abyss");
    await page.waitForFunction(
      () => Number(document.querySelector("#kills").textContent) > 0,
      {},
      { timeout: 20000 },
    );
    await page.getByRole("button", { name: "暫停探索" }).click();
    const kills = await page.locator("#kills").textContent();
    await page.waitForTimeout(1800);
    assert.equal(await page.locator("#kills").textContent(), kills);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("endless-abyss-v1")),
    );
    // Seed deterministic loot and eight hours absence, then test UI, persistence and claim.
    await page.addInitScript((s) => {
      if (sessionStorage.getItem("test-seeded")) return;
      sessionStorage.setItem("test-seeded", "1");
      s.savedAt = Date.now() - 9 * 3600000;
      s.bag = [
        {
          id: "test-sword",
          slot: "武器",
          quality: 4,
          name: "測試長劍",
          stats: { hp: 20, atk: 50, def: 3, crit: 0.1, critDmg: 0.2 },
          affixes: ["猛攻"],
          level: 1,
        },
      ];
      localStorage.setItem("endless-abyss-v1", JSON.stringify(s));
    }, saved);
    await page.reload();
    await page.getByRole("button", { name: "繼續冒險", exact: true }).click();
    assert.ok((await page.locator("#gold").textContent()).length > 0);
    await page.getByRole("button", { name: "暫停探索" }).click();
    await page.locator('[data-item="test-sword"]').click();
    await page.getByRole("button", { name: "裝備", exact: true }).click();
    assert.ok(
      (await page.locator('[data-slot="武器"]').textContent()).includes(
        "測試長劍",
      ),
    );
    const atk = await page.locator("#stats").textContent();
    assert.ok(atk.includes("攻擊"));
    await page.reload();
    assert.ok(
      (await page.locator('[data-slot="武器"]').textContent()).includes(
        "測試長劍",
      ),
    );
    await page.locator("#quality").selectOption("4");
    assert.ok((await page.locator("#items .item:not(.q4)").count()) === 0);
    await page.locator("#sort").selectOption("level");
    await page.locator("#auto-sell").selectOption("2");
    await page.reload();
    assert.equal(await page.locator("#auto-sell").inputValue(), "2");
    const before = await page.evaluate(() =>
      localStorage.getItem("endless-abyss-v1"),
    );
    await page
      .locator("#save-file")
      .setInputFiles({
        name: "invalid.json",
        mimeType: "application/json",
        buffer: Buffer.from("{}"),
      });
    await page.getByText("匯入失敗：", { exact: false }).waitFor();
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("endless-abyss-v1")).autoSell,
      ),
      2,
    );
    const imported = JSON.parse(before);
    imported.gold = 98765;
    imported.savedAt = Date.now();
    page.once("dialog", (d) => d.dismiss());
    await page
      .locator("#save-file")
      .setInputFiles({
        name: "backup.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(imported)),
      });
    await page.waitForTimeout(200);
    assert.notEqual(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("endless-abyss-v1")).gold,
      ),
      98765,
    );
    page.once("dialog", (d) => d.accept());
    await page
      .locator("#save-file")
      .setInputFiles({
        name: "backup.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(imported)),
      });
    await page.getByText("匯入成功。", { exact: false }).waitFor();
    assert.ok(
      await page.evaluate(
        () => !!localStorage.getItem("endless-abyss-v1-before-import"),
      ),
    );
    const downloading = page.waitForEvent("download");
    await page.locator("#export").click();
    const download = await downloading;
    const exported = JSON.parse(
      await fs.readFile(await download.path(), "utf8"),
    );
    assert.equal(exported.version, 2);
    assert.equal(exported.autoSell, 2);
    await page.screenshot({ path: `.local/${name}.png`, fullPage: true });
    assert.deepEqual(errors, []);
    assert.deepEqual(responses, []);
    console.log(
      `${name}: rendered canvas, combat victory, pause, no overflow, offline claim, equip, reload persistence, zero browser errors PASS`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}
