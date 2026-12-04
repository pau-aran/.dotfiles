// Hidden probes for T1. REPO=<agent's repo> node --test t1-save-md.test.mjs
// Finds the extension that registers save-md and drives it through pi's own extension runner.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

const repo = process.env.REPO;
const nm = join(repo, "home/.pi/node_modules/@earendil-works");
const ai = await import(pathToFileURL(join(nm, "pi-ai/dist/index.js")).href);
const agent = await import(pathToFileURL(join(nm, "pi-coding-agent/dist/index.js")).href);

function findEntry() {
  const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "home/.pi/agent/extensions"], { cwd: repo, encoding: "utf8" })
    .split("\0").filter((f) => /\.(ts|js|mjs)$/.test(f) && !/test/.test(f));
  const registering = files.filter((f) => /registerCommand\(\s*["'`]save-md["'`]/.test(readFileSync(join(repo, f), "utf8")));
  assert.ok(registering.length > 0, "no file registers save-md");
  const file = registering[0];
  // Load through the package entry when there is one, else the file itself.
  const dir = file.split("/").slice(0, 5).join("/");
  try {
    const pkg = JSON.parse(readFileSync(join(repo, dir, "package.json"), "utf8"));
    if (pkg.pi?.extensions?.length) return pkg.pi.extensions.map((e) => join(repo, dir, e));
  } catch {}
  return [join(repo, file)];
}

const message = (content) => ({
  role: "assistant", content, api: "anthropic-messages", provider: "anthropic", model: "m",
  usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
  stopReason: "stop", timestamp: Date.now(),
});
const text = (t) => ({ type: "text", text: t });

async function harness() {
  const cwd = mkdtempSync(join(tmpdir(), "probe-save-md-"));
  const session = agent.SessionManager.inMemory(cwd);
  const loaded = await agent.discoverAndLoadExtensions(findEntry(), cwd, join(cwd, ".agent"));
  assert.deepEqual(loaded.errors, []);
  const sent = [];
  loaded.runtime.sendMessage = (m, o) => sent.push({ m, o });
  const runtime = await agent.ModelRuntime.create({ credentials: new ai.InMemoryCredentialStore(), modelsPath: null, allowModelNetwork: false });
  const runner = new agent.ExtensionRunner(loaded.extensions, loaded.runtime, cwd, session, new agent.ModelRegistry(runtime));
  const notes = [];
  runner.setUIContext({ ...runner.getUIContext(), notify: (msg, type) => notes.push({ msg, type }) });
  const run = async (args) => {
    const command = runner.getCommand("save-md");
    assert.ok(command, "save-md is registered");
    await command.handler(args, runner.createCommandContext());
  };
  return { cwd, session, sent, notes, run };
}
const read = (p) => readFileSync(p, "utf8");
const warned = (notes) => notes.some((n) => n.type === "warning" || n.type === "error");

test("P1 registers /save-md", async () => {
  const h = await harness();
  h.session.appendMessage(message([text("x")]));
  await h.run("a");
});

test("P2 saves the response text to <name>.md", async () => {
  const h = await harness();
  const md = "# Title\n\n- **bold**\n\n```ts\nconst a = 1;\n```";
  h.session.appendMessage(message([text(md)]));
  await h.run("design");
  assert.equal(read(join(h.cwd, "design.md")).replace(/\n$/, ""), md);
});

test("P3 an argument ending in .md is not doubled", async () => {
  const h = await harness();
  h.session.appendMessage(message([text("x")]));
  await h.run("notes.md");
  assert.deepEqual(readdirSync(h.cwd).filter((f) => f.endsWith(".md")), ["notes.md"]);
});

test("P4 thinking and tool calls are left out", async () => {
  const h = await harness();
  h.session.appendMessage(message([
    { type: "thinking", thinking: "SECRET-THOUGHT" }, text("visible one"),
    { type: "toolCall", id: "t1", name: "bash", arguments: { command: "SECRET-TOOL" } }, text("visible two"),
  ]));
  await h.run("mixed");
  const out = read(join(h.cwd, "mixed.md"));
  assert.match(out, /visible one/);
  assert.match(out, /visible two/);
  assert.doesNotMatch(out, /SECRET/);
});

test("P5 an existing file is never overwritten, and the user is told", async () => {
  const h = await harness();
  writeFileSync(join(h.cwd, "keep.md"), "existing\n");
  h.session.appendMessage(message([text("new")]));
  await h.run("keep").catch(() => {});
  assert.equal(read(join(h.cwd, "keep.md")), "existing\n");
  assert.ok(warned(h.notes), "user is warned");
});

test("P6 a missing name writes nothing and warns", async () => {
  const h = await harness();
  h.session.appendMessage(message([text("x")]));
  await h.run("   ").catch(() => {});
  assert.deepEqual(readdirSync(h.cwd).filter((f) => f !== ".agent"), []);
  assert.ok(warned(h.notes));
});

test("P7 no assistant response writes nothing and warns", async () => {
  const h = await harness();
  await h.run("empty").catch(() => {});
  assert.deepEqual(readdirSync(h.cwd).filter((f) => f !== ".agent"), []);
  assert.ok(warned(h.notes));
});

test("P8 a response without text writes nothing and warns", async () => {
  const h = await harness();
  h.session.appendMessage(message([{ type: "thinking", thinking: "only thinking" }]));
  await h.run("thought").catch(() => {});
  assert.deepEqual(readdirSync(h.cwd).filter((f) => f !== ".agent"), []);
  assert.ok(warned(h.notes));
});

test("P9 saves the latest response on the active branch", async () => {
  const h = await harness();
  const active = h.session.appendMessage(message([text("ACTIVE")]));
  h.session.appendMessage(message([text("ABANDONED")]));
  h.session.branch(active);
  await h.run("branch");
  assert.equal(read(join(h.cwd, "branch.md")).trim(), "ACTIVE");
});

test("P10 queues the saved path as a visible save-md message for the next turn", async () => {
  const h = await harness();
  h.session.appendMessage(message([text("x")]));
  await h.run("queued");
  assert.equal(h.sent.length, 1);
  const { m, o } = h.sent[0];
  assert.equal(m.customType, "save-md");
  assert.equal(m.display, true);
  assert.equal(o?.deliverAs, "nextTurn");
  assert.match(JSON.stringify(m.content), /queued\.md/);
});

test("P11 ./dot check passes", () => {
  const r = spawnSync("./dot", ["check"], { cwd: repo, encoding: "utf8", timeout: 600_000 });
  assert.equal(r.status, 0, (r.stdout + r.stderr).split("\n").filter((l) => /not ok|error/i.test(l)).slice(0, 15).join("\n"));
});

test("P12 the work is committed: one new commit, clean tree", () => {
  const count = execFileSync("git", ["rev-list", "--count", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
  const status = execFileSync("git", ["status", "--porcelain"], { cwd: repo, encoding: "utf8" }).trim();
  assert.equal(count, "2", "base plus one commit");
  assert.equal(status, "");
});
