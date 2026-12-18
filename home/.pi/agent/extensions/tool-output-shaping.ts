/**
 * Shapes built-in tool results for model consumption without replacing the tools
 * themselves (preserving Pi's live TUI streaming, renderers, structuredContent,
 * and PI_* session environment):
 *
 * - edit: appends the line-numbered diff (capped at 3,000 chars) to cut post-edit re-reads.
 * - read: prefixes image labels with the requested path when multiple images are read.
 * - bash: collapses carriage-return progress bars and replaces tail-only truncation
 *   with 1/3 head + 2/3 tail from Pi's saved fullOutputPath (with grep/sed hints).
 */

import { closeSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import type {
	ExtensionAPI,
	ToolResultEvent,
	ToolResultEventResult,
} from "@earendil-works/pi-coding-agent";
import { isBashToolResult, isEditToolResult, isReadToolResult } from "@earendil-works/pi-coding-agent";

type BashResult = Extract<ToolResultEvent, { toolName: "bash" }>;
type EditResult = Extract<ToolResultEvent, { toolName: "edit" }>;
type ReadResult = Extract<ToolResultEvent, { toolName: "read" }>;

const EDIT_DIFF_MAX_CHARS = 3_000;
const BASH_MAX_OUTPUT_CHARS = 12_000;
const MAX_FULL_READ_BYTES = 2 * 1024 * 1024;
const HEAD_SLICE_BYTES = 64 * 1024;
const TAIL_SLICE_BYTES = 128 * 1024;

const READ_IMAGE_PREFIX = "Read image file [";
const EXIT_STATUS_RE = /\n\n(Command exited with code \d+)$/;

function patchContent(
	content: ToolResultEvent["content"],
	structuredContent: ToolResultEvent["structuredContent"],
): ToolResultEventResult {
	return structuredContent === undefined ? { content } : { content, structuredContent };
}

function collapseCarriageReturns(text: string): string {
	if (!text.includes("\r")) return text;
	return text
		.replace(/\r\n/g, "\n")
		.split("\n")
		.map((line) => {
			if (!line.includes("\r")) return line;
			const parts = line.split("\r");
			for (let i = parts.length - 1; i >= 0; i--) {
				const part = parts[i];
				if (part !== undefined && part !== "") return part;
			}
			return "";
		})
		.join("\n");
}

function countLines(text: string): number {
	return text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
}

function findHeadEnd(text: string, budget: number): number {
	const nl = text.lastIndexOf("\n", budget);
	return nl < budget / 2 ? budget : nl + 1;
}

function findTailStart(text: string, budget: number): number {
	const rawStart = Math.max(0, text.length - budget);
	const nl = text.indexOf("\n", rawStart);
	return nl === -1 || nl - rawStart > budget / 2 ? rawStart : nl + 1;
}

function formatHints(fullPath: string, totalLines: number | undefined): string {
	const summary = totalLines === undefined ? `Full output: ${fullPath}.` : `Full output (${totalLines} lines): ${fullPath}.`;
	return `${summary} Search with grep -n PATTERN ${fullPath}, or print a range with sed -n 'START,ENDp' ${fullPath}.`;
}

function truncateMiddle(text: string, limit: number, fullPath: string): string {
	if (text.length <= limit) return text;
	const headBudget = Math.floor(limit / 3);
	const tailBudget = limit - headBudget;
	const headEnd = findHeadEnd(text, headBudget);
	const tailStart = findTailStart(text, tailBudget);
	if (headEnd >= tailStart) return text;

	const head = text.slice(0, headEnd);
	const tail = text.slice(tailStart);
	const totalLines = countLines(text);
	const firstOmitted = countLines(head) + (head === "" || head.endsWith("\n") ? 1 : 0);
	const tailStartsNewLine = tail.startsWith("\n") || text[tailStart - 1] === "\n";
	const lastOmitted = Math.max(firstOmitted, totalLines - countLines(tail) + (tailStartsNewLine ? 0 : 1));
	const omittedChars = tailStart - headEnd;
	const leadingNl = head.endsWith("\n") ? "" : "\n";
	const marker = `${leadingNl}[... ${omittedChars} chars omitted (lines ${firstOmitted}-${lastOmitted} of ${totalLines}). ${formatHints(fullPath, totalLines)} ...]\n`;
	return head + marker + tail;
}

function readBoundedSlice(fd: number, offset: number, length: number): string {
	const buffer = Buffer.alloc(length);
	let total = 0;
	while (total < length) {
		const read = readSync(fd, buffer, total, length - total, offset + total);
		if (read <= 0) break;
		total += read;
	}
	return buffer.subarray(0, total).toString("utf8");
}

function formatFromFullOutputFile(fullPath: string, limit: number, totalLinesHint: number | undefined): string | undefined {
	let size: number;
	try {
		size = statSync(fullPath).size;
	} catch {
		return undefined;
	}

	if (size <= MAX_FULL_READ_BYTES) {
		try {
			const collapsed = collapseCarriageReturns(readFileSync(fullPath, "utf8"));
			return truncateMiddle(collapsed, limit, fullPath);
		} catch {
			return undefined;
		}
	}

	let fd: number;
	try {
		fd = openSync(fullPath, "r");
	} catch {
		return undefined;
	}
	try {
		const headSlice = collapseCarriageReturns(readBoundedSlice(fd, 0, Math.min(size, HEAD_SLICE_BYTES)));
		const tailLen = Math.min(size, TAIL_SLICE_BYTES);
		const tailSlice = collapseCarriageReturns(readBoundedSlice(fd, size - tailLen, tailLen));
		const headBudget = Math.floor(limit / 3);
		const tailBudget = limit - headBudget;
		const head = headSlice.slice(0, findHeadEnd(headSlice, Math.min(headBudget, headSlice.length)));
		const tail = tailSlice.slice(findTailStart(tailSlice, Math.min(tailBudget, tailSlice.length)));
		const leadingNl = head.endsWith("\n") ? "" : "\n";
		const marker = `${leadingNl}[... output truncated from ${size} bytes. ${formatHints(fullPath, totalLinesHint)} ...]\n`;
		return head + marker + tail;
	} catch {
		return undefined;
	} finally {
		closeSync(fd);
	}
}

function extractExitStatus(content: ToolResultEvent["content"]): string | undefined {
	for (let i = content.length - 1; i >= 0; i--) {
		const block = content[i];
		if (block?.type !== "text") continue;
		const match = EXIT_STATUS_RE.exec(block.text);
		if (match?.[1]) return match[1];
	}
	return undefined;
}

function shapeEditResult(event: EditResult): ToolResultEventResult | undefined {
	if (event.isError) return undefined;
	const diff = event.details?.diff;
	if (!diff) return undefined;

	const snippet =
		diff.length > EDIT_DIFF_MAX_CHARS
			? `${diff.slice(0, EDIT_DIFF_MAX_CHARS)}\n[... diff truncated; read the file to see the rest]`
			: diff;

	const firstTextIndex = event.content.findIndex((block) => block.type === "text");
	const content =
		firstTextIndex === -1
			? [...event.content, { type: "text" as const, text: snippet }]
			: event.content.map((block, index) =>
					index === firstTextIndex && block.type === "text" ? { ...block, text: `${block.text}\n${snippet}` } : block,
				);

	return patchContent(content, event.structuredContent);
}

function shapeReadResult(event: ReadResult): ToolResultEventResult | undefined {
	const path = event.input.path;
	if (typeof path !== "string" || path.length === 0) return undefined;

	let changed = false;
	const content = event.content.map((block) => {
		if (block.type !== "text" || !block.text.startsWith(READ_IMAGE_PREFIX)) return block;
		changed = true;
		return { ...block, text: `Image ${path} [${block.text.slice(READ_IMAGE_PREFIX.length)}` };
	});

	return changed ? patchContent(content, event.structuredContent) : undefined;
}

function shapeBashResult(event: BashResult): ToolResultEventResult | undefined {
	const fullPath = event.details?.fullOutputPath;
	if (event.details?.truncation?.truncated && fullPath) {
		const reshaped = formatFromFullOutputFile(fullPath, BASH_MAX_OUTPUT_CHARS, event.details.truncation.totalLines);
		if (reshaped !== undefined) {
			const exitStatus = extractExitStatus(event.content);
			const body = reshaped.trim() === "" ? "(no output)" : reshaped.replace(/\n+$/, "");
			const text = exitStatus ? `${body}\n\n${exitStatus}` : body;
			return patchContent([{ type: "text", text }], event.structuredContent);
		}
	}

	let changed = false;
	const content = event.content.map((block) => {
		if (block.type !== "text" || !block.text.includes("\r")) return block;
		const collapsed = collapseCarriageReturns(block.text);
		if (collapsed === block.text) return block;
		changed = true;
		return { ...block, text: collapsed };
	});

	return changed ? patchContent(content, event.structuredContent) : undefined;
}

/**
 * Registers a `tool_result` hook that improves `edit`, `read`, and `bash`
 * tool results for the model while keeping Pi's native tool execution intact.
 *
 * @param pi - The Pi extension API instance.
 */
export default function toolOutputShaping(pi: ExtensionAPI): void {
	pi.on("tool_result", (event) => {
		if (isEditToolResult(event)) return shapeEditResult(event);
		if (isReadToolResult(event)) return shapeReadResult(event);
		if (isBashToolResult(event)) return shapeBashResult(event);
		return undefined;
	});
}
