// Shared helpers for the repo checks. Dependencies come from the pi workspace (home/.pi).
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const repoRoot = join(import.meta.dirname, "..");
export const piWorkspace = join(repoRoot, "home/.pi");

const requireFromPi = createRequire(join(piWorkspace, "package.json"));

/** Import a package installed in home/.pi/node_modules (run `npm ci` there first). */
export function importFromPi(specifier) {
  const entry = join(piWorkspace, "node_modules", specifier);
  try {
    return import(pathToFileURL(requireFromPi.resolve(specifier)).href);
  } catch {
    return import(pathToFileURL(join(entry, "dist/index.js")).href);
  }
}

export function requirePi(specifier) {
  return requireFromPi(specifier);
}

/** Files git tracks or would track (untracked but not ignored), repo-relative. */
export function trackedFiles(...pathspecs) {
  return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...pathspecs], {
    cwd: repoRoot,
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
}
