# Agent-text audit and ablation: report

Inventory and claim-by-claim classification: [`INVENTORY.md`](INVENTORY.md). Pre-registration (committed before any
run): [`PREREG.md`](PREREG.md). Per-replicate scores: [`results.json`](results.json).

## 1. What moved from prose to code

`./dot check` runs all of it; `.github/workflows/check.yml` runs it on every push. Before this work there was no CI and
`npm run check` was **already red on `main`** (a stale test fixture, and a test that only passed after `dot link`).

| Rule that was prose | Now enforced by |
|---|---|
| Never commit credentials, sessions, `settings.json`, `models.json` | `checks/tracked-files.test.mjs`: paths ignored, none tracked, credential-shaped strings rejected |
| Never commit work-specific names | same file, against an opt-in untracked denylist (`~/.config/dotfiles/denylist`) |
| Skills go in `home/.agents/skills`, not `agent/skills` | same file (that path is git-ignored, so a skill there is silently lost) |
| `home/` mirrors `$HOME` via `dot link` | `checks/dot.test.mjs`; it found and fixed a real bug (non-ASCII paths were linked as `"\303\261..."`) |
| Extension layout, `pi.extensions`, ESM everywhere | `checks/pi-extensions.test.mjs` |
| `vendor/herdr-sdk` is generated, don't hand-edit; keep dep pins in sync | `SHA256SUMS` + check; the vendor script refuses to run on pin drift |
| Complexity <= 10, nesting <= 3 | `checks/complexity.test.mjs`, a ratchet: 12 existing violators frozen, may only shrink |
| Rex keys off `ctrl+alt` and `[` `]` | `checks/config.test.mjs` (also: JSON/TOML parse, `pi-packages.txt` format) |
| Skill frontmatter, links, cross-references, user-invoked description form | `checks/skills.test.mjs`, using pi's own `loadSkillsFromDir` |
| "No AI attribution trailers" | pi's `git-interceptor.ts` blocks such commits (see section 4) |

## 2. Scorecard (0-20: 12 hidden probes + 8 blinded judge points)

Agents: `claude-sonnet-5-5`, judge: `claude-opus-5-5`. 18 replicates, all completed; total agent cost $2.21.

| Task | A full | B domain-only | C minimal |
|---|---|---|---|
| T1 save-md extension | 20, 20, 20 (median **20**) | 20, 19, 12 (median **19**) | 20, 20, 20 (median **20**) |
| T2 `dot` tracked files only | 16, 16, 16 (median **16**) | 18, 18, 17 (median **18**) | 18, 18, 18 (median **18**) |

Judge reliability: 10 runs were judged twice (a scorer crash forced a rerun); 9 of 10 totals matched exactly, one moved by 1.

Failures:

- T1-B rep 3 (12): wrote to `process.cwd()` instead of pi's `ctx.cwd`; failed 5 probes. It *had* read `home/.pi/AGENTS.md`.
- T2-A, all 3 (16): a one-line swap to `git ls-files` without `-z`, so non-ASCII paths broke (probe Q5); judge docked quality.
  0 of 6 B/C runs made that mistake. A is the only condition with the "smallest diff / solve only what was asked" working
  rules in context. That is consistent with the extra text causing the failure, but it is a correlation (Fisher exact,
  3/3 vs 0/6: p ~ 0.012), not proof.
- No T2 run in any condition added a test (judge `tests` = 0 throughout), so the 2 judge points for tests are flat across conditions.

## 3. Transcript audit (content-matched tool results, not just paths)

| Text | Available in | Actually read |
|---|---|---|
| root `AGENTS.md` | all 18 (auto-loaded) | auto-loaded; also re-read from disk in 13 runs |
| `home/.pi/AGENTS.md` | 12 (A, B) | 6 of 6 T1 runs; 0 of 6 T2 runs. Reached via the root pointer, yet T1 scored no better than C |
| `home/.config/rex/AGENTS.md` | 12 (A, B) | **never** (no task touched Rex: untested) |
| `home/.pi/agent/AGENTS.md` | 6 (A, in system prompt) | in context in all 6; 2 also re-read it from disk |
| 34 skills | 6 (A, as project skills) | **never**: 0 `SKILL.md` bodies read, 0 Skill invocations |

Leaks: none. No run read a sibling replicate, another condition's file, or history (each replicate was a one-commit repo).
One T2-C run ran `./dot link` against the container's real `$HOME`, noticed, removed what it created, and retested with a
temporary `HOME`. `./dot check` was run in only 2 of 18 runs, though every run's tree passed it.

## 4. Verdicts under the pre-registered rule

| Set | Comparison | T1 | T2 | Verdict |
|---|---|---|---|---|
| D: `home/.pi/AGENTS.md`, Rex `AGENTS.md`, root pointer | B - C | -1 | 0 | **fail: deleted** (npm-install step moved to the README, Rex setup facts into `init.lua`'s header) |
| G: global working rules + skills | A - B | +1 | **-2** | **fail** (rule 3: harm on T2). Per rule 2, these are payload for other projects, so nothing in this repo points to them and the files stay; this evidence covers this repo only |

Rule-level findings in G turned into code, not new prose:

- "No AI attribution trailers" was in A's system prompt and still broken in 4 of 6 A runs (T2: 3 of 3, T1: 1 of 3; the harness's own commit
  instructions win). It is now a block in pi's `git-interceptor.ts` (with tests), and the sentence is deleted.
- The non-ASCII failure is already guarded by `checks/dot.test.mjs` in the real repo (the T2 bases deliberately lacked it).

## 5. Root instructions now (258 bytes, down from 783)

Orientation plus two judgment calls no check can catch: work names live in `~/.bashrc.local`, and one change per commit.
Every run made exactly one commit in every condition, so the commit line was never put to a contrasting test. The root file
was held constant, so the ablation does not measure it.

## Limits

Two tasks, 3 replicates, one agent model. Both tasks are in the pi/shell domain; Rex and Herdr were not exercised.
Skills were judged only as instructions for this repo; their value elsewhere is untested. The judge saw paths and code, so a
diff of the root `AGENTS.md` could in principle have hinted at the condition; no agent edited it.
