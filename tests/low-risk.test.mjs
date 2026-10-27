import { test } from "node:test";
import assert from "node:assert/strict";
import { validateFile, validateChanges } from "../scripts/low-risk.mjs";
test("only two explicit modified files can qualify", () => {
  validateChanges([{ filename: "src/ui-copy.json", status: "modified" }]);
  for (const filename of [
    "src/main.ts",
    "src/game.ts",
    "src/style.css",
    ".github/workflows/safe-auto-merge.yml",
    "scripts/low-risk.mjs",
    "package.json",
    "src/../src/ui-copy.json",
  ])
    assert.throws(() => validateChanges([{ filename, status: "modified" }]));
  for (const status of ["added", "renamed", "removed"])
    assert.throws(() =>
      validateChanges([{ filename: "src/cosmetic.css", status }]),
    );
  assert.throws(() =>
    validateChanges([
      {
        filename: "src/cosmetic.css",
        status: "modified",
        previous_filename: "src/game.ts",
      },
    ]),
  );
});
test("copy schema excludes markup, hidden controls and extra fields", () => {
  validateFile(
    "src/ui-copy.json",
    JSON.stringify({ tagline: "新的冒險", intro: "深入深淵" }),
  );
  for (const v of [
    { tagline: "<img>", intro: "a" },
    { tagline: "a", intro: "b", autoSell: 2 },
    { tagline: "a", intro: "\u202e" },
  ])
    assert.throws(() => validateFile("src/ui-copy.json", JSON.stringify(v)));
});
test("CSS cannot load URLs, hide controls, inject selectors or change layout", () => {
  validateFile(
    "src/cosmetic.css",
    ".sigil {color:#aabbcc;} .brand small {color:#123456;}",
  );
  for (const css of [
    '@import "https://evil.test";',
    ".sigil{display:none}",
    "#import{color:#ffffff}",
    ".sigil{color:var(--x)}",
    ".sigil{color:#ffffff;background:url(x)}",
    ".sigil\\20{color:#ffffff}",
    ".sigil{color:#ffffff}/*x*/",
  ])
    assert.throws(() => validateFile("src/cosmetic.css", css));
});
