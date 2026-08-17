import z from "@deepseek-ai/schemastery";
import { SessionTitleLlmConfigFields, registerSessionTitleLlmProvider } from "@deepseek-ai/dsh-session-title-llm";

/**
 * All-prompts session-title provider for DeepSeek Harness.
 *
 * `@deepseek-ai/dsh-session-title-first-prompt-llm` titles a session from its
 * first human message and never revisits it, so a long session whose bulk is
 * no longer about that first message keeps a stale workspace overview.
 *
 * This plugin registers the `all-prompts` cadence instead: the shared title
 * service schedules a regeneration after every new human message, so the
 * overview re-summarizes the conversation as it evolves.
 */

/** Cordis plugin name. */
const name = "session-title-all-prompts-llm";

/** Services this plugin requires before it can register its provider. */
const inject = ["sessionTitle", "llm", "sessions"];

/** Loader schema, identical to the first-prompt provider. */
const Config = z.object({
	targetWords: SessionTitleLlmConfigFields.targetWords,
	targetCjkCharacters: SessionTitleLlmConfigFields.targetCjkCharacters,
	maxInputBytes: SessionTitleLlmConfigFields.maxInputBytes,
	maxOutputTokens: SessionTitleLlmConfigFields.maxOutputTokens,
	timeoutMs: SessionTitleLlmConfigFields.timeoutMs,
	provider: SessionTitleLlmConfigFields.provider,
	model: SessionTitleLlmConfigFields.model
});

/**
 * The fixed framing prefix `@deepseek-ai/dsh-session-title-llm` prepends to
 * the JSON message array before it measures the input against `maxInputBytes`.
 * Repeating it here keeps the selector's budget check identical to the helper's.
 */
const FRAME_PREFIX = "Generate the session title from this JSON array of human messages:\n";

/** Bytes of the exact framed input the title helper would measure. */
function framedBytes(messages) {
	return Buffer.byteLength(FRAME_PREFIX + JSON.stringify(messages), "utf8");
}

/**
 * Pick the messages that best represent the session for one title revision.
 *
 * Always keep the first message as the topic anchor, then keep the newest
 * messages until the framed input reaches the configured byte budget, dropping
 * the oldest middle messages first. The selection therefore tracks both where
 * the session started and where it is now, and it never exceeds `maxInputBytes`,
 * so retitling does not silently fail on long conversations.
 *
 * @param messages - eligible human messages in log order.
 * @param maxInputBytes - configured input ceiling for one title request.
 * @returns the selected messages, back in ascending seq order.
 */
function selectMessages(messages, maxInputBytes) {
	if (messages.length === 0) throw new Error("all-prompts title provider requires at least one human message");
	const selected = [messages[0]];
	for (let index = messages.length - 1; index >= 1; index--) {
		const candidate = [...selected, messages[index]];
		if (framedBytes(candidate) > maxInputBytes) break;
		selected.push(messages[index]);
	}
	selected.sort((a, b) => a.seq - b.seq);
	return selected;
}

/**
 * Register the all-prompts provider through the shared LLM policy.
 * @param ctx - context exposing session-title, LLM, and session services.
 * @param config - required route, target, byte, token, and timeout policy.
 */
function apply(ctx, config) {
	const maxInputBytes = config.maxInputBytes;
	registerSessionTitleLlmProvider(ctx, config, name, "all-prompts", (messages) => {
		return selectMessages(messages, maxInputBytes);
	});
}

export { Config, apply, inject, name };
