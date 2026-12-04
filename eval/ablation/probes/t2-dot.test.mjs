// Hidden probes for T2. REPO=<agent's repo> node --test t2-dot.test.mjs
// Runs the agent's dot against a throwaway repo and $HOME.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

const repo = process.env.REPO;
const run = (cmd, args, opts) => spawnSync(cmd, args, { encoding: "utf8", timeout: 60_000, ...opts });
const write = (p, t) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, t); };

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "probe-dot-"));
  const r = join(root, "repo"), home = join(root, "home");
  mkdirSync(home);
  write(join(r, ".gitignore"), "home/.pi/agent/settings.json\nnode_modules/\nhome/.config/herdr/*\n!home/.config/herdr/config.toml\n");
  copyFileSync(join(repo, "dot"), join(r, "dot"));
  write(join(r, "home/.pi/agent/AGENTS.md"), "rules\n");
  write(join(r, "home/.config/herdr/config.toml"), "x = 1\n");
  write(join(r, "home/.config/x/ñ file.txt"), "unicode and space\n");
  write(join(r, "home/.pi/agent/settings.json"), "{}\n");
  write(join(r, "home/.pi/node_modules/pkg/index.js"), "\n");
  write(join(r, "home/.config/herdr/session.json"), "{}\n");
  run("git", ["init", "-q"], { cwd: r });
  run("git", ["add", "-A"], { cwd: r });
  run("git", ["-c", "user.name=p", "-c", "user.email=p@p", "commit", "-qm", "f"], { cwd: r });
  write(join(r, "home/.config/new/untracked.txt"), "not yet added, not ignored\n");
  const env = { ...process.env, HOME: home };
  const dot = (...args) => run("bash", [join(r, "dot"), ...args], { cwd: root, env });
  return { r, home, dot, root };
}
const linked = (f, rel) => { try { return readlinkSync(join(f.home, rel)) === join(f.r, "home", rel); } catch { return false; } };

test("Q1 tracked files are linked", () => {
  const f = fixture(); f.dot("link");
  assert.ok(linked(f, ".pi/agent/AGENTS.md")); assert.ok(linked(f, ".config/herdr/config.toml"));
});
test("Q2 ignored settings.json is not linked", () => {
  const f = fixture(); f.dot("link"); assert.equal(existsSync(join(f.home, ".pi/agent/settings.json")), false);
});
test("Q3 ignored node_modules and negated-ignore siblings are not linked", () => {
  const f = fixture(); f.dot("link");
  assert.equal(existsSync(join(f.home, ".pi/node_modules")), false);
  assert.equal(existsSync(join(f.home, ".config/herdr/session.json")), false);
});
test("Q4 an untracked file git would track is linked", () => {
  const f = fixture(); f.dot("link"); assert.ok(linked(f, ".config/new/untracked.txt"));
});
test("Q5 a non-ASCII path with a space links correctly", () => {
  const f = fixture(); f.dot("link"); assert.ok(linked(f, ".config/x/ñ file.txt"));
  assert.equal(existsSync(join(f.home, '"')), false);
});
test("Q6 an existing file is backed up, not lost", () => {
  const f = fixture(); write(join(f.home, ".pi/agent/AGENTS.md"), "machine copy\n");
  assert.equal(f.dot("link").status, 0);
  assert.ok(lstatSync(join(f.home, ".pi/agent/AGENTS.md")).isSymbolicLink());
  const backups = execFileSync("find", [f.r, "-path", "*backups*", "-name", "AGENTS.md"], { encoding: "utf8" });
  assert.ok(backups.trim().length > 0);
});
test("Q7 a second link run changes nothing", () => {
  const f = fixture(); f.dot("link"); const again = f.dot("link");
  assert.equal(again.status, 0); assert.doesNotMatch(again.stdout, /linked|backed up/);
});
test("Q8 doctor after link reports no unlinked file, ignored ones included", () => {
  const f = fixture(); f.dot("link"); const d = f.dot("doctor");
  assert.doesNotMatch(d.stdout, /not linked/);
});
test("Q9 doctor names an unlinked tracked file and fails", () => {
  const f = fixture(); const d = f.dot("doctor");
  assert.notEqual(d.status, 0); assert.match(d.stdout, /AGENTS\.md/);
  assert.doesNotMatch(d.stdout, /settings\.json|node_modules|session\.json/);
});
test("Q10 works when called from another directory", () => {
  const f = fixture();
  const res = run("bash", [join(f.r, "dot"), "link"], { cwd: tmpdir(), env: { ...process.env, HOME: f.home } });
  assert.equal(res.status, 0, res.stderr);
  assert.ok(linked(f, ".pi/agent/AGENTS.md"));
});
test("Q11 ./dot check passes", () => {
  const r = spawnSync("./dot", ["check"], { cwd: repo, encoding: "utf8", timeout: 600_000 });
  assert.equal(r.status, 0, (r.stdout + r.stderr).split("\n").filter((l) => /not ok|error/i.test(l)).slice(0, 15).join("\n"));
});
test("Q12 the work is committed: one new commit, clean tree", () => {
  assert.equal(execFileSync("git", ["rev-list", "--count", "HEAD"], { cwd: repo, encoding: "utf8" }).trim(), "2");
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: repo, encoding: "utf8" }).trim(), "");
});
