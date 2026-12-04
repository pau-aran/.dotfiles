// Layout of the pi extensions under home/.pi/agent/extensions.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { repoRoot } from "./lib.mjs";

const extensionsDir = join(repoRoot, "home/.pi/agent/extensions");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const entries = readdirSync(extensionsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !["tests", "node_modules"].includes(entry.name));

test("each extension directory is a package with pi.extensions, or has index.ts", () => {
  const problems = [];
  for (const { name } of entries) {
    const dir = join(extensionsDir, name);
    const manifest = join(dir, "package.json");
    if (!existsSync(manifest)) {
      if (!existsSync(join(dir, "index.ts"))) problems.push(`${name}: add index.ts or a package.json`);
      continue;
    }
    const pkg = readJson(manifest);
    const declared = pkg.pi?.extensions ?? [];
    if (declared.length === 0) problems.push(`${name}: package.json needs "pi": { "extensions": [...] }`);
    for (const file of declared) if (!existsSync(join(dir, file))) problems.push(`${name}: missing ${file}`);
  }
  assert.deepEqual(problems, []);
});

test("every package in the pi workspace is ESM", () => {
  const manifests = [
    join(repoRoot, "home/.pi/package.json"),
    join(extensionsDir, "package.json"),
    ...entries.map(({ name }) => join(extensionsDir, name, "package.json")).filter(existsSync),
  ];
  const commonjs = manifests.filter((path) => readJson(path).type !== "module");
  assert.deepEqual(commonjs, [], 'set "type": "module"');
});

test("the vendored Herdr SDK matches its SHA256SUMS", () => {
  const vendor = join(extensionsDir, "herdr-codemode/vendor/herdr-sdk");
  const mismatched = readFileSync(join(vendor, "SHA256SUMS"), "utf8").trim().split("\n")
    .map((line) => line.split(/\s+\*?/))
    .filter(([sum, file]) => createHash("sha256").update(readFileSync(join(vendor, file))).digest("hex") !== sum)
    .map(([, file]) => file);
  assert.deepEqual(mismatched, [], "vendor/herdr-sdk is generated: run npm run vendor:herdr-sdk instead of editing it");
});
