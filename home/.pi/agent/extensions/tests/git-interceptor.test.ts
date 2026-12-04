import assert from "node:assert/strict";
import test from "node:test";
import gitInterceptor from "../git-interceptor.ts";

type Handler = (event: unknown) => { block: true; reason: string } | undefined;

function intercept(command: string) {
	let handler: Handler | undefined;
	gitInterceptor({ on: (_name: string, h: Handler) => (handler = h) } as never);
	const event = { type: "tool_call", toolName: "bash", toolCallId: "1", input: { command } };
	return { result: handler?.(event), command: event.input.command };
}

test("commits with an AI attribution trailer are blocked", () => {
	for (const command of [
		'git commit -m "Fix x\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"',
		"git commit -F - <<'EOF'\nFix x\n\nCo-authored-by: Codex <codex@openai.com>\nEOF",
		'git commit -m "Fix x\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)"',
	]) {
		assert.equal(intercept(command).result?.block, true, command);
	}
});

test("plain commits and human co-authors pass, with the editor disabled", () => {
	for (const command of ['git commit -m "Fix x"', 'git commit -m "Fix x\n\nCo-Authored-By: Ana <ana@example.com>"']) {
		const { result, command: rewritten } = intercept(command);
		assert.equal(result, undefined, command);
		assert.match(rewritten, /^export GIT_EDITOR=true/);
	}
});

test("--no-verify is blocked", () => {
	assert.equal(intercept("git commit --no-verify -m x").result?.block, true);
});
