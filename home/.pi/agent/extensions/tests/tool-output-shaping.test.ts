import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { InMemoryCredentialStore } from "@earendil-works/pi-ai";
import {
	discoverAndLoadExtensions,
	ExtensionRunner,
	ModelRegistry,
	ModelRuntime,
	SessionManager,
	type ToolResultEvent,
} from "@earendil-works/pi-coding-agent";

const extensionPath = join(dirname(fileURLToPath(import.meta.url)), "..", "tool-output-shaping.ts");

async function withRunner(run: (runner: ExtensionRunner, workDir: string) => Promise<void>): Promise<void> {
	const workDir = await mkdtemp(join(tmpdir(), "pi-tool-output-shaping-"));
	try {
		const modelRuntime = await ModelRuntime.create({
			credentials: new InMemoryCredentialStore(),
			modelsPath: null,
			allowModelNetwork: false,
		});
		const loaded = await discoverAndLoadExtensions([extensionPath], workDir, join(workDir, ".agent"));
		assert.deepEqual(loaded.errors, []);

		const runner = new ExtensionRunner(
			loaded.extensions,
			loaded.runtime,
			workDir,
			SessionManager.create(workDir),
			new ModelRegistry(modelRuntime),
		);
		await run(runner, workDir);
	} finally {
		await rm(workDir, { recursive: true, force: true });
	}
}

function firstText(content: ToolResultEvent["content"] | undefined): string {
	const block = content?.find((item) => item.type === "text");
	return block?.type === "text" ? block.text : "";
}

test("edit appends the line-numbered diff, caps huge diffs, skips errors, and preserves structuredContent", async () => {
	await withRunner(async (runner) => {
		const okResult = await runner.emitToolResult({
			type: "tool_result",
			toolName: "edit",
			toolCallId: "e1",
			input: { path: "src/app.ts" },
			content: [{ type: "text", text: "Successfully replaced 1 block(s) in src/app.ts." }],
			details: { diff: " 1 - old\n 1 + new", patch: "", firstChangedLine: 1 },
			structuredContent: { ok: true },
			isError: false,
		});

		assert.equal(firstText(okResult?.content), "Successfully replaced 1 block(s) in src/app.ts.\n 1 - old\n 1 + new");
		assert.deepEqual(okResult?.structuredContent, { ok: true });

		const hugeDiff = "a".repeat(4_000);
		const capped = await runner.emitToolResult({
			type: "tool_result",
			toolName: "edit",
			toolCallId: "e2",
			input: { path: "src/big.ts" },
			content: [{ type: "text", text: "Successfully replaced 1 block(s) in src/big.ts." }],
			details: { diff: hugeDiff, patch: "" },
			isError: false,
		});

		const cappedText = firstText(capped?.content);
		assert.match(cappedText, /\[\.\.\. diff truncated; read the file to see the rest\]$/);
		assert.ok(cappedText.length < 3_200);

		const errResult = await runner.emitToolResult({
			type: "tool_result",
			toolName: "edit",
			toolCallId: "e3",
			input: { path: "src/app.ts" },
			content: [{ type: "text", text: "Could not find oldText" }],
			details: { diff: "should not appear", patch: "" },
			isError: true,
		});
		assert.equal(errResult, undefined);
	});
});

test("read prefixes image labels with the file path safely and leaves text reads untouched", async () => {
	await withRunner(async (runner) => {
		const imageResult = await runner.emitToolResult({
			type: "tool_result",
			toolName: "read",
			toolCallId: "r1",
			input: { path: "charts/cost-$&-v2.png" },
			content: [
				{ type: "text", text: "Read image file [image/png]\n[Image resized]" },
				{ type: "image", data: "AAAA", mimeType: "image/png" },
			],
			details: undefined,
			structuredContent: { kind: "image" },
			isError: false,
		});

		assert.equal(firstText(imageResult?.content), "Image charts/cost-$&-v2.png [image/png]\n[Image resized]");
		assert.equal(imageResult?.content?.[1]?.type, "image");
		assert.deepEqual(imageResult?.structuredContent, { kind: "image" });

		const textResult = await runner.emitToolResult({
			type: "tool_result",
			toolName: "read",
			toolCallId: "r2",
			input: { path: "README.md" },
			content: [{ type: "text", text: "Hello world" }],
			details: undefined,
			isError: false,
		});
		assert.equal(textResult, undefined);
	});
});

