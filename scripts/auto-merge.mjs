import { validateChanges, validateFile } from "./low-risk.mjs";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const token = process.env.GH_TOKEN;
async function api(path, method = "GET", body) {
  const r = await fetch("https://api.github.com" + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw Error(`${method} ${path}: ${r.status}`);
  return r.status === 204 ? {} : r.json();
}
export async function check(event, repo, api) {
  const [owner, name] = repo.split("/");
  const run = event.workflow_run;
  if (
    !run ||
    run.event !== "pull_request" ||
    run.conclusion !== "success" ||
    run.repository.full_name !== repo
  )
    throw Error("Not a trusted successful PR run");
  const workflow = await api(
    `/repos/${repo}/actions/workflows/${run.workflow_id}`,
  );
  if (workflow.path !== ".github/workflows/pr-validation.yml")
    throw Error("Wrong workflow");
  if (run.pull_requests.length !== 1) throw Error("Ambiguous PR");
  const number = run.pull_requests[0].number;
  const pr = await api(`/repos/${repo}/pulls/${number}`);
  const sha = pr.head.sha;
  if (
    pr.state !== "open" ||
    pr.draft ||
    pr.base.ref !== "main" ||
    pr.head.repo?.full_name !== repo ||
    run.head_sha !== sha
  )
    throw Error("Stale, fork, draft or closed PR");
  const permission = await api(
    `/repos/${repo}/collaborators/${encodeURIComponent(pr.user.login)}/permission`,
  );
  if (!["admin", "maintain", "write"].includes(permission.permission))
    throw Error("Untrusted author");
  if (pr.changed_files > 2) throw Error("Too many files");
  const files = await api(`/repos/${repo}/pulls/${number}/files?per_page=100`);
  if (files.length !== pr.changed_files) throw Error("Incomplete file list");
  validateChanges(files);
  for (const f of files) {
    const blob = await api(`/repos/${repo}/git/blobs/${f.sha}`);
    if (blob.encoding !== "base64") throw Error("Unknown encoding");
    validateFile(
      f.filename,
      Buffer.from(blob.content, "base64").toString("utf8"),
    );
  }
  const repository = await api(`/repos/${repo}`);
  if (!repository.allow_auto_merge)
    throw Error("Repository auto merge not enabled");
  const protection = await api("/graphql", "POST", {
    query:
      'query($owner:String!,$name:String!){repository(owner:$owner,name:$name){ref(qualifiedName:"refs/heads/main"){branchProtectionRule{requiresStatusChecks requiresStrictStatusChecks requiredStatusCheckContexts isAdminEnforced}}}}',
    variables: { owner, name },
  });
  const rule = protection.data?.repository?.ref?.branchProtectionRule;
  if (
    !rule?.requiresStatusChecks ||
    !rule.requiresStrictStatusChecks ||
    !rule.isAdminEnforced ||
    !rule.requiredStatusCheckContexts.includes("Required validation")
  )
    throw Error("Required branch protection missing or unreadable");
  const checks = await api(
    `/repos/${repo}/commits/${sha}/check-runs?per_page=100`,
  );
  if (
    checks.total_count !== checks.check_runs.length ||
    !checks.check_runs.length ||
    checks.check_runs.some(
      (c) => c.status !== "completed" || c.conclusion !== "success",
    )
  )
    throw Error("Checks incomplete or not successful");
  if (
    !checks.check_runs.some(
      (c) =>
        c.name === "Required validation" && c.app?.slug === "github-actions",
    )
  )
    throw Error("Required Actions check missing");
  const statuses = await api(`/repos/${repo}/commits/${sha}/status`);
  if (
    statuses.total_count > statuses.statuses.length ||
    statuses.statuses.some((s) => s.state !== "success")
  )
    throw Error("Commit statuses not successful");
  const latest = await api(`/repos/${repo}/pulls/${number}`);
  if (
    latest.head.sha !== sha ||
    latest.base.sha !== pr.base.sha ||
    latest.mergeable_state !== "clean"
  )
    throw Error("PR changed or protected merge requirements unmet");
  // Exact SHA and a non-admin GITHUB_TOKEN: never bypass branch protection.
  const merged = await api(`/repos/${repo}/pulls/${number}/merge`, "PUT", {
    sha,
    merge_method: "squash",
  });
  if (!merged.merged) throw Error("Merge refused");
  console.log(`Merged PR #${number}: ${merged.sha}`);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await check(
    JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")),
    process.env.GITHUB_REPOSITORY,
    api,
  );
}
