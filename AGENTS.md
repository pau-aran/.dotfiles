# Dotfiles

`home/` mirrors `$HOME`: `./dot link` symlinks each tracked file into `~`. `./dot check` runs every check; CI runs it on push.

- Work-specific hosts, accounts and client names go in `~/.bashrc.local`, never in the repo.
- One change per commit.
