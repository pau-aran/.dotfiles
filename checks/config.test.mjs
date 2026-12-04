// Config files parse, and follow the constraints their tools do not check.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { repoRoot, trackedFiles } from "./lib.mjs";

const read = (path) => readFileSync(join(repoRoot, path), "utf8");

test("JSON config parses", () => {
  // tsconfig.json is JSONC; tsc checks it.
  for (const path of trackedFiles("*.json").filter((path) => !path.endsWith("tsconfig.json"))) {
    assert.doesNotThrow(() => JSON.parse(read(path)), path);
  }
});

test("TOML config parses", () => {
  const files = trackedFiles("*.toml");
  const result = spawnSync("python3", ["-c", "import sys,tomllib\nfor p in sys.argv[1:]: tomllib.load(open(p,'rb'))", ...files], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
});

test("Rex bindings stay off ctrl+alt (AltGr on es-ES) and off [ ]", () => {
  const keys = [...read("home/.config/rex/init.lua").matchAll(/rex\.bind\(\s*("[^"]*"(?:\s*\.\.\s*\w+)?)/g)].map((m) => m[1]);
  assert.ok(keys.length > 0);
  const clashing = keys.filter((key) => /ctrl\+alt|alt\+ctrl|altgr|\[|\]/i.test(key));
  assert.deepEqual(clashing, []);
});

test("pi packages are npm: or git: sources, one per line", () => {
  const lines = read("packages/pi-packages.txt").split("\n").filter(Boolean);
  assert.deepEqual(lines.filter((line) => !/^(?:npm:@?[\w./-]+|git:[\w.-]+\/[\w.-]+\/[\w.-]+)$/.test(line)), []);
});
