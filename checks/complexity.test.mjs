// Functions stay flat: cyclomatic complexity <= 10, nesting <= 3.
// complexity-baseline.json freezes the functions that broke the limit when the check
// was added. They may shrink, never grow; a function that comes under the limit
// must leave the baseline.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { repoRoot, requirePi, trackedFiles } from "./lib.mjs";

const ts = requirePi("typescript");
const K = ts.SyntaxKind;
const MAX_COMPLEXITY = 10;
const MAX_DEPTH = 3;
const baselinePath = join(import.meta.dirname, "complexity-baseline.json");

const isFunction = (node) =>
  ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isArrowFunction(node) ||
  ts.isFunctionExpression(node) || ts.isConstructorDeclaration(node) || ts.isAccessor(node);
const branches = new Set([K.IfStatement, K.ForStatement, K.ForOfStatement, K.ForInStatement, K.WhileStatement,
  K.DoStatement, K.CatchClause, K.ConditionalExpression, K.CaseClause]);
const logical = new Set([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken]);
const nesting = new Set([K.IfStatement, K.ForStatement, K.ForOfStatement, K.ForInStatement, K.WhileStatement,
  K.DoStatement, K.SwitchStatement, K.TryStatement]);

function functionName(node) {
  if (node.name) return node.name.getText();
  const parent = node.parent;
  if (parent && (ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent)) && parent.name) return parent.name.getText();
  if (parent && ts.isCallExpression(parent)) return `${functionName(parent.parent?.parent ?? parent)}>${parent.expression.getText().split("(")[0]}`;
  return "anonymous";
}

function measure(fn) {
  let complexity = 1;
  let depth = 0;
  const walk = (node, level) => {
    if (node !== fn && isFunction(node)) return;
    if (branches.has(node.kind)) complexity++;
    if (ts.isBinaryExpression(node) && logical.has(node.operatorToken.kind)) complexity++;
    const elseIf = ts.isIfStatement(node) && ts.isIfStatement(node.parent) && node.parent.elseStatement === node;
    const next = nesting.has(node.kind) && !elseIf ? level + 1 : level;
    depth = Math.max(depth, next);
    ts.forEachChild(node, (child) => walk(child, next));
  };
  ts.forEachChild(fn, (child) => walk(child, 0));
  return { complexity, depth };
}

function violations() {
  const found = {};
  const files = trackedFiles("home/.pi/agent/extensions").filter((path) => path.endsWith(".ts") && !path.includes("/vendor/"));
  for (const path of files) {
    const source = ts.createSourceFile(path, readFileSync(join(repoRoot, path), "utf8"), ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (isFunction(node)) {
        const metrics = measure(node);
        if (metrics.complexity > MAX_COMPLEXITY || metrics.depth > MAX_DEPTH) {
          let key = `${path}#${functionName(node)}`;
          while (found[key]) key += "'";
          found[key] = metrics;
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

test(`functions stay within complexity ${MAX_COMPLEXITY} and nesting ${MAX_DEPTH}`, () => {
  const current = violations();
  if (process.env.UPDATE_COMPLEXITY_BASELINE) writeFileSync(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
  const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
  const grew = Object.entries(current)
    .filter(([key, m]) => !baseline[key] || m.complexity > Math.max(baseline[key].complexity, MAX_COMPLEXITY) || m.depth > Math.max(baseline[key].depth, MAX_DEPTH))
    .map(([key, m]) => `${key}: complexity ${m.complexity}, nesting ${m.depth}`);
  assert.deepEqual(grew, [], "split the function or flatten its branches");
  const fixed = Object.keys(baseline).filter((key) => !current[key]);
  assert.deepEqual(fixed, [], "now within limits: remove from checks/complexity-baseline.json");
});
