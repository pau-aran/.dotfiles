-- Rex configuration, linked to ~/.config/rex/init.lua by `./dot link`.
-- Reference: https://www.superlogical.com/rex/docs/reference/lua
--
-- Rex does not watch this file. After editing:
--   rex config check && rex config reload && rex keymap

-- -----------------------------------------------------------------------------
-- App settings
-- -----------------------------------------------------------------------------

-- The Windows app keeps its settings itself; init.lua cannot set them at load.
-- This action copies palettes/catppuccin_mocha.ini into the app's palettes
-- folder and writes the rest through the app's client.setting.* actions.
-- Values follow dmmulroy's macos-defaults.conf (github.com/dmmulroy/.dotfiles):
-- JetBrains Mono (closest free match) in place of MonoLisa, Mocha in place of Macchiato, and Rex's
-- default spacing. Run it once per machine (needs Client: Remote Control on):
--   rex do apply_app_settings
local app_settings = {
	-- Typography and cursor.
	{ "client.setting.font_family", "JetBrains Mono" },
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
-- Keys, carried over from herdr (config.toml) and the Windows Terminal bindings
-- -----------------------------------------------------------------------------

-- Herdr's prefix. Press it twice to send a literal ctrl+b.
-- No ctrl+alt chords: on the es-ES layout ctrl+alt is AltGr.
local P = "ctrl+b>"
rex.bind(P .. "ctrl+b", "pane.send_key", { key = "ctrl+b" })

rex.bind("ctrl+,", "client.settings")
rex.bind("ctrl+shift+b", "client.sidebar.toggle")
rex.bind("ctrl+shift+f", "client.find.open")

-- Panes. hjkl focuses, shift+hjkl moves the pane (a swap for two panes).
for key, direction in pairs({ h = "left", j = "down", k = "up", l = "right" }) do
	rex.bind(P .. key, "pane.focus", { direction = direction })
	rex.bind("ctrl+shift+" .. key, "pane.focus", { direction = direction })
	rex.bind("alt+" .. key, "pane.focus", { direction = direction })
	rex.bind("alt+shift+" .. key, "pane.move", { direction = direction })
end
rex.bind("alt+left", "pane.focus", { direction = "left" })
rex.bind("alt+right", "pane.focus", { direction = "right" })

rex.bind(P .. "v", "pane.split", { direction = "right" })
rex.bind("ctrl+shift+d", "pane.split", { direction = "right" })
rex.bind("ctrl+shift+o", "pane.split", { direction = "right" })
rex.bind(P .. "-", "pane.split", { direction = "down" })
rex.bind("ctrl+shift+-", "pane.split", { direction = "down" })
rex.bind("ctrl+shift+e", "pane.split", { direction = "down" })

rex.bind(P .. "z", "pane.zoom")
rex.bind("ctrl+shift+z", "pane.zoom")
rex.bind("ctrl+shift+x", "pane.close")

-- Tabs.
rex.bind(P .. "c", "client.tab.new")
rex.bind("ctrl+shift+t", "client.tab.new")
rex.bind("f2", "client.tab.rename")
rex.bind("ctrl+shift+w", "client.tab.close")

rex.bind(P .. "p", "client.tab.previous")
rex.bind("ctrl+shift+left", "client.tab.previous")
rex.bind("ctrl+shift+tab", "client.tab.previous")
rex.bind("ctrl+pageup", "client.tab.previous")
rex.bind(P .. "n", "client.tab.next")
rex.bind("ctrl+shift+right", "client.tab.next")
rex.bind("ctrl+tab", "client.tab.next")
rex.bind("ctrl+pagedown", "client.tab.next")

for i = 1, 9 do
	rex.bind(P .. i, "client.tab.goto", { index = i })
	rex.bind("ctrl+" .. i, "client.tab.goto", { index = i })
end

-- Sessions (herdr's workspaces).
rex.bind("ctrl+shift+n", "session.new")
rex.bind("shift+f2", "session.rename")

rex.bind(P .. "ctrl+p", "session.previous")
rex.bind("ctrl+shift+up", "session.previous")
rex.bind("ctrl+shift+pageup", "session.previous")
rex.bind(P .. "ctrl+n", "session.next")
rex.bind("ctrl+shift+down", "session.next")
rex.bind("ctrl+shift+pagedown", "session.next")

-- alt+1..9 picks the nth session in the server's session list.
rex.action({
	name = "session_goto",
	title = "Go to Session by Number",
	category = "Sessions",
	args = { index = "integer" },
	run = function(_, args)
		local list = rex.call("session.list")
		local session = list and list.sessions and list.sessions[args.index]
		if session then
			rex.client.queue("session.select", { session_id = session.session_id })
		end
	end,
})
for i = 1, 9 do
	rex.bind("alt+" .. i, "session_goto", { index = i })
end

-- Terminal input. Windows Terminal sent ^W for ctrl+backspace (delete word).
rex.bind("ctrl+backspace", "pane.send_key", { key = "ctrl+w" })
