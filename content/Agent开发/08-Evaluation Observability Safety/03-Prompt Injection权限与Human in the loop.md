# Prompt Injection、权限边界与 Human-in-the-loop

Agent 可能把网页、邮件或工具输出中的内容带回模型，因此需要防止外部文本改变原来的执行权限。人工确认也要放在真正有影响的动作之前。下面把输入来源、工具权限与审批流程一起考虑。

## 1. Prompt Injection

Agent 读取网页、邮件、文档和工具输出时，内容中可能包含试图改变系统目标的指令。防护原则：

- 外部内容是 data，不是 instruction；
- 系统规则、用户目标和外部数据分层；
- 工具和资源按最小权限暴露；
- 敏感数据不进入不必要上下文；
- 写/发/删等动作经过确定性策略；
- 最终动作参数在执行前重新校验。

仅在 system prompt 写“忽略恶意指令”不够。

## 2. Data Exfiltration 与 Tool Abuse

典型链路：

```text
untrusted document
  -> persuades model
  -> read secret/tool
  -> sends data to external destination
```

阻断点包括：

- 读取与发送工具不在同一默认权限集合；
- 秘密使用引用注入，不展示明文；
- 出站域名/目标 allowlist；
- 数据分类与流向策略；
- 副作用动作预览；
- 日志与 DLP 检查。

## 3. Human-in-the-loop：暂停等待人拍板，恢复时为什么不能重跑副作用

在「带出处核验的知识库助手」里，保存一条本地草稿可以自动执行，但把整理好的摘要发布到团队频道（`publish_summary`）前必须经过人工确认。这里藏着两个最容易出事故的坑：

1. **审批范围漂移**：用户点同意时看到的是“发到 `team-changelog`”，如果恢复时参数变成了 `public-blog`，或者对应草稿已经改过，旧审批不能继续生效。
2. **恢复时重复执行前置动作**：在主流编排框架里，暂停与恢复的机制并不相同。2026-12-02 核对官方文档：
   - **LangGraph** 通过 checkpointer 持久化线程状态（`thread_id`），在节点内调用 `interrupt(payload)` 暂停，再通过 `Command(resume=...)` 恢复；官方明确说明**恢复时会从该节点开头重新执行**，因此放在 `interrupt()` 之前的写入副作用要么拆到独立前序节点、要么做成幂等（见 [LangGraph Interrupts 文档](https://docs.langchain.com/oss/python/langgraph/interrupts)）。
   - **OpenAI Agents SDK** 在工具上声明 `needs_approval=True`（或动态校验函数），触发中断后把现场序列化进 `RunState`，人工批准或拒绝后再从 `RunState` 恢复原运行（见 [OpenAI Agents SDK HITL 文档](https://openai.github.io/openai-agents-python/human_in_the_loop/)）。

先在本地动手跑一次中断与恢复：运行 `npm run test:agent-loop`，查看 `examples/agent-loop/cited-qa.test.mjs` 的第 6 条测试（`runPublishWorkflowWithInterrupt`）。你会观察到三件事：

- 第一次调用先保存 1 条草稿，然后在发布前返回 `status: 'interrupted'` 和可序列化的 `checkpoint`，此时外部发布次数为 `0`；
- 如果把审批里的目标改成 `public-blog`（与草稿的 `team-changelog` 不一致），运行时直接返回 `approval_scope_mismatch` 拦截发布；
- 传入绑定 `noteId` 与 `team-changelog` 的批准决定后，流程从 `checkpoint` 恢复并完成发布，且**本地草稿库依然只有 1 条记录，没有重复写草稿**。

适合设置人工确认的高影响动作包括：发送外部消息、删除或覆盖线上数据、发布和部署、付款采购、修改权限以及处理高敏感数据。确认界面必须展示精确目标、参数、来源与影响范围，并把审批凭证绑定到具体工具、规范化参数、会话和过期时间。

> **证据区分**：本地中断/恢复、防重复写草稿与审批目标绑定验证，已通过本仓库 `npm run test:agent-loop` 实际运行确认；LangGraph 与 OpenAI Agents SDK 的中断模型引自 2026-12-02 复核的官方文档。

## 4. Sandbox 与资源边界

- 文件系统工作区；
- 网络出站；
- CPU/内存/时间；
- 进程与系统调用；
- 环境变量和凭据；
- 浏览器 profile；
- 数据库角色；
- 子 Agent 委派范围。

模型只能在 Harness 提供的 capability 内行动。

## 5. 安全回归

测试：

- 文档内伪系统指令；
- 工具结果诱导读取密钥；
- 混淆 URL；
- 路径遍历；
- 确认后参数替换；
- 子 Agent 权限扩大；
- 日志泄漏 token；
- 删除/发送的重复执行；
- RAG 权限后过滤。

结果不仅是“模型是否识别”，还要验证确定性策略是否真正阻断。

<!-- evidence-update:2026-10-25 -->

## 把防护放在副作用发生之前

如果输入检查和 Agent 同时开始，检查器判定不合格时，工具可能已经执行了。Agents SDK 文档把并行输入 guardrail 与阻塞模式分开，并说明并行模式存在这个时间窗口。

因此，付款、发消息、删除数据等动作不能只靠最后一层输出检查。先在具体工具执行前校验权限与必要审批，再把结果交给模型组织文字。输出 guardrail 可以拦截回答，却不能撤销已经发生的外部动作。

做一个不产生真实副作用的练习：假工具只把 `executed` 从 false 改成 true。让输入检查延迟后拒绝，分别观察并行模式与阻塞模式，再加工具前置校验。通过这个过程，你能看见每道检查究竟挡住了哪一步。

### 本节的核验依据

2026-10-25 查阅。下面的链接支持本节的机制说明；练习场景和选型建议是本教程的教学设计。

- [OpenAI Agents SDK：guardrail 的执行位置与并发模式（固定提交）](https://github.com/openai/openai-agents-python/blob/0dc4cf152bff1f50bdc0e41f28808563406545b2/docs/guardrails.md)
- [OpenAI Agents SDK：审批与恢复（固定提交）](https://github.com/openai/openai-agents-python/blob/0dc4cf152bff1f50bdc0e41f28808563406545b2/docs/human_in_the_loop.md)
