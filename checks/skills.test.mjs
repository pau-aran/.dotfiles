// Skills in home/.agents/skills, checked with pi's own loader plus the repo's skill rules
// (writing-for-agents/SKILL-MECHANICS.md).
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { importFromPi, repoRoot, trackedFiles } from "./lib.mjs";

const skillsDir = join(repoRoot, "home/.agents/skills");
const { loadSkillsFromDir } = await importFromPi("@earendil-works/pi-coding-agent");
const { skills, diagnostics } = loadSkillsFromDir({ dir: skillsDir, source: "user" });
const skillNames = new Set(skills.map((skill) => skill.name));

test("pi loads every skill without diagnostics", () => {
  assert.deepEqual(diagnostics, []);
  const dirs = readdirSync(skillsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  assert.equal(skills.length, dirs.length, "every directory in home/.agents/skills holds one SKILL.md");
});

test("a skill's name is its directory name", () => {
  for (const skill of skills) assert.equal(skill.name, dirname(skill.filePath).split("/").at(-1));
});

test("user-invoked skills have a one-line human summary, not a trigger list", () => {
  // disable-model-invocation hides the description from the agent, so triggers there do nothing.
  const offenders = skills
    .filter((skill) => skill.disableModelInvocation)
    .filter((skill) => /\n|\b(?:Use (?:for|when|only when)|Invoke whenever|Triggers? on)\b/i.test(skill.description))
    .map((skill) => skill.name);
  assert.deepEqual(offenders, []);
});

const skillFiles = trackedFiles("home/.agents/skills", "home/.pi/agent/AGENTS.md").filter((path) => path.endsWith(".md"));

test("relative links and references/ or scripts/ paths in skills resolve", () => {
  const broken = [];
  for (const path of skillFiles) {
    // Fenced blocks hold examples of links in other projects.
    const text = readFileSync(join(repoRoot, path), "utf8").replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1/gm, "");
    const targets = [
      ...[...text.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)].map((match) => match[1]),
      ...[...text.matchAll(/`((?:references|scripts)\/[^`\s<>*]+)`/g)].map((match) => match[1]),
    ].filter((target) => !/^[a-z]+:/.test(target) && /[./]/.test(target)); // skip placeholders like (url)
    for (const target of targets) {
      const fromFile = join(repoRoot, dirname(path), target);
      const fromSkill = join(repoRoot, path.split("/").slice(0, 4).join("/"), target);
      if (!existsSync(fromFile) && !existsSync(fromSkill)) broken.push(`${path} -> ${target}`);
    }
  }
  assert.deepEqual(broken, []);
});

test("skills named as `name` skill exist", () => {
  const missing = [];
  for (const path of skillFiles) {
    const text = readFileSync(join(repoRoot, path), "utf8");
    for (const [, name] of text.matchAll(/`\/?([a-z][a-z0-9-]*)` skill\b/g)) {
      if (!skillNames.has(name)) missing.push(`${path}: ${name}`);
    }
  }
  assert.deepEqual(missing, []);
});