test("bash collapses carriage-return progress bars while preserving CRLF lines", async () => {
	await withRunner(async (runner) => {
		const progress = await runner.emitToolResult({
			type: "tool_result",
			toolName: "bash",
			toolCallId: "b1",
			input: { command: "download" },
			content: [{ type: "text", text: "step 1\r\nloading 10%\rloading 50%\rloading 100%\r\ndone\n" }],
			details: undefined,
			structuredContent: { exit_code: 0 },
			isError: false,
		});

		assert.equal(firstText(progress?.content), "step 1\nloading 100%\ndone\n");
		assert.deepEqual(progress?.structuredContent, { exit_code: 0 });

		const clean = await runner.emitToolResult({
			type: "tool_result",
			toolName: "bash",
			toolCallId: "b2",
			input: { command: "echo ok" },
			content: [{ type: "text", text: "ok\n" }],
			details: undefined,
			isError: false,
		});
		assert.equal(clean, undefined);
	});
});

test("bash replaces tail-only truncation with head+tail from fullOutputPath and keeps exit status", async () => {
	await withRunner(async (runner, workDir) => {
		const fullOutputPath = join(workDir, "build.log");
		const lines = [
			"FIRST: error: missing header foo.h",
			...Array.from({ length: 2_500 }, (_, i) => `compile line ${i + 1} padding-for-length`),
			"LAST: Traceback: ValueError",
		];
		await writeFile(fullOutputPath, `${lines.join("\n")}\n`, "utf8");

		const reshaped = await runner.emitToolResult({
			type: "tool_result",
			toolName: "bash",
			toolCallId: "b3",
			input: { command: "make" },
			content: [
				{
					type: "text",
					text: "compile line 2500\nLAST: Traceback: ValueError\n\n[Showing lines 2000-2502 of 2502. Full output: ...]\n\nCommand exited with code 2",
				},
			],
			details: {
				fullOutputPath,
				truncation: {
					content: "",
					truncated: true,
					truncatedBy: "lines",
					totalLines: 2_502,
					totalBytes: 90_000,
					outputLines: 500,
					outputBytes: 18_000,
					lastLinePartial: false,
					firstLineExceedsLimit: false,
					maxLines: 2_000,
					maxBytes: 51_200,
				},
			},
			structuredContent: { exit_code: 2, truncated: true },
			isError: true,
		});

		const text = firstText(reshaped?.content);
		assert.match(text, /^FIRST: error: missing header foo\.h/);
		assert.match(text, /LAST: Traceback: ValueError/);
		assert.match(text, new RegExp(`grep -n PATTERN ${fullOutputPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
		assert.match(text, /sed -n 'START,ENDp'/);
		assert.match(text, /\n\nCommand exited with code 2$/);
		assert.deepEqual(reshaped?.structuredContent, { exit_code: 2, truncated: true });
	});
});

test("bash handles huge >2MiB fullOutputPath via bounded reads and tolerates missing files", async () => {
	await withRunner(async (runner, workDir) => {
		const hugePath = join(workDir, "huge.log");
		const middleChunk = `${"x".repeat(1_000)}\n`.repeat(2_200); // > 2 MiB
		await writeFile(hugePath, `HEAD_MARKER: first failure\n${middleChunk}TAIL_MARKER: final summary\n`, "utf8");

		const hugeResult = await runner.emitToolResult({
			type: "tool_result",
			toolName: "bash",
			toolCallId: "b4",
			input: { command: "noisy" },
			content: [{ type: "text", text: "TAIL_MARKER: final summary\n\nCommand exited with code 1" }],
			details: {
				fullOutputPath: hugePath,
				truncation: {
					content: "",
					truncated: true,
					truncatedBy: "bytes",
					totalLines: 2_202,
					totalBytes: 2_300_000,
					outputLines: 50,
					outputBytes: 51_200,
					lastLinePartial: false,
					firstLineExceedsLimit: false,
					maxLines: 2_000,
					maxBytes: 51_200,
				},
			},
			isError: true,
		});

		const text = firstText(hugeResult?.content);
		assert.match(text, /^HEAD_MARKER: first failure/);
		assert.match(text, /TAIL_MARKER: final summary/);
		assert.match(text, /output truncated from \d+ bytes/);
		assert.match(text, /\n\nCommand exited with code 1$/);

		const missingResult = await runner.emitToolResult({
			type: "tool_result",
			toolName: "bash",
			toolCallId: "b5",
			input: { command: "gone" },
			content: [{ type: "text", text: "10%\r100%\n" }],
			details: {
				fullOutputPath: join(workDir, "does-not-exist.log"),
				truncation: {
					content: "",
					truncated: true,
					truncatedBy: "bytes",
					totalLines: 10,
					totalBytes: 60_000,
					outputLines: 1,
					outputBytes: 10,
					lastLinePartial: false,
					firstLineExceedsLimit: false,
					maxLines: 2_000,
					maxBytes: 51_200,
				},
			},
			isError: false,
		});

		assert.equal(firstText(missingResult?.content), "100%\n");
	});
});
