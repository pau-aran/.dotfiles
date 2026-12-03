# Rex config

Lua 5.1 config for Rex, linked to `~/.config/rex/` by `./dot link`. The Rex
server runs in WSL and reads it; the Rex app runs on Windows.

The app takes its key bindings and custom actions from its own Windows
server, which reads
`%APPDATA%\rex\init.lua`. That file holds one line pointing at this repo:

```lua
dofile([[\\wsl.localhost\Ubuntu\home\paran\.dotfiles\home\.config\rex\init.lua]])
```

It names the repo file, not `~/.config/rex`: Windows cannot follow the symlink.
Check and reload that server with `rex.com` from
`%LOCALAPPDATA%\Superlogical\Rex\`.

## Layout

- `init.lua`: the `apply_app_settings` action, then a few key bindings on
  top of Rex's Windows defaults (`[keybinds]` in `default_config.ini`).
- `palettes/catppuccin_mocha.ini`: the app's color palette.

## Keys

When adding bindings, keep chords off `ctrl+alt` (AltGr on the es-ES layout)
and off `[` `]`.

## App settings

The Windows app keeps visual settings (font, theme, spacing, tabs) in
`%LOCALAPPDATA%\Superlogical\Rex\config.ini`, which it says is not for
hand-editing. Change them in `app_settings` in `init.lua`, then run
`rex do apply_app_settings`. It needs Settings > Client: Remote Control on.

- Values: `rex actions --json`, the `client.setting.*` schemas.
- Defaults: `default_config.ini` next to `config.ini`.
- The app lists fonts and palettes only at launch: after installing a font or
  adding a palette, quit Rex from its tray icon (closing the window only
  minimizes it to the tray), start it again, and run the action again.

## After editing

Rex does not watch these files:

```bash
rex config check && rex config reload && rex keymap
X=/mnt/c/Users/PauAranMiguel/AppData/Local/Superlogical/Rex/rex.com
$X config check && $X config reload
```
