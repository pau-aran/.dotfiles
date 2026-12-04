-- Rex configuration, linked to ~/.config/rex/init.lua by `./dot link`.
-- Reference: https://www.superlogical.com/rex/docs/reference/lua
--
-- Key bindings are Rex's Windows defaults plus the few at the end of this file.
--
-- The Windows app's own server reads %APPDATA%\rex\init.lua, one line naming
-- this file (Windows cannot follow the ~/.config/rex symlink):
--   dofile([[\\wsl.localhost\Ubuntu\home\paran\.dotfiles\home\.config\rex\init.lua]])
--
-- Rex does not watch this file. After editing, reload both servers:
--   rex config check && rex config reload && rex keymap
--   then the same with %LOCALAPPDATA%\Superlogical\Rex\rex.com

-- -----------------------------------------------------------------------------
-- App settings
-- -----------------------------------------------------------------------------

-- The Windows app keeps its settings itself; init.lua cannot set them at load.
-- This action copies palettes/catppuccin_mocha.ini into the app's palettes
-- folder and writes the rest through the app's client.setting.* actions.
-- Values follow dmmulroy's macos-defaults.conf (github.com/dmmulroy/.dotfiles):
-- Fira Code in place of MonoLisa, Mocha in place of Macchiato, and Rex's
-- default spacing. Run it once per machine (needs Client: Remote Control on):
--   rex do apply_app_settings
-- Valid values: `rex actions --json`, the client.setting.* schemas. The app
-- lists fonts and palettes only at launch: after adding one, quit Rex from its
-- tray icon (closing the window only minimizes it), restart, run it again.
local app_settings = {
	-- Typography and cursor.
	{ "client.setting.font_family", "Fira Code" },
	{ "client.setting.font_size", 13 },
	{ "client.setting.line_height", 1 },
	{ "client.setting.cursor_style", "block" },
	{ "client.setting.copy_on_select", true },
	-- Spacing: Rex's defaults.
	{ "client.setting.pane_padding_x", 10 },
	{ "client.setting.pane_padding_y", 6 },
	-- Vertical tabs in a left sidebar, untinted tab icons.
	{ "client.setting.tab_placement", "left" },
	{ "client.setting.default_sidebar_width", 227 },
	{ "client.setting.interface.tabs.color", "never" },
	-- Theme colors everywhere, solid window (no pane glass).
	{ "client.setting.theme", "dark" },
	{ "client.setting.tint_with_theme", true },
	{ "client.setting.use_system_accent_color", false },
	{ "client.setting.use_transparent_background", false },
	{ "client.setting.use_backdrop_blur", false },
	{ "client.setting.light_theme_color_palette", "merino_light" },
	-- Last: the app lists palettes only at launch, so on the first run this
	-- fails until Rex restarts and sees the copied file.
	{ "client.setting.dark_theme_color_palette", "catppuccin_mocha" },
}

-- The Windows app's settings folder, seen from WSL.
local function app_folder()
	local appdata = rex.exec({ "/mnt/c/Windows/System32/cmd.exe", "/c", "echo %LOCALAPPDATA%" }).stdout:gsub("%s+$", "")
	return rex.exec({ "/usr/bin/wslpath", appdata }).stdout:gsub("%s+$", "") .. "/Superlogical/Rex"
end

rex.action({
	name = "apply_app_settings",
	title = "Apply Dotfiles App Settings",
	category = "Appearance",
	keywords = "settings font theme catppuccin mocha dotfiles",
	run = function()
		local palettes = app_folder() .. "/palettes"
		local palette = os.getenv("HOME") .. "/.config/rex/palettes/catppuccin_mocha.ini"
		assert(rex.exec({ "mkdir", "-p", palettes }).ok, "cannot create " .. palettes)
		assert(rex.exec({ "cp", palette, palettes }).ok, "cannot copy " .. palette)
		for _, setting in ipairs(app_settings) do
			rex.client.queue(setting[1], { value = setting[2] })
		end
	end,
})

-- -----------------------------------------------------------------------------
-- Keys, added on top of Rex's Windows defaults
-- -----------------------------------------------------------------------------

-- ctrl+shift+left/right: tabs. ctrl+shift+up/down: sessions.
rex.bind("ctrl+shift+left", "client.tab.previous")
rex.bind("ctrl+shift+right", "client.tab.next")
rex.bind("ctrl+shift+up", "session.previous")
rex.bind("ctrl+shift+down", "session.next")

-- alt+arrows: focus the pane in that direction.
for _, direction in ipairs({ "left", "right", "up", "down" }) do
	rex.bind("alt+" .. direction, "pane.focus", { direction = direction })
end

-- alt+shift+arrows: resize the focused pane.
for _, direction in ipairs({ "left", "right", "up", "down" }) do
	rex.bind("alt+shift+" .. direction, "pane.resize", { direction = direction })
end
