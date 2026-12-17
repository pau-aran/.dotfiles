# .dotfiles

Personal config for pi, Antigravity, agent skills and the shell prompt.

## Layout

- `home/` mirrors `$HOME`. `dot link` symlinks every file in it to the same path under `~`.
- `home/.pi/agent/`: pi working rules (`AGENTS.md`), `keybindings.json`, extensions.
- `home/.agents/skills/`: general agent skills. pi and other agents read `~/.agents/skills`.
- `home/.gemini/`: Antigravity global rules and discovery of the shared skills.
- `home/.config/`: oh-my-posh themes.
- `packages/pi-packages.txt`: pi packages to install with `pi install <source>`.

## Use

```sh
git clone https://github.com/pau-aran/.dotfiles.git ~/.dotfiles
~/.dotfiles/dot link     # existing files move to ~/.dotfiles/backups/
cd ~/.dotfiles/home/.pi && npm install   # here, not in ~/.pi: links resolve to the repo
~/.dotfiles/dot doctor   # report files that are not linked and missing tools
~/.dotfiles/dot check    # what CI runs
```

## Not tracked

Each machine keeps its own:

- `~/.pi/agent/settings.json` and `models.json`: providers, enabled models, default model.
- Credentials and state: `auth.json`, `mcp-auth.json`, sessions, caches.
- `~/.bashrc.local`: work aliases and provider environment.
