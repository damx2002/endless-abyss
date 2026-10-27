// This policy must execute from the trusted default branch, never from a PR checkout.
export const allowedPaths = ["src/ui-copy.json", "src/cosmetic.css"];
export function validateFile(path, text) {
  if (Buffer.byteLength(text) > 4096) throw Error("File too large");
  if (path === "src/ui-copy.json") {
    const v = JSON.parse(text);
    if (
      !v ||
      Array.isArray(v) ||
      Object.keys(v).sort().join(",") !== "intro,tagline"
    )
      throw Error("Unexpected copy keys");
    for (const x of Object.values(v))
      if (
        typeof x !== "string" ||
        !x.trim() ||
        x.length > 120 ||
        /[<>\p{C}]/u.test(x)
      )
        throw Error("Unsafe copy");
  } else if (path === "src/cosmetic.css") {
    // Intentionally tiny grammar: no URLs, imports, escapes, comments, layout or controls.
    let rest = text.trim(),
      count = 0;
    while (rest) {
      const m = /^(\.sigil|\.brand small)\s*\{([^{}]*)\}/.exec(rest);
      if (!m) throw Error("Only decorative selectors allowed");
      const declarations = m[2]
        .split(";")
        .map((x) => x.trim())
        .filter(Boolean);
      if (!declarations.length) throw Error("Empty rule");
      for (const d of declarations)
        if (!/^color\s*:\s*#[0-9a-fA-F]{6}$/.test(d))
          throw Error("Only literal hex colors allowed");
      rest = rest.slice(m[0].length).trim();
      count++;
    }
    if (!count) throw Error("Missing CSS rule");
  } else throw Error("Path outside allowlist");
}
export function validateChanges(files) {
  if (!files.length || files.length > allowedPaths.length)
    throw Error("Unexpected change count");
  for (const f of files)
    if (
      f.status !== "modified" ||
      !allowedPaths.includes(f.filename) ||
      f.previous_filename
    )
      throw Error("Not a low-risk modification");
}
