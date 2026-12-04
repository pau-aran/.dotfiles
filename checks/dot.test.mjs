// dot link / dot doctor against a throwaway repo and $HOME.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

const repoRoot = join(import.meta.dirname, "..");

function run(command, args, options) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  assert.equal(result.error, undefined);
  return result;
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "dot-test-"));
  const repo = join(root, "repo");
  const home = join(root, "home");
  mkdirSync(home);
  write(join(repo, ".gitignore"), "home/.pi/agent/settings.json\nnode_modules/\n");
  copyFileSync(join(repoRoot, "dot"), join(repo, "dot"));
  write(join(repo, "home/.pi/agent/AGENTS.md"), "rules\n");
  write(join(repo, "home/.config/x/ñ file.txt"), "unicode and a space\n");
  write(join(repo, "home/.pi/agent/settings.json"), "{}\n");
  write(join(repo, "home/.pi/node_modules/pkg/index.js"), "\n");
  run("git", ["init", "-q"], { cwd: repo });
  run("git", ["add", "-A"], { cwd: repo });
  const env = { ...process.env, HOME: home };
  const dot = (...args) => run("bash", [join(repo, "dot"), ...args], { cwd: root, env });
  return { repo, home, dot };
}

test("dot link links every git-tracked file under home/, and nothing git ignores", () => {
  const { repo, home, dot } = fixture();
  assert.equal(dot("link").status, 0);
  for (const rel of [".pi/agent/AGENTS.md", ".config/x/ñ file.txt"]) {
    assert.equal(readlinkSync(join(home, rel)), join(repo, "home", rel), rel);
  }
  for (const rel of [".pi/agent/settings.json", ".pi/node_modules/pkg/index.js"]) {
    assert.equal(existsSync(join(home, rel)), false, `${rel} is ignored and must stay unlinked`);
  }
  assert.doesNotMatch(dot("doctor").stdout, /not linked/);
});

test("dot link backs up an existing file and is idempotent", () => {
  const { home, dot } = fixture();
  write(join(home, ".pi/agent/AGENTS.md"), "machine copy\n");
  const first = dot("link");
  assert.match(first.stdout, /backed up/);
  assert.ok(lstatSync(join(home, ".pi/agent/AGENTS.md")).isSymbolicLink());
  const second = dot("link");
  assert.equal(second.status, 0);
  assert.equal(second.stdout, "", "a second link run has nothing to do");
});

test("dot doctor names files that are not linked", () => {
  const { dot } = fixture();
  const result = dot("doctor");
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /not linked: ~\/\.config\/x\/ñ file\.txt/);
});

test("every file tracked under home/ in this repo links into $HOME", () => {
  const home = mkdtempSync(join(tmpdir(), "dot-home-"));
  const env = { ...process.env, HOME: home };
  assert.equal(run("bash", [join(repoRoot, "dot"), "link"], { env }).status, 0);
  const doctor = run("bash", [join(repoRoot, "dot"), "doctor"], { env });
  assert.doesNotMatch(doctor.stdout, /not linked/);
  assert.ok(readFileSync(join(home, ".pi/agent/AGENTS.md"), "utf8").length > 0);
});
