# Rex config

Lua 5.1 config for Rex, linked to `~/.config/rex/` by `./dot link`. The Rex
server runs in WSL and reads it; the Rex app runs on Windows.

## Layout

- `init.lua`: `apply_app_settings` action, then every key binding.
- `palettes/catppuccin_mocha.ini`: the app's color palette.

## Keys

Ported from herdr: prefix `ctrl+b>`, herdr workspaces are Rex sessions. Keep
chords off `ctrl+alt` (AltGr on the es-ES layout) and off `[` `]`.

## App settings

The Windows app keeps visual settings (font, theme, spacing, tabs) in
`%LOCALAPPDATA%\Superlogical\Rex\config.ini`, which it says is not for
hand-editing. Change them in `app_settings` in `init.lua`, then run
`rex do apply_app_settings`. It needs Settings > Client: Remote Control on.

- Values: `rex actions --json`, the `client.setting.*` schemas.
- Defaults: `default_config.ini` next to `config.ini`.
- The app lists palettes only at launch: after a new or renamed palette,
  quit Rex from its tray icon (closing the window only minimizes it to the
  tray), start it again, and run the action again.

## After editing

Rex does not watch these files:

```bash
rex config check && rex config reload && rex keymap
```
