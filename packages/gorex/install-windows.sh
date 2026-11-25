#!/usr/bin/env bash
# Build the pinned revision of the GoRex fork for WSL and install it on Windows.
set -euo pipefail

revision=14ed461adf56e4764601274919324e2e5d62846f
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

git -C "$work" init -q
git -C "$work" fetch -q --depth=1 https://github.com/pau-aran/gorex.git "$revision"
git -C "$work" checkout -q --detach FETCH_HEAD
"$work/wsl/install-windows.sh"
