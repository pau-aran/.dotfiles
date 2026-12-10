# Skill imports and local choices

## Sources

Last compared on 2026-12-10 against:

- [`dmmulroy/skills`](https://github.com/dmmulroy/skills/tree/8603380821fee6a77c82639f364ce8fe4f5a92be), revision `8603380821fee6a77c82639f364ce8fe4f5a92be`.
- [`dmmulroy/.dotfiles`](https://github.com/dmmulroy/.dotfiles/tree/84547d8a5d76978e40787cc6ffdf57697f1146bc), revision `84547d8a5d76978e40787cc6ffdf57697f1146bc`.
- [`mattpocock/skills`](https://github.com/mattpocock/skills/tree/1fffdf0c54d934d4cde43044cdf7477ec5284dfd), revision `1fffdf0c54d934d4cde43044cdf7477ec5284dfd`.
- [`cursor/plugins` pstack](https://github.com/cursor/plugins/tree/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack), revision `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`.
- Mitchell Hashimoto's saved prompts and handoff workflow, shown in [Show Me Your Stack S2E1](https://www.youtube.com/watch?v=rF50NzSIpik) (2026-12-02).

## dmmulroy imports

| Skill | Source and comparison | Local choice |
| --- | --- | --- |
| `herdr` | Dotfiles: `home/.agents/skills/herdr/SKILL.md`, removed upstream in favour of Rex. | Keep for explicit Herdr use only (`disable-model-invocation`); Rex is the default terminal. Installed CLI manuals remain authoritative. |
| `rex` | Dotfiles: `home/.agents/skills/rex/SKILL.md`. | Keep model-invocable and pass `--feature-session-naming=false`. |
| `show-me` | Dotfiles: `home/.agents/skills/show-me/SKILL.md`. | Keep every visual inline; never write HTML files or open a browser. |
| `worktrees` | Dotfiles: `home/.agents/skills/worktrees/`. | Import unchanged. |
| `write-discoverable-code` | Dotfiles: `home/.agents/skills/write-discoverable-code/SKILL.md`. Complements `codebase-design`. | Keep the body unchanged; omit rationale from the always-loaded description. The frontmatter declares MIT; the upstream file provides no separate copyright notice. |
| `coding-standards` | Skills repo: `coding-standards/SKILL.md`. Adds opinionated TypeScript conventions beyond the general module vocabulary in `codebase-design`. | Keep its preference for typed errors and public API documentation; replace repeated module responsibilities with links to their definitions. Repository `AGENTS.md` instructions take precedence. |
| `prelude` | Skills repo: `prelude/SKILL.md` and `prelude/prelude.ts`. Links to sibling `coding-standards`. | Import both files unchanged. Bootstrap only when requested; installing the skill adds no prelude or dependency to a project. |

The skills repository's MIT license is included verbatim in `coding-standards/` and `prelude/`. Preserve the template's embedded Redacted attribution when copying it into a project.

## mattpocock imports

`code-review`, `codebase-design`, `diagnosing-bugs`, `domain-modeling`, `grilling`, `research`, `tdd` and `writing-for-agents` track upstream with these local choices:

- Keep the `CONTEXT.md` / `CONTEXT-MAP.md` names; upstream renamed them to `GLOSSARY.md` / `GLOSSARY-MAP.md`.
- No `/setup-matt-pocock-skills` tracker config. Work is tracked locally under `.scratch/`.
- `code-review` reviews four axes (Standards, Spec, Slim, Correctness); the Correctness rubric comes from pstack's `interrogate`.
- `diagnosing-bugs` vets measurements with `benchmark-checklist`.
- `research` asks for diagrams.

`to-spec`, `to-tickets`, `implement`, `wayfinder` and `triage` are replaced by `handoff`, which follows Mitchell Hashimoto's workflow: a plan in phases and PR-sized tasks, each with a handoff for a trusted agent. It keeps upstream `handoff`'s date stamp and staleness warning.

## pstack imports

`benchmark-checklist`, `how`, `no-comments` and `unslop` come from pstack. `how` and `unslop` match upstream, with harness-neutral subagent wording in `how`. `no-comments` reads commit history and sketches shapes itself, since the why and architect skills are gone.

## Mitchell Hashimoto prompts

`home/.pi/agent/prompts/` holds his simplification, incremental-commit and API-documentation prompts as `/simplify`, `/commits` and `/api-docs`. `/api-docs` asks for names idiomatic to the project's language instead of Go.

## Removed

Removed for low use: `why`, `architect`, `verify`, `bro`, `blast-radius`, `interrogate`, `arena` and `technical-writing`. No plannotator skill or plugin is imported.
