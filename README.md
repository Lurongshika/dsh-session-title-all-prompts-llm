# session-title-all-prompts-llm (全消息会话标题) — DSH Plugin

English | [中文](README.zh.md)

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) plugin that retitles a session after **every turn**, replacing the shipped first-prompt provider that summarizes only the first human message.

## Why

DSH's workspace overview for each session is its title (the `session/title` event). The bundled `@deepseek-ai/dsh-session-title-first-prompt-llm` provider registers the `first-prompt` cadence: it summarizes the first human message once and never revisits it. When a long conversation moves away from that first message, the overview goes stale.

This plugin registers the `all-prompts` cadence: the shared title service schedules a new title after each human message, so the overview keeps tracking what the conversation is actually about.

## How it works

- Uses the shared [`@deepseek-ai/dsh-session-title-llm`](https://github.com/deepseek-ai/deepseek-harness) policy — route resolution, JSON framing, a language-aware title instruction, input/output budgets, timeout and cancellation, and normalized output.
- Registers with `automatic: "all-prompts"`.
- Picks a representative message window per revision: always the first message (the topic anchor) plus the newest messages, dropping the oldest middle messages first so the framed input never exceeds `maxInputBytes` and retitling does not silently fail on long conversations.

## Installation

1. Copy `session-title-all-prompts-llm.mjs` into your profile directory, for example `$DSH_HOME/profiles/web/plugins/session-title-all-prompts-llm.mjs`.
2. In that profile's `cordis.patch.yml`, disable the first-prompt row and insert this one:

   ```yaml
   - id: session-title-llm
     disabled: true

   - insert:
       - id: session-title-all-prompts-llm
         name: ./plugins/session-title-all-prompts-llm.mjs
         config:
           targetWords: 5
           targetCjkCharacters: 10
           maxInputBytes: 24000
           maxOutputTokens: 64
           timeoutMs: 60000
   ```

3. Restart `dsh web`. The session-title service accepts one provider at a time and the registration is tied to the service's lifecycle, so a clean swap needs a full restart — not just an HMR reload of `cordis.patch.yml`.

## Configuration

| Key | Meaning |
| --- | --- |
| `targetWords` | Target word count for non-CJK titles. |
| `targetCjkCharacters` | Target character count for Chinese, Japanese, or Korean titles. |
| `maxInputBytes` | UTF-8 byte ceiling for the framed JSON of the selected messages. |
| `maxOutputTokens` | Token cap for the auxiliary title request. |
| `timeoutMs` | End-to-end deadline for one title request. |
| `provider`, `model` | Optional explicit route; supply both or neither. Omit both to inherit the current session's route. |

## Notes

- Only human text messages are eligible, matching the title service's rule.
- Existing sessions are retitled when they next receive a human message; history is not rewritten retroactively.
- An explicit user rename pins the title; later automatic revisions stop until an explicit refresh.
