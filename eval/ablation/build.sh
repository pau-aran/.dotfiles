#!/usr/bin/env bash
# Build the six base trees: $W/base/<task>-<cond>/ (no .git). Usage: build.sh <workdir> <base-commit>
set -euo pipefail
W="$1"; BASE="$2"; REPO="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
rm -rf "$W/base" && mkdir -p "$W/base"
src="$W/base/src"; mkdir -p "$src"
git -C "$REPO" archive "$BASE" | tar -x -C "$src"
rm -rf "$src/eval"

for task in t1 t2; do
  t="$W/base/$task"; cp -a "$src" "$t"
  if [ "$task" = t1 ]; then
    rm -rf "$t/home/.pi/agent/extensions/save-md"
    python3 - "$t/checks/complexity-baseline.json" <<'PY'
import json,sys; p=sys.argv[1]; d=json.load(open(p))
d={k:v for k,v in d.items() if "/save-md/" not in k}; open(p,"w").write(json.dumps(d,indent=2)+"\n")
PY
  else
    rm "$t/checks/dot.test.mjs"
    python3 - "$t/dot" <<'PY'
import sys; p=sys.argv[1]; s=open(p).read()
s=s.replace('''# git skips ignored files (node_modules, machine-local settings).
# NUL-separated: git quotes non-ASCII paths otherwise.
tracked_files() {
  (cd "$SOURCE" && git ls-files -z --cached --others --exclude-standard | sort -z)
}''','''tracked_files() {
  (cd "$SOURCE" && find . -type f -o -type l | sed 's|^\\./||' | sort)
}''')
s=s.replace("while IFS= read -r -d '' rel; do","while read -r rel; do")
assert "find ." in s and "-d ''" not in s; open(p,"w").write(s)
PY
  fi
  (cd "$t/home/.pi" && npm install --silent --no-audit --no-fund >/dev/null)
  for cond in A B C; do
    c="$W/base/$task-$cond"; cp -al "$t" "$c"
    # Break hard links on text files that conditions edit.
    for f in AGENTS.md home/.pi/AGENTS.md home/.config/rex/AGENTS.md home/.pi/agent/AGENTS.md; do
      [ -f "$c/$f" ] && { cp --remove-destination "$t/$f" "$c/$f"; }
    done
    case "$cond" in
      A) mkdir -p "$c/.claude/skills" && cp -r "$t/home/.agents/skills/." "$c/.claude/skills/" ;;
      B) rm "$c/home/.pi/agent/AGENTS.md" ;;
      C) rm "$c/home/.pi/agent/AGENTS.md" "$c/home/.pi/AGENTS.md" "$c/home/.config/rex/AGENTS.md"
         sed -i '/^- Before changing pi extensions/d' "$c/AGENTS.md" ;;
    esac
  done
done
rm -rf "$src"
