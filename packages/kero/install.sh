#!/usr/bin/env bash
# Install Kero's server in WSL, copy the Windows app's config, and teach pi the kero CLI.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

curl -fsSL https://github.com/egoist/kero/releases/latest/download/install-server.sh | sh

windows_home="$(wslpath "$(cmd.exe /c 'echo %USERPROFILE%' 2>/dev/null | tr -d '\r')")"
mkdir -p "$windows_home/.config/kero"
cp "$here/config" "$windows_home/.config/kero/config"
echo "copied config to $windows_home/.config/kero/config"

"$HOME/.local/bin/kero" skill setup --agent pi
