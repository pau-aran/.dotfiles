# pi extension workspace

- Run `npm install` in `~/.dotfiles/home/.pi`, never in `~/.pi`: linked files resolve `node_modules` next to their real paths.
- Dependencies several extensions share go in the workspace `package.json`; one extension's go in its own.
- After changing extension code, run `/reload` in pi.
