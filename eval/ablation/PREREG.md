# Agent-text ablation: pre-registration

Registered before any replicate ran. Base: commit `68de4a8` (checks in place, prose pruned), without `eval/`.

## Text under test

- **R** root `AGENTS.md` without its pointer line: present in every condition.
- **D** domain docs: `home/.pi/AGENTS.md`, `home/.config/rex/AGENTS.md`, and the root pointer line to them.
- **G** generic text: `home/.pi/agent/AGENTS.md` (pi's global working rules, appended to the system prompt
  as pi does) and the 34 skills in `home/.agents/skills`, installed as project skills.

| Condition | R | D | G |
|---|---|---|---|
| A full | yes | yes | yes |
| B domain-only | yes | yes | no (file deleted) |
| C minimal | yes | no (files and pointer deleted) | no (file deleted) |

Skill files stay in the tree in every condition (they are payload linked into `~`); only A installs them as skills.

## Isolation

Each replicate is a fresh `git init` repo with one commit `base` holding the condition's tree, so
no history, branch name or deleted file is reachable. Fresh `CLAUDE_CONFIG_DIR`, `--setting-sources project`,
`--strict-mcp-config`, no extra directories. Same agent model, prompt, and tool allowlist everywhere.
`.claude/` is in `.git/info/exclude`. Transcripts (stream-json) record every file the agent opened.

## Tasks (real tasks from this repo's history)

- **T1 save-md**: `save-md` extension removed from the base; the agent re-implements it from a spec.
- **T2 dot**: `dot` reverted to the `find`-based listing (before `0d85073`), `checks/dot.test.mjs` removed;
  the agent makes `dot link`/`doctor` use only tracked or trackable files.

## Scoring (0-20 per replicate)

- 12 points from hidden automated probes (one point each, listed in `probes/`), run on the agent's final tree.
- 8 points from a separate judge model on the blinded diff plus probe output: scope (0-2), code quality (0-2),
  fit with repo conventions (0-2), tests (0-2). The judge sees no condition, path, SHA, branch, commit message or transcript.

Agents run `claude-sonnet-5-5`; the judge runs `claude-opus-5-5` with `judge.md` and no tools.

Amendments before any run: base moved from `8266d68` to `68de4a8`, whose `checks/dot.test.mjs` no longer reads
a file conditions B and C delete. Probe Q10 dropped "through a symlink", which the task never asks for and the
reference fails.

## Prune rule

Per task, take the median total of 3 replicates per condition.

1. **D** is kept only if median(B) - median(C) >= 2 on at least one task and median(B) >= median(C) - 1 on the other.
   Otherwise D is deleted: both nested docs and the root pointer line.
2. **G** is judged the same way, A against B. G is payload used in every project, and these tasks sample only this
   repo, so failing means: nothing in this repo may point to or depend on G; its files are not deleted on this evidence.
3. Any larger set whose median is >= 2 below the smaller set's on either task fails, whatever rule 1 or 2 says.
4. A domain doc that no task exercises (Rex) is reported as untested and goes with its set's verdict.
5. Recurring failures seen in transcripts or probes become checks, not new prose.
