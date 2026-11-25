---
name: gorex
description: Open a GoRex tab or pane in Windows for a shell command or an agent working on a task in WSL, or read what another GoRex pane shows. Use only when the user explicitly asks for GoRex.
---

# GoRex

Use the [launcher](open-gorex-tab) from WSL. It opens a named tab, or with `--split-right` or `--split-down` a pane beside the focused one, in the user's running GoRex window. When no GoRex window is listening, it opens a new window instead. It uses the GoRex Start menu shortcut and control folder installed by `~/.dotfiles/packages/gorex/install-windows.sh` and runs in the Windows default WSL distro.

1. Use the requested agent and project directory. Check the agent's `--help` for its interactive startup-prompt syntax; pass the task as one argument, not shell code. Preserve its normal permissions and tool approval settings.
2. Run the launcher with a descriptive title, the absolute WSL project path, and the command as individual arguments. Add `--split-right` or `--split-down` first only when the user asks for a pane or split; the title then applies only if a new window opens. For example, for Pi:

   ```bash
   ~/.agents/skills/gorex/open-gorex-tab 'Pi · Review tests' "$PWD" -- \
     pi 'Review the tests for gaps. Report findings without editing files.'
   ```

3. On `GoRex tab launched in …`, tell the user the tab title, whether it went to the running window or a new one, and what you handed off. This confirms that the WSL shell reached the launch command, not that the agent finished or successfully authenticated. If confirmation times out, inspect the GoRex windows before retrying to avoid duplicate work.

## Read another pane

Use the [pane reader](gorex-pane) to follow an agent or command in another pane:

1. `~/.agents/skills/gorex/gorex-pane list` prints one line per pane: its ID, tab number, `*` for the focused pane, program or title, directory, and seconds since it last printed. Find the pane by its program, title, and directory rather than assuming the focused pane.
2. `~/.agents/skills/gorex/gorex-pane read <pane-id> [lines]` prints the last lines of the pane's screen and scrollback, 80 by default.
3. To wait for an agent, read again after a pause; a pane quiet for several seconds whose last lines show the agent's prompt has likely finished its turn. Read IDs from `list` again after GoRex restarts.

Reading never types into the pane. GoRex has no command to message or answer a pane other than the focused one.

## Limits

With several GoRex windows open, whichever polls first takes each request; the scripts cannot pick one, so `list` shows only the panes of the window that answered. Windows opened before the installer ran do not listen until restarted. Leave launched tabs available for the user to inspect.
