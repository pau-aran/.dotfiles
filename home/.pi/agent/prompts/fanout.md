---
description: Fan this work out to parallel agents in Rex tabs
---
Split this work into independent work units and list them before spawning anything.

Agents run as pi in Rex tabs (`pi --model <provider/id>:<thinking>`), each in its own branch and worktree. For each agent, choose the model that best fits its task from this list. Use the providers in order: personal first, copilot when a personal model is rate-limited or failing, then anthropic, then litellm. If the request below names providers (by number or name, e.g. "providers 1 and 2"), use only those, in that order, and pass the restriction on to the orchestrator.

```yaml
providers:
  1-personal:
    - pi-claude-cli/claude-opus-5-5:medium
    - openai-codex/gpt-6.2-sol:medium
    - antigravity-acp/gemini-4-neon:medium
    - antigravity-acp/gemini-4-hydrogen:high
    - pi-claude-cli/claude-sonnet-5-5:high
  2-copilot:
    - github-copilot/claude-opus-5.5:medium
    - github-copilot/claude-sonnet-5.5:medium
    - github-copilot/gpt-6.2-sol:medium
    - github-copilot/gpt-6.2-astra:medium
    - github-copilot/gemini-4-neon:medium
    - github-copilot/gemini-4-hydrogen:high
    - github-copilot/kimi-k3:high
    - github-copilot/grok-4.7:high
  3-anthropic:
    - anthropic/claude-opus-5-5:medium
    - anthropic/claude-sonnet-5-5:medium
  4-litellm:
    - litellm/deepseek-v4-pro-0813:high
    - litellm/glm-5.3:high
    - litellm/kimi-k3.1-pro:medium
    - litellm/gemini-4-carbon:medium
```

- 2 units or fewer: do them yourself.
- More: spawn one orchestrator. Give it the unit list and the goal, then wait for its final report. Don't read worker output yourself.

The orchestrator:
1. Writes a short contract (interfaces, files each unit owns, checks to run) and one brief per unit.
2. Spawns one worker per unit, all in parallel. Never batch units to need fewer tabs.
3. Workers commit and push each work unit as they finish it.
4. Spawns a reviewer per branch, with a different model from that branch's worker, sends fixes back, merges, runs the checks.
5. Reports once: what merged, what failed, open questions.

$@
