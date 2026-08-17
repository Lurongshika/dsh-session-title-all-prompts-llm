# session-title-all-prompts-llm（全消息会话标题）— DSH Plugin

[English](README.md) | 中文

一个 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件：在**每一轮对话结束后**重新生成会话标题，取代官方只总结第一条用户消息的首消息提供方。

## 为什么

DSH 工作区里每个会话的概览就是它的标题（`session/title` 事件）。内置的 `@deepseek-ai/dsh-session-title-first-prompt-llm` 注册的是 `first-prompt` 节奏：只对第一条用户消息总结一次，之后不再更新。当长对话的大部分内容偏离第一条消息时，概览就过时了。

本插件注册 `all-prompts` 节奏：共享的标题服务会在每条用户消息之后安排一次新的标题生成，让概览始终跟得上对话的实际内容。

## 工作原理

- 复用共享库 [`@deepseek-ai/dsh-session-title-llm`](https://github.com/deepseek-ai/deepseek-harness) 的策略——路由解析、JSON 封装、语言感知的标题指令、输入/输出预算、超时与取消、以及输出规范化。
- 以 `automatic: "all-prompts"` 注册。
- 每次修订挑选有代表性的消息窗口：始终保留第一条消息（话题锚点）+ 最新的若干条消息，优先丢弃中间最旧的部分，使封装后的输入不超过 `maxInputBytes`，长对话也不会因超预算而静默失败。

## 安装

1. 把 `session-title-all-prompts-llm.mjs` 复制到你的 profile 目录，例如 `$DSH_HOME/profiles/web/plugins/session-title-all-prompts-llm.mjs`。
2. 在该 profile 的 `cordis.patch.yml` 中禁用首消息那一行，并插入本插件：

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

3. 重启 `dsh web`。会话标题服务一次只接受一个提供方，且注册挂在服务生命周期上，因此要干净地换掉提供方需要一次完整重启——仅靠 `cordis.patch.yml` 的 HMR 热重载不够。

## 配置

| 键 | 含义 |
| --- | --- |
| `targetWords` | 非 CJK 标题的目标词数。 |
| `targetCjkCharacters` | 中文/日文/韩文标题的目标字符数。 |
| `maxInputBytes` | 所选消息封装成 JSON 后的 UTF-8 字节上限。 |
| `maxOutputTokens` | 辅助标题请求的 token 上限。 |
| `timeoutMs` | 单次标题请求的端到端时限。 |
| `provider`、`model` | 可选的显式路由；二者同时提供或同时省略。同时省略则继承当前会话的路由。 |

## 说明

- 只有含文本的用户消息符合条件，与标题服务的规则一致。
- 已有会话在下一次收到用户消息时才会重新生成标题；历史不会追溯改写。
- 用户手动重命名会钉住标题；之后自动修订停止，直到显式刷新。
