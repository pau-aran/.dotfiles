---
name: handoff
description: Write a handoff for another highly capable, trusted agent, either one task or a plan split into phases and PR-sized tasks with a handoff each. Also runs a task from such a plan ("do P1 T1").
argument-hint: "What will the next agent work on?"
disable-model-invocation: true
---

Write a handoff for another highly capable, trusted agent. Don't be overly defensive: leave out blanket guardrails such as "never modify any other files". State only the constraints the work really has, and trust the agent.

Start the document with the date and time you wrote it, and tell the next agent that every claim was true then but may have moved on: check any state (branches, PRs, issues) before acting on it.

If the user passed arguments, treat them as what the next agent will work on and tailor the document to it.

## One task

When the work fits one agent session, write one handoff (below) to the OS temp directory (`$TMPDIR`, else `/tmp`), not the workspace.

## A plan

When the work is bigger, write a plan to `.scratch/<slug>/plan.md`:

- **Scope**: what is in, and what is out.
- **Design** and **Decisions**, each with its reason.
- **Phases** `P1`, `P2`, …, each ending in something that ships, each with a `Status:` line (`open`, `in progress`, or `complete <date>`).
- **Tasks** `T1`, `T2`, … inside each phase. A task is PR-sized: small enough to review, large enough to ship incremental value. Give each a size (S, M, L) and say which tasks run in parallel and which wait for others.
- **A handoff per task**, so the user can say "do P1 T1".

## Each handoff

- **What you are building**: two or three sentences, the code it touches, and what must keep behaving as before.
- **Read first**: the plan sections that say why, the files to read end to end, and the repo's `AGENTS.md`.
- **Build this**: the change, concretely.
- **Done when**: the commands and tests that prove it.
- **Suggested skills**: which skills the next agent should load.

Reference specs, ADRs, issues and commits by path or URL instead of copying them. Redact API keys, passwords and personal data.

## Running a task

When the user says "do P1 T1", read the plan and that task's handoff, state the task's title, and build it, using the `tdd` skill at the seams the handoff names. Commit to the current branch, then run the `code-review` skill and commit any fixes on top. Set the task's status in the plan.
