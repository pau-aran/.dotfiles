# Dotfiles

`home/` mirrors `$HOME`: `./dot link` symlinks each tracked file into `~`. `./dot check` runs every check; CI runs it on push.

- Before changing pi extensions, read `home/.pi/AGENTS.md`. Before changing Rex config, read `home/.config/rex/AGENTS.md`.
- Work-specific hosts, accounts and client names go in `~/.bashrc.local`, never in the repo.
- One change per commit.
