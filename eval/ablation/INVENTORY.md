# Agent-facing text inventory

Snapshot: `596f3b1` (before this work). 87 Markdown/agent-metadata files, 311,122 bytes. The repo has no
`.cursor/rules`, `CLAUDE.md`, or architecture/spec docs.

Classes: **restates** (code, config, or layout already says it: delete), **enforce** (a check can
catch it: convert, then delete the prose), **judgment** (no check can catch it: keep only if concise).

## Repo-facing instructions (claim by claim)

### `AGENTS.md` (783 B → 381 B after pruning → 258 B after the ablation)

| Claim | Class | Now |
|---|---|---|
| "Personal dotfiles" | restates (README) | deleted |
| `home/` mirrors `$HOME`, `./dot link` symlinks each file | restates (`dot`); behaviour now tested (`checks/dot.test.mjs`) | kept as the one orientation line |
| Where-to-look table, 7 rows | restates (directory layout) | deleted; the two rows that point at nested docs became one pointer line (set D), which the ablation then deleted |
| Never commit credentials, sessions, `settings.json`, `models.json` | enforce | `checks/tracked-files.test.mjs` (ignored + untracked + secret patterns); deleted |
| Never commit work-specific hosts, accounts, client names | judgment (partly enforce: opt-in untracked denylist check) | kept |
| One change per commit | judgment | kept |
| (new) `./dot check` runs every check; CI runs it | pointer to the gate | added |

### `home/.pi/AGENTS.md` (2,819 B → 314 B after pruning → deleted by the ablation)

| Claim | Class | Now |
|---|---|---|
| npm workspace, TypeScript, ESM only | restates `package.json`; ESM enforced | deleted |
| 13-line structure tree | restates layout (a cache that goes stale) | deleted |
| Skills live in `home/.agents/skills`, not `agent/skills` | enforce | check: `home/.pi/agent/skills` must not exist (it is git-ignored, so a skill written there is silently lost) |
| Package extension needs `package.json` with `pi.extensions` | enforce | `checks/pi-extensions.test.mjs` |
| Standalone extension is `<name>.ts`; secret masking is `cloak.json`; pi packages in `pi-packages.txt` | restates layout | deleted (`pi-packages.txt` format now checked) |
| Type-check and test with `npm run check` | restates `package.json` | superseded by `./dot check` |
| Install from `~/.dotfiles/home/.pi`, not `~/.pi` | judgment (symlink gotcha) | kept (D) |
| `node_modules/` is gitignored; "Not tracked" list | restates `.gitignore`; enforced | deleted |
| `/reload` in pi after changing extension code | judgment | kept (D) |
| Shared deps at the root, one extension's in its own `package.json` | judgment | kept (D) |
| `vendor/herdr-sdk` is generated, do not hand-edit | enforce | `SHA256SUMS` written by the vendor script and verified by a check |

### `home/.config/rex/AGENTS.md` (1,765 B → 885 B after pruning → deleted by the ablation; facts moved into `init.lua`'s header)

| Claim | Class | Now |
|---|---|---|
| Lua 5.1 config, linked by `dot` | restates | deleted |
| WSL server vs Windows app, `%APPDATA%\rex\init.lua` `dofile` line, Windows cannot follow the symlink | judgment (machine setup no file shows) | kept (D) |
| Layout: `init.lua`, palette file | restates | deleted |
| Keys off `ctrl+alt` (AltGr) and `[` `]` | enforce | `checks/config.test.mjs` |
| `config.ini` not hand-editable; use `app_settings` + `rex do apply_app_settings`; values from `rex actions --json` | judgment, partly duplicated in `init.lua` comments | kept, compressed (D) |
| Fonts and palettes listed only at launch; quit from the tray | judgment | kept (D) |
| After-editing commands | duplicated with the `init.lua` header for WSL; the Windows `rex.com` part is unique | kept, one line (D) |

Flag: this file and `herdr/SKILL.md` hard-code `/mnt/c/Users/<account>` and `/home/<user>` paths. Whether the
account name is "work-specific" is a judgment call; the opt-in denylist check can enforce it if you list it.

### Other docs

| File | Bytes | Class | Now |
|---|---|---|---|
| `home/.pi/agent/AGENTS.md` | 1,561 | payload: pi's global rules for every project (set G) | complexity/nesting rule is now also a ratchet check *here* (12 existing violations frozen); prose kept for other repos |
| `README.md` | 1,021 | human docs | `dot check` added |
| `herdr-codemode/README.md` | 3,423 | human docs; one claim **stale** (vendor default path), annotations list and Checks section restate code, "keep pins in sync" enforceable | stale line fixed; restatements deleted; pin sync now enforced by the vendor script |
| `save-md/README.md` | 491 | human docs | kept |
| `herdr-sdk/VENDORED.md` | 273 | generated provenance; "do not edit" enforceable | phrase deleted (checksums enforce it) |
| `coding-standards/UPSTREAM.md` | 3,088 | provenance, never referenced by any skill (never loaded); "Trimmed personal skills" section was **stale** (said `explainer` remains; it was replaced by `show-me`) | stale section deleted |

## Skills (`home/.agents/skills`, 79 files, 298,986 B)

Skills are **payload**: `dot link` puts them in `~/.agents/skills`, where pi loads them for every project. Their prose
is guidance for work elsewhere, so it is judgment by construction. What is mechanical is now checked
(`checks/skills.test.mjs`):

- pi's own loader (`loadSkillsFromDir`) loads all 34 with zero diagnostics; names match directories.
- Relative links and `references/` / `scripts/` paths resolve; every "`x` skill" names an existing skill.
- User-invoked skills (`disable-model-invocation: true`) carry a one-line summary. Six (`architect`, `arena`,
  `blast-radius`, `interrogate`, `technical-writing`, `why`) had trigger lists in a description the model never
  sees, against `writing-for-agents/SKILL-MECHANICS.md`; fixed.
- Always-loaded cost, measured with pi's `formatSkillsForPrompt`: 6,989 bytes per turn for 17 model-invoked
  skill descriptions. The other 17 cost nothing until typed.
- `agents/openai.yaml` (13 files): Codex UI metadata, not read by pi or Claude Code.
