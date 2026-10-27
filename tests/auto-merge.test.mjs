import { test } from "node:test";
import assert from "node:assert/strict";
import { check } from "../scripts/auto-merge.mjs";
function fixture(change = () => {}) {
  const event = {
    workflow_run: {
      event: "pull_request",
      conclusion: "success",
      repository: { full_name: "a/b" },
      workflow_id: 1,
      pull_requests: [{ number: 2 }],
      head_sha: "abc",
    },
  };
  const pr = {
    state: "open",
    draft: false,
    base: { ref: "main", sha: "base" },
    head: { sha: "abc", repo: { full_name: "a/b" } },
    user: { login: "trusted" },
    changed_files: 1,
    mergeable_state: "clean",
  };
  const rule = {
    requiresStatusChecks: true,
    requiresStrictStatusChecks: true,
    isAdminEnforced: true,
    requiredStatusCheckContexts: ["Required validation"],
  };
  const checks = {
    total_count: 1,
    check_runs: [
      {
        name: "Required validation",
        status: "completed",
        conclusion: "success",
        app: { slug: "github-actions" },
      },
    ],
  };
  const data = {
    event,
    pr,
    rule,
    checks,
    permission: "write",
    files: [{ filename: "src/ui-copy.json", status: "modified", sha: "blob" }],
    auto: true,
    merges: [],
  };
  change(data);
  const api = async (path, method, body) => {
    if (path.endsWith("/merge")) {
      data.merges.push(body);
      return { merged: true, sha: "merged" };
    }
    if (path === "/graphql")
      return {
        data: { repository: { ref: { branchProtectionRule: data.rule } } },
      };
    if (path.endsWith("/actions/workflows/1"))
      return { path: ".github/workflows/pr-validation.yml" };
    if (path.endsWith("/permission")) return { permission: data.permission };
    if (path.includes("/files?")) return data.files;
    if (path.includes("/git/blobs/"))
      return {
        encoding: "base64",
        content: Buffer.from('{"tagline":"更新","intro":"冒險"}').toString(
          "base64",
        ),
      };
    if (path.includes("/check-runs?")) return data.checks;
    if (path.endsWith("/status")) return { total_count: 0, statuses: [] };
    if (path === "/repos/a/b") return { allow_auto_merge: data.auto };
    if (path.endsWith("/pulls/2")) return data.pr;
    throw Error(path);
  };
  return { data, run: () => check(data.event, "a/b", api) };
}
test("verified low risk PR merges only exact checked head SHA", async () => {
  const f = fixture();
  await f.run();
  assert.deepEqual(f.data.merges, [{ sha: "abc", merge_method: "squash" }]);
});
test("forks, stale runs, untrusted authors, risky files and incomplete checks fail closed", async () => {
  const scenarios = [
    (d) => (d.pr.head.repo.full_name = "fork/b"),
    (d) => (d.event.workflow_run.head_sha = "stale"),
    (d) => (d.permission = "read"),
    (d) => (d.files[0].filename = "src/game.ts"),
    (d) => (d.checks.check_runs[0].conclusion = "skipped"),
    (d) => (d.checks.total_count = 101),
    (d) => (d.rule = null),
    (d) => (d.rule.isAdminEnforced = false),
    (d) => (d.rule.requiresStrictStatusChecks = false),
    (d) => (d.rule.requiredStatusCheckContexts = []),
    (d) => (d.auto = false),
    (d) => (d.pr.mergeable_state = "blocked"),
    (d) => (d.pr.draft = true),
  ];
  for (const change of scenarios) {
    const f = fixture(change);
    await assert.rejects(f.run);
    assert.equal(f.data.merges.length, 0);
  }
});
