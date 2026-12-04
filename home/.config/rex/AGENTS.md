# Rex config

The Rex server runs in WSL and reads `~/.config/rex/init.lua`. The Windows app's own server reads `%APPDATA%\rex\init.lua`, one line that names the repo file, because Windows cannot follow the symlink:

```lua
dofile([[\\wsl.localhost\Ubuntu\home\paran\.dotfiles\home\.config\rex\init.lua]])
```

- The app's visual settings live in its `config.ini`, which is not for hand-editing: change `app_settings` in `init.lua`, then run `rex do apply_app_settings`. Valid values: `rex actions --json`, the `client.setting.*` schemas.
- The app lists fonts and palettes only at launch. After adding one, quit Rex from its tray icon (closing the window only minimizes it), start it, and run the action again.
- Rex does not watch these files. After editing, reload both servers: `rex config check && rex config reload`, then the same with `%LOCALAPPDATA%\Superlogical\Rex\rex.com`.
