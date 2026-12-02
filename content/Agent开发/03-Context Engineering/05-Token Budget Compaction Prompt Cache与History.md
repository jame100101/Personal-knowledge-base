# Token Budget、Compaction、Prompt Cache 与 History

上下文窗口再大，也不适合把全部历史永久往里加。先给回答和工具结果留空间，再决定哪些旧内容保留、压缩或按需取回。缓存解决重复输入的成本问题，压缩解决材料长度问题，两者不是同一件事。

> **版本与资料依据**
> - `last_verified`: `2026-12-02`
> - `version_scope`: `provider-neutral; cache APIs vary by provider`
> - `source_type`: `official-provider-docs + runnable-repo-tests`
> - `stability`: `version-sensitive`

## 先分清：保存过，不等于这一轮看得到

回到贯穿全线的「带出处核验的知识库助手」。用户先问了 MCP 的握手变化，助手查到 `[E1]`；接着追问超时重试会不会多写记录，又查到 `[E2]`；再追问导出格式，又拉回一大段原文。几轮下来，原始搜索片段把窗口占满了，你把早期的工具返回整段裁掉，结果模型在总结时不仅忘了最初“只引用公开文章”的限制，还把 `[E1]` 的编号写丢了。

**History（历史记录）是程序存下来的完整过程，Context（上下文）是这一轮真正发给模型的输入材料。** 磁盘或数据库里还留着十段原文，不代表模型这一轮看得到它们。

Compaction（上下文压缩）可以理解成“给下一棒同事写交接单”。一份能接着干活的交接单，必须写清当前目标还差什么、哪些约束不能破、已经查过哪些关键词（包括没搜到的）、以及拿到了哪些证据编号 `[E1]`、`[E2]`。只写一句“已搜索知识库”毫无用处，因为模型下一轮很可能会把失败过的词再搜一遍。

Prompt Cache（提示词缓存）解决的是另一件事：把多次请求开头完全相同的系统规则和工具列表缓存下来，降低重复输入的处理成本和首字延迟。具体命中门槛、存活时间和计费规则取决于所用服务商，它不替你保存业务事实，也不能为了追求命中率而把已经过期的工具权限硬留在前缀里。

## 1. Budget 是分配策略

先为输出和工具回填留出硬余量，再给约束、当前任务、代码证据、history、retrieval 分配预算。`window - prompt = output` 只是容量关系；真正的预算还需考虑并行分支、重试和成本上限。

```text
input_budget = context_window
             - reserved_output
             - tool_protocol_margin
             - provider_safety_margin
```

## 2. Compaction 不是简单截断

压缩顺序通常是：去重 → 移除可重取的大输出 → 保留决定/错误/未完成项 → 对旧 history 结构化摘要 → 必要时窗口化。摘要必须记录生成版本与源范围，并保存原始 trace 的可追溯引用。

需要保留：当前目标、不可变约束、已做决定及理由、未解决错误、artifact 地址、permission、stop/cancel 状态。可以外置：重复工具输出、已成功且可重建的中间日志、与当前分支无关的旧讨论。

## 3. Prompt Cache 布局

Cache 是 provider/runtime 能力而不是通用语义保证。常见策略：稳定 instruction/tool catalog 前缀保持字节级稳定；易变时间戳、当前 observation 放后；tool 列表使用确定排序；记录 cache key 与命中指标。不要为追求命中把过期权限或旧 schema 固定下来。

## 4. History 管理

历史记录按时间保存用户消息、模型响应、工具结果和控制事件。工具调用与结果要用 ID 对应，重试要记录次数，压缩后也要知道摘要来自哪一段原文。这样才能复盘和恢复。保存了这些事件，并不意味着已经完成了长期记忆的筛选与管理。

## 5. Failure modes

- lost constraint：摘要丢失验收条件；
- stale cache：权限或工具 schema 已变化；
- orphan tool result：压缩后 result 找不到 call；
- summary drift：多轮摘要逐渐改写事实；
- budget cliff：估算与 provider tokenizer 差异导致请求拒绝。

用同一组任务比较成功率、输入 token、缓存命中、压缩次数和重要事实丢失情况。抽取摘要中的说法回查原始记录，确认压缩没有改变事实；省下 token 但丢掉关键条件，并不是有效优化。

<!-- evidence-update:2026-10-25 -->

## 压缩更勤，不一定更便宜

Hermes 当前的 micro-compaction 提供了一个很直观的反例：它把压缩工作分散到每轮结束后，逐步吸收旧回合；这个选项默认关闭。文档明确提醒，压缩需要额外模型调用，而且改写历史可能破坏提示缓存的稳定前缀。

所以不要只比较“压缩后剩多少 token”。准备同一段长对话，分别记录总输入、缓存命中、压缩调用、端到端等待时间，以及一个早期约束在最后是否仍被遵守。只有这些结果放在一起，才能判断更频繁的压缩是否适合你的任务。

这是一个具体实现的取舍，不是所有 Agent 都该采用的规则。尤其要保留原始记录的位置：摘要说“已经保存工单”，恢复时仍应查询实际工单，不能把摘要当作写入成功凭证。

### 本节的核验依据

2026-10-25 查阅。下面的链接支持本节的机制说明；练习场景和选型建议是本教程的教学设计。

- [Hermes：micro-compaction 的成本与限制（固定提交）](https://github.com/NousResearch/hermes-agent/blob/4ea8d23cc9f527332ccb1d55359b27741b6ea51b/website/docs/developer-guide/micro-compaction.md)
- [Pydantic AI：持久执行与存储的区别（固定提交）](https://github.com/pydantic/pydantic-ai/blob/4ee11516b5be6b767654304ec8fe346b81369597/docs/durable_execution/overview.md)

## 压缩之后，还能接着做上一步吗？

设想用户给知识库助手加了一条硬约束：“只引用公开文章，并保留每条结论的出处编号。”你可以直接运行本仓库 `examples/agent-loop/cited-qa.test.mjs` 的第 4 条测试（执行 `npm run test:agent-loop`）：当连续两轮检索结果与中间草稿超出 `maxChars` 预算时，`compactContextHistory` 会折叠旧回合，同时把 `constraints`、已查关键词以及 `preservedEvidenceIds: ['E1', 'E2']` 单独留进结构化摘要消息里。

> **证据区分**：上述 `compactContextHistory` 压缩保留约束与证据 ID 的行为已在本仓库本地实测通过；关于上下文窗口管理与长期状态压缩的通用原则，参考 [Anthropic · Effective Context Engineering for AI Agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)（2025-09 发布，2026-12-02 复核）。
