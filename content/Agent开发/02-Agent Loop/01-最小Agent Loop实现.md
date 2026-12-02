# 最小 Agent Loop 实现

先不要加入计划器和多 Agent。我们只做一个循环：把当前消息交给模型，执行它请求的工具，再把结果交回去。回到贯穿本栏目的「带出处核验的知识库助手」——当用户问“超时重试会不会多写一条”而第一次关键词没搜到时，正是这个循环让模型看到 `retrieval_status: "empty"` 后换词再查，并在步数或时间预算用完时可靠停下来。

你可以在仓库根目录运行 `npm run test:agent-loop`，先通过 [examples/agent-loop/loop.mjs](https://github.com/jame100101/Personal-knowledge-base/tree/main/examples/agent-loop) 的 10 条单元测试看清每一条停止边界（未知工具、参数错误、权限拒绝、同键复用、取消、超时与步数耗尽），再运行 `cited-qa.test.mjs` 观察换词重搜的完整闭环。

## 1. 最小组成

一个可运行的最小 Agent 至少包含：

1. 用 LLM client 向模型发送请求；
2. 保存对话和当前任务状态；
3. 用工具定义和 JSON Schema 说明可用工具及其参数；
4. 解析模型提出的 tool call；
5. 校验参数，再执行工具；
6. 把 tool result 作为结果交回模型；
7. 识别模型给出的最终答案；
8. 限制最大步数，处理超时、取消，并区分错误类型。

模型输出 JSON，只是提出了下一步决定。程序还要执行动作，把结果交回模型，让它据此继续判断。这些步骤连起来，才构成 Agent Loop。

## 2. 消息顺序

通用顺序如下：

```text
system: 目标、规则、工具说明
user: 当前任务
assistant: tool_call(id=call_1, name=read_file, args={...})
tool: tool_result(tool_call_id=call_1, content={...})
assistant: tool_call(...) 或 final_answer
```

每份工具结果都要对应原来的调用 ID，这个关系不能丢。即使多个工具并行执行，回传时也要满足协议对结果集合和顺序的要求。

## 3. 协议伪代码：先看清每轮先后关系

下面四段是同一逻辑的教学伪代码，`Tool`、模型适配器、schema 与执行器都需另行实现，并非可直接复制运行的 SDK。执行器必须负责权限、异常归一化与取消；循环条件只检查轮与轮之间，不能打断已经卡住的调用。计时预算应使用单调时钟，例如 JavaScript 初始化为 `deadline = performance.now() + timeoutMs`，检查时也使用同一时钟；重启后的 deadline 则需另外持久化和换算。

```python group=multi-3d8a038d43df label=Python
async def run_agent(goal, tools, options):
    state = create_initial_state(goal, options)

    while state.step < state.max_steps and now_ms() < state.deadline:
        response = await call_model(
            messages=state.messages,
            tools=[to_tool_schema(tool) for tool in tools],
            abort_signal=state.abort_signal,
        )
        if response.type == "final":
            return validate_final(response.text, state)

        state.messages.append(to_assistant_message(response))
        for call in response.tool_calls:
            check_remaining_budget_and_cancellation(state)
            tool = find_tool(tools, call.name)
            if tool is None:
                state.messages.append(to_tool_result_message(call.id, unknown_tool_result(call.name)))
                continue
            parsed = tool.input_schema.safe_parse(call.arguments)
            result = (
                await execute_with_timeout(tool, parsed.data)
                if parsed.success
                else invalid_arguments_result(parsed.error)
            )
            state.messages.append(to_tool_result_message(call.id, result))
            state.trace.append({"call": call, "result": result})
        state.step += 1

    return stop_result(state)
```

```rust group=multi-3d8a038d43df label=Rust
async fn run_agent(
    goal: &str,
    tools: &[Tool],
    options: Options,
) -> Result<FinalResult, AgentError> {
    let mut state = create_initial_state(goal, options);

    while state.step < state.max_steps && now_ms() < state.deadline {
        let response = call_model(
            &state.messages,
            tools.iter().map(to_tool_schema).collect(),
            &state.abort_signal,
        )
        .await?;
        if let ModelResponse::Final { text } = response {
            return Ok(validate_final(&text, &state));
        }

        state.messages.push(to_assistant_message(&response));
        for call in response.tool_calls() {
            check_remaining_budget_and_cancellation(&state)?;
            let tool = find_tool(tools, &call.name)?;
            let result = match tool.input_schema.safe_parse(&call.arguments) {
                Ok(input) => execute_with_timeout(tool, input).await,
                Err(error) => invalid_arguments_result(error),
            };
            state.messages.push(to_tool_result_message(&call.id, &result));
            state.trace.push(TraceItem { call, result });
        }
        state.step += 1;
    }

    Ok(stop_result(&state))
}
```

```javascript group=multi-3d8a038d43df label=JavaScript
async function runAgent(goal, tools, options) {
  const state = createInitialState(goal, options)

  while (state.step < state.maxSteps && performance.now() < state.deadline) {
    const response = await callModel({
      messages: state.messages,
      tools: tools.map(toToolSchema),
      signal: state.abortSignal,
    })
    if (response.type === 'final') return validateFinal(response.text, state)

    state.messages.push(toAssistantMessage(response))
    for (const call of response.toolCalls) {
      checkRemainingBudgetAndCancellation(state)
      const tool = findTool(tools, call.name)
      if (!tool) {
        state.messages.push(toToolResultMessage(call.id, unknownToolResult(call.name)))
        continue
      }
      const parsed = tool.inputSchema.safeParse(call.arguments)
      const result = parsed.success
        ? await executeWithTimeout(tool, parsed.data)
        : invalidArgumentsResult(parsed.error)
      state.messages.push(toToolResultMessage(call.id, result))
      state.trace.push({ call, result })
    }
    state.step += 1
  }

  return stopResult(state)
}
```

```typescript group=multi-3d8a038d43df label=TypeScript
async function runAgent(goal: string, tools: Tool[], options: Options) {
  const state = createInitialState(goal, options)

  while (state.step < state.maxSteps && performance.now() < state.deadline) {
    const response = await callModel({
      messages: state.messages,
      tools: tools.map(toToolSchema),
      signal: state.abortSignal,
    })

    if (response.type === 'final') {
      return validateFinal(response.text, state)
    }

    state.messages.push(toAssistantMessage(response))
    for (const call of response.toolCalls) {
      checkRemainingBudgetAndCancellation(state)
      const tool = findTool(tools, call.name)
      if (!tool) {
        state.messages.push(toToolResultMessage(call.id, unknownToolResult(call.name)))
        continue
      }
      const parsed = tool.inputSchema.safeParse(call.arguments)
      const result = parsed.success
        ? await executeWithTimeout(tool, parsed.data)
        : invalidArgumentsResult(parsed.error)

      state.messages.push(toToolResultMessage(call.id, result))
      state.trace.push({ call, result })
    }

    state.step += 1
  }

  return stopResult(state)
}
```

先记录包含 tool call 的 assistant 消息，再追加对应 tool result；不能只把结果塞进历史而丢掉发起调用的消息。Rust 分支的 `?` 对未知工具直接结束运行，Python/JS/TS 分支则把未知工具作为观察回填，这是两种明确策略，接入时应按产品要求统一。所有分支还需限制单轮调用数量，否则“最多十轮”仍可能包含上千次调用。

## 4. 错误要进入观察

将错误分成模型可利用的结构：

```json
{
  "ok": false,
  "error": {
    "type": "INVALID_ARGUMENT",
    "message": "path is required",
    "retryable": true,
    "fields": { "path": "missing" }
  }
}
```

参数错误可以让模型修正；权限拒绝通常需要换方案；超时可按幂等性决定重试；业务校验失败则应补充上下文或终止。

## 5. 最小验证清单

- 工具调用与结果 ID 对应；
- 未知工具不会执行；
- 非法参数不会进入 handler；
- 工具异常转成结构化结果；
- 超过最大步数会停止；
- 用户取消可中断模型和工具；
- 最终答案之前执行完成度验证；
- trace 能重建每一步。

## 参考资料

- [OpenAI Function Calling](https://platform.openai.com/docs/guides/function-calling)
- [Claude Tool Use](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview)
- [Gemini Function Calling](https://ai.google.dev/gemini-api/docs/function-calling)


## 6. 一轮运行的协议边界

一轮并不是“调用一次模型”这么简单，而是以下协议的组合：

```mermaid
sequenceDiagram
  participant R as Runner
  participant M as Model
  participant V as Validator
  participant T as Tool
  R->>M: messages + tools + budgets
  M-->>R: final 或 tool_calls
  R->>V: 校验名称、参数、权限、预算
  alt 校验通过
    V->>T: 执行 call_id
    T-->>R: ToolResult + Evidence
  else 校验失败
    V-->>R: StructuredError
  end
  R->>M: 追加与 call_id 对应的 observation
```

运行时必须始终守住三条底线：

1. **调用与结果严格配对**：每次工具调用都有唯一 ID，每份结果必须指回原调用；未知工具和没通过参数校验的请求，一律不能进入实际执行函数。
2. **模型所见与真实状态一致**：崩溃可能发生在“外部动作已经成功，但本地结果还没记下来”的空档里；光把对话历史存盘，不能保证副作用只发生一次。写操作需要服务端幂等键、同事务去重或事后查状态，结果未知时不能直接当失败重发。
3. **资源上限由运行时硬控**：每轮开始前先检查单调时钟 deadline、取消信号与步数预算，不能指望模型自己“自觉停下来”。

## 7. 决策、执行和验证要使用不同类型

```python group=multi-2ba42f5c714d label=Python
from dataclasses import dataclass, field
from typing import Any, Literal

@dataclass(frozen=True)
class ToolDecision:
    kind: Literal["tool"]
    call_id: str
    name: str
    arguments: Any

@dataclass(frozen=True)
class ToolResult:
    ok: bool
    call_id: str
    data: Any | None = None
    evidence: tuple["EvidenceItem", ...] = ()
    error: "ToolError | None" = None

@dataclass(frozen=True)
class FinalResult:
    ok: bool
    stop_reason: Literal[
        "COMPLETED", "MAX_STEPS", "TIMEOUT", "CANCELLED", "ERROR"
    ]
    evidence: tuple["EvidenceItem", ...] = ()
    answer: str | None = None
```

```rust group=multi-2ba42f5c714d label=Rust
use serde_json::Value;

struct ToolDecision {
    kind: &'static str,
    call_id: String,
    name: String,
    arguments: Value,
}

enum ToolResult {
    Ok {
        call_id: String,
        data: Value,
        evidence: Vec<EvidenceItem>,
    },
    Err {
        call_id: String,
        error: ToolError,
    },
}

enum StopReason {
    Completed,
    MaxSteps,
    Timeout,
    Cancelled,
    Error,
}

struct FinalResult {
    ok: bool,
    answer: Option<String>,
    stop_reason: StopReason,
    evidence: Vec<EvidenceItem>,
}
```

```javascript group=multi-2ba42f5c714d label=JavaScript
/**
 * @typedef {{
 *   kind: 'tool',
 *   callId: string,
 *   name: string,
 *   arguments: unknown
 * }} ToolDecision
 *
 * @typedef {{
 *   ok: boolean,
 *   callId: string,
 *   data?: unknown,
 *   evidence?: EvidenceItem[],
 *   error?: ToolError
 * }} ToolResult
 *
 * @typedef {{
 *   ok: boolean,
 *   answer?: string,
 *   stopReason: 'COMPLETED'|'MAX_STEPS'|'TIMEOUT'|'CANCELLED'|'ERROR',
 *   evidence: EvidenceItem[]
 * }} FinalResult
 */
```

```typescript group=multi-2ba42f5c714d label=TypeScript
type ToolDecision = {
  kind: 'tool'
  callId: string
  name: string
  arguments: unknown
}

type ToolResult =
  | { ok: true; callId: string; data: unknown; evidence: EvidenceItem[] }
  | { ok: false; callId: string; error: ToolError }

type FinalResult = {
  ok: boolean
  answer?: string
  stopReason: 'COMPLETED' | 'MAX_STEPS' | 'TIMEOUT' | 'CANCELLED' | 'ERROR'
  evidence: EvidenceItem[]
}
```

不要把三者压成一个任意 JSON。`ToolDecision` 是模型建议；`ToolResult` 是运行时事实；`FinalResult` 是经过完成度验证后的外部契约。类型分开后，日志、重放、统计和错误处理都会更清晰。

## 8. 从最小实现到生产 Runner

生产 Runner 还需增加：并行调用并发上限、幂等键、checkpoint、流式事件、审批暂停与恢复、上下文压缩、trace/span、模型与工具重试的独立策略，以及最终产物的语义验证。每增加一个机制，都应配一个确定性测试用例，而不是只靠对话试跑。

参考：[OpenAI Agents SDK 的 Agent loop](https://openai.github.io/openai-agents-python/running_agents/)。

<!-- evidence-update:2026-10-25 -->

## 先用假模型把循环跑明白

第一次做循环，可以让“模型”按顺序返回两条固定消息：先请求读取工单，再根据工具结果结束。这样无需 API 密钥，也能观察调用 ID、参数校验、结果回填和停止条件。

正常路径跑通以后，换成未知工具、错误参数和始终要求继续的三个假响应。分别检查：错误是否作为观察返回、工具有没有被误执行、最大轮数是否真正结束任务。等这些行为稳定，再换成实际模型适配器。

对照 Hermes 的真实回合生命周期，可以看到框架还要处理取消、预算和压缩等问题。它们是接入真实环境后逐步增加的责任；本页前面的伪代码不能被当成已经包含所有这些能力的完整 SDK。

### 动手跑：不接真实模型也能测试运行规则

仓库新增了 [Agent Loop 练习](https://github.com/jame100101/Personal-knowledge-base/tree/main/examples/agent-loop)。在项目根目录执行：

```bash
node --test examples/agent-loop/loop.test.mjs
```

先读第一个测试，观察工具结果如何回到下一轮“假模型”；再看拒绝权限、错误参数、重复调用、权限撤销、步数耗尽、取消和超时。它只读取内存中的练习数据，不需要 API Key。运行成功后，尝试故意删掉权限判断，确认对应测试会失败，再恢复代码。

这个小运行时每轮只处理一个工具调用，使用自定义消息格式；内存回执只在当前运行内有效。超时停止等待并发出取消信号，不会撤销已经发生的外部写入，也不能强制打断阻塞的 JavaScript。接入真实 SDK 前，先读练习 README 的边界说明。

### 本节的核验依据

2026-10-25 查阅。下面的链接支持本节的机制说明；练习场景和选型建议是本教程的教学设计。

- [Hermes：回合生命周期与工具执行（固定提交）](https://github.com/NousResearch/hermes-agent/blob/4ea8d23cc9f527332ccb1d55359b27741b6ea51b/website/docs/developer-guide/agent-loop.md)
- [Agents SDK：运行循环（固定提交）](https://github.com/openai/openai-agents-python/blob/0dc4cf152bff1f50bdc0e41f28808563406545b2/docs/running_agents.md)
