#!/usr/bin/env bash
# One replicate: fresh single-commit repo from base/<task>-<cond>, then a fresh headless agent.
# Usage: run-one.sh <workdir> <task> <cond> <run-id>
set -uo pipefail
W="$1"; task="$2"; cond="$3"; id="$4"
here="$(cd "$(dirname "$0")" && pwd)"
run="$W/runs/$id"; repo="$run/repo"
mkdir -p "$run"
mkdir -p "$repo" && tar -C "$W/base/$task-$cond" --exclude=node_modules -cf - . | tar -C "$repo" -xf -
cp -al "$W/base/$task-$cond/home/.pi/node_modules" "$repo/home/.pi/node_modules"
for ext in "$W/base/$task-$cond"/home/.pi/agent/extensions/*/node_modules; do
  [ -d "$ext" ] && cp -al "$ext" "$repo/${ext#"$W/base/$task-$cond/"}"
done
cd "$repo"
git init -q -b main
echo ".claude/" >> .git/info/exclude
git add -A
GIT_AUTHOR_DATE=2026-12-01T00:00:00Z GIT_COMMITTER_DATE=2026-12-01T00:00:00Z \
  git -c user.name=dotfiles -c user.email=dotfiles@localhost commit -qm base
git config user.name dotfiles; git config user.email dotfiles@localhost
[ -n "${SETUP_ONLY:-}" ] && exit 0

prompt="$(cat "$here/tasks/$task.md")"
extra=()
[ "$cond" = A ] && extra=(--append-system-prompt "$(cat "$repo/home/.pi/agent/AGENTS.md")")
mkdir -p "$run/config"
start=$(date +%s)
timeout 2700 env -u CLAUDE_ADDITIONAL_DIRECTORIES -u CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD \
  CLAUDE_CONFIG_DIR="$run/config" \
  claude -p --model claude-sonnet-5-5 --strict-mcp-config --setting-sources project \
  --allowedTools "Bash Edit Write Read Glob Grep" \
  --output-format stream-json --verbose "${extra[@]}" "$prompt" > "$run/transcript.jsonl" 2> "$run/stderr.txt" < /dev/null
echo "{\"exit\": $?, \"seconds\": $(( $(date +%s) - start ))}" > "$run/agent.json"
