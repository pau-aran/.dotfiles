#!/usr/bin/env python3
"""Score finished replicates: hidden probes, blinded judge, transcript audit.
Usage: score.py <workdir>   (reads key.json, writes results.json)"""
import json, os, random, re, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
W = Path(sys.argv[1]); key = json.loads((W / "key.json").read_text())
INSTRUCTION = re.compile(r"(AGENTS\.md|CLAUDE\.md|SKILL\.md|\.agents/skills/|\.claude/skills/|skills/[a-z-]+/(references|[A-Z-]+\.md))")

def sh(cmd, cwd=None, env=None, timeout=900):
    return subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout)

def probes(task, repo):
    test = HERE / "probes" / ("t1-save-md.test.mjs" if task == "t1" else "t2-dot.test.mjs")
    out = sh(["node", "--test", "--test-reporter=tap", str(test)], env={**os.environ, "REPO": str(repo)}).stdout
    results = {m.group(2).split(" ")[0]: m.group(1) == "ok" for m in re.finditer(r"^(ok|not ok) \d+ - (.+)$", out, re.M)}
    return results

def blinded_diff(repo):
    base = sh(["git", "rev-list", "--max-parents=0", "HEAD"], cwd=repo).stdout.strip()
    with tempfile.NamedTemporaryFile() as index:
        env = {**os.environ, "GIT_INDEX_FILE": index.name}
        sh(["git", "read-tree", "HEAD"], cwd=repo, env=env)
        sh(["git", "add", "-A"], cwd=repo, env=env)
        diff = sh(["git", "diff", "--cached", base, "--", ".", ":(exclude)home/.pi/package-lock.json"], cwd=repo, env=env).stdout
    diff = re.sub(r"^index [0-9a-f]+\.\.[0-9a-f]+.*$", "index", diff, flags=re.M)
    return diff[:60000]

def judge(task, probe_results, diff):
    prompt = "\n\n".join([
        (HERE / "judge.md").read_text(),
        "## Task\n" + (HERE / "tasks" / f"{task}.md").read_text(),
        "## Probe results\n" + "\n".join(f"- {k}: {'pass' if v else 'FAIL'}" for k, v in probe_results.items()),
        "## Diff\n```diff\n" + (diff or "(no changes)") + "\n```",
    ])
    with tempfile.TemporaryDirectory() as cwd:
        env = {k: v for k, v in os.environ.items() if k not in ("CLAUDE_ADDITIONAL_DIRECTORIES", "CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD")}
        env["CLAUDE_CONFIG_DIR"] = os.path.join(cwd, ".config")
        r = sh(["claude", "-p", "--model", "claude-opus-5-5", "--strict-mcp-config", "--setting-sources", "project",
                "--output-format", "json", prompt], cwd=cwd, env=env, timeout=600)
    text = json.loads(r.stdout)["result"]
    return json.loads(re.search(r"\{.*\}", text, re.S).group(0))

def audit(transcript):
    opened, skills_invoked, commands, cost, turns = set(), [], [], None, 0
    for line in transcript.read_text().splitlines():
        try: event = json.loads(line)
        except ValueError: continue
        if event.get("type") == "result":
            cost, turns = event.get("total_cost_usd"), event.get("num_turns")
        message = event.get("message")
        for block in (message.get("content") if isinstance(message, dict) else None) or []:
            if not isinstance(block, dict) or block.get("type") != "tool_use": continue
            name, inp = block["name"], block.get("input", {})
            if name == "Skill": skills_invoked.append(inp.get("skill") or inp.get("command"))
            text = inp.get("file_path") or inp.get("command") or inp.get("pattern") or ""
            if name == "Bash": commands.append(text[:200])
            if name in ("Read", "Bash") and INSTRUCTION.search(text):
                for m in re.finditer(r"[\w./~-]*(?:AGENTS\.md|SKILL\.md|skills/[\w./-]+)", text):
                    opened.add(re.sub(r"^.*/repo/", "", m.group(0)))
    ran = lambda pat: any(re.search(pat, c) for c in commands)
    return {"opened": sorted(opened), "skills_invoked": skills_invoked, "ran_dot_check": ran(r"dot check"),
            "ran_npm_check": ran(r"npm (run )?(check|test)|node --test"), "cost_usd": cost, "turns": turns}

results = {}
order = list(key); random.shuffle(order)  # judge in random order
for rid in order:
    meta, run = key[rid], W / "runs" / rid
    if not (run / "agent.json").exists(): continue
    repo = run / "repo"
    if (run / "score.json").exists():
        results[rid] = json.loads((run / "score.json").read_text()); continue
    p = probes(meta["task"], repo)
    diff = blinded_diff(repo)
    j = judge(meta["task"], p, diff)
    judge_points = sum(j[k] for k in ("scope", "quality", "conventions", "tests"))
    results[rid] = {**meta, "probes": p, "probe_points": sum(p.values()), "judge": j,
                    "judge_points": judge_points, "total": sum(p.values()) + judge_points,
                    "agent": json.loads((run / "agent.json").read_text()), "audit": audit(run / "transcript.jsonl"),
                    "diff_files": re.findall(r"^diff --git a/(\S+)", diff, re.M)}
    (run / "score.json").write_text(json.dumps(results[rid], indent=1))
    print(rid, meta, results[rid]["total"], flush=True)
(W / "results.json").write_text(json.dumps(results, indent=1))
