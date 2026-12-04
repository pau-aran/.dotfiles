// What may and may not be committed. Machine-local state stays on each machine.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import test from "node:test";
import { repoRoot, trackedFiles } from "./lib.mjs";

const machineLocal = [
  "home/.pi/agent/settings.json",
  "home/.pi/agent/models.json",
  "home/.pi/agent/auth.json",
  "home/.pi/agent/mcp-auth.json",
  "home/.pi/agent/sessions/session.jsonl",
  "home/.pi/agent/cache/x",
  "home/.pi/node_modules/x/index.js",
  "home/.bashrc.local",
  "home/.config/herdr/state.json",
  "backups/20260101-000000/.bashrc",
];

test("machine-local files are git-ignored", () => {
  for (const path of machineLocal) {
    const ignored = spawnSync("git", ["check-ignore", "-q", "--no-index", path], { cwd: repoRoot });
    assert.equal(ignored.status, 0, `${path} must be ignored: it is machine-local`);
  }
});

test("no machine-local file is tracked", () => {
  const names = new Set(["settings.json", "models.json", "auth.json", "mcp-auth.json", ".bashrc.local"]);
  const offenders = trackedFiles().filter((path) => names.has(basename(path)));
  assert.deepEqual(offenders, [], "machine-local files must not be committed");
});

test("skills live in home/.agents/skills, not home/.pi/agent/skills", () => {
  // home/.pi/agent/* is ignored, so a skill written there is silently never committed.
  assert.equal(existsSync(join(repoRoot, "home/.pi/agent/skills")), false,
    "move skills to home/.agents/skills/<name>/SKILL.md; pi reads them from ~/.agents/skills");
});

const secretPatterns = [
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["GitHub token", /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{30,}/],
  ["Anthropic/OpenAI key", /\bsk-(?:ant-)?[A-Za-z0-9_-]{30,}/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
];

function textFiles() {
  return trackedFiles()
    .filter((path) => !path.endsWith("package-lock.json"))
    .map((path) => [path, readFileSync(join(repoRoot, path), "utf8")])
    .filter(([, text]) => !text.includes("\0"));
}

test("no credential-shaped strings are tracked", () => {
  const findings = [];
  for (const [path, text] of textFiles()) {
    for (const [kind, pattern] of secretPatterns) {
      if (pattern.test(text)) findings.push(`${path}: ${kind}`);
    }
  }
  assert.deepEqual(findings, []);
});

// Work-specific hosts, accounts and client names cannot be listed here without committing them.
// List them one per line in an untracked denylist; the check is skipped where none exists (CI).
const denylistPath = process.env.DOTFILES_DENYLIST ?? join(homedir(), ".config/dotfiles/denylist");

test("no denylisted work names are tracked", { skip: !existsSync(denylistPath) && `no ${denylistPath}` }, () => {
  const terms = readFileSync(denylistPath, "utf8").split("\n").map((line) => line.trim().toLowerCase())
    .filter((line) => line && !line.startsWith("#"));
  const findings = [];
  for (const [path, text] of textFiles()) {
    const lower = text.toLowerCase();
    for (const term of terms) if (lower.includes(term)) findings.push(`${path}: ${term}`);
  }
  assert.deepEqual(findings, [], "move work-specific names to ~/.bashrc.local");
});
