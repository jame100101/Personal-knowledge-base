# Agent 开发学习路线：从 Minimum Agent 到 Production Agent

做一个能回答问题的聊天窗口并不难；难的是让它连续做事，遇到错误能调整，做完还能证明结果。可以沿着一个小任务学习：读文件、找问题、修改文件、运行测试。下面各模块解释的，就是这条路径上的不同环节，不需要第一天就把所有组件装齐。

> **版本与资料依据**
>
> - `last_verified`: `2026-12-02`
> - `version_scope`: `2026 Agent Engineering（含 MCP 2026-07-28、Anthropic 2025–2026 工程指南）`
> - `source_type`: `official-spec + official-engineering-docs + runnable-repo-tests`
> - `stability`: `version-sensitive`

这条路线把 **模型能力**、**控制循环（Agent Loop）**、**上下文工程（Context Engineering）**、**工具运行时（Tool Runtime）** 与 **外围支撑层（Harness）** 拆开来学。调用一次大模型不是 Agent；RAG、长期记忆、计划器或多 Agent 也不是一上来就该全装上的默认配置。

## 用一个贯穿全模块的小项目把机制串起来

零散地背概念，很容易学完还是不知道什么时候该加什么。整个 Agent 栏目会反复回到同一个你可以在本地跑通的小项目：**「带出处核验的知识库问答助手」**（可运行代码与 17 条测试位于仓库 [examples/agent-loop](https://github.com/jame100101/Personal-knowledge-base/tree/main/examples/agent-loop)，根目录执行 `npm run test:agent-loop` 即可验证）。

先从最简单的需求开始：用户问一个技术问题，助手去查本地知识库，给出回答并附上具体出处编号 `[E1]`。真正做下去，你会按顺序撞上七个具体故障，而每一个新机制都是为了解决刚遇到的那一个故障才出场的：

| 依次遇到的真实故障 | 读者先观察到的现象 | 出场的工程机制 | 对应章节 |
| --- | --- | --- | --- |
| 初次关键词搜不到 | 固定脚本查一次为空就只能放弃 | 允许模型根据空结果换词重搜，并限制最大步数与超时 | 01 Agent 基础 · 02 Agent Loop |
| 连续追问几轮后上下文爆了 | 原始检索片段挤占窗口，最早的范围约束被忘掉 | 分配上下文预算，压缩旧回合时保留约束与证据 ID | 03 Context Engineering |
| 保存笔记超时后被重发两次 | 写入其实已落库，重试导致出现两条重复记录 | 工具输入 Schema、确定性权限门与业务幂等键 | 04 Tools 与 Runtime |
| 回答带了链接却张冠李戴 | 原文只写“支持 CSV”，回答却写成“支持 CSV 和 Excel” | 检索前权限过滤、证据 ID 绑定与 Claim 级引用核验 | 05 Knowledge 与 Memory |
| 要同时接本地库、GitHub 与工单 | 每接一个外部数据源都要重写一套胶水协议 | 分清 Skill/Tool/Prompt，按规范版本接入 MCP / A2A / ACP | 07 Skills 与 Protocols |
| 发布摘要前要人拍板、恢复后重复写库 | 暂停等待审批后再继续，把之前的草稿又保存了一遍 | 绑定目标的人工确认（HITL）、检查点恢复与副作用隔离 | 06 Harness · 08 Safety |
| 回复说“已保存”但库里没记录 | 只看回答文字全是对的，线上数据却是空的 | 把回复文本、引用真实性与最终存储状态分开评测 | 08 Evaluation · 12 Production |

> **说明**：表中项目演进路径与本地测试脚本为本教程教学设计，已通过本仓库 `npm run test:agent-loop` 亲自运行验证；各章节引用的框架行为以文内注明的官方文档与核验日期为准。

## 与 AI Agents in Depth 2.0 怎样一起读

本次章节映射固定在[原书提交 4dc4429d56ff](https://github.com/bojieli/ai-agent-book/tree/4dc4429d56ff9c5d7cc7dcbc971cfcd6a618d674)，核对日期为 2026-09-20。原书和本站的编号不是同一套目录；按主题对应，不要拿本站的“08”去猜书里的第八章。

| 原书章节                                                                               | 本站对应模块                      | 阅读时带着的问题                         |
| -------------------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------- |
| [1：Agent 基础](https://bojieli.github.io/ai-agent-book/book/chapter1/)                | Agent 基础、Loop、Harness         | 下一步是谁决定的，何时结束？             |
| [2：上下文工程](https://bojieli.github.io/ai-agent-book/book/chapter2/)                | Context Engineering、Skills       | 这一轮到底把哪些材料交给了模型？         |
| [3：用户记忆和知识库](https://bojieli.github.io/ai-agent-book/book/chapter3/)          | Knowledge 与 Memory               | 要保存的是用户偏好，还是可引用的资料？   |
| [4：工具](https://bojieli.github.io/ai-agent-book/book/chapter4/)                      | Tools 与 Runtime                  | 请求怎样变成实际动作，错误怎样返回？     |
| [5：Coding Agent 与通用 Agent](https://bojieli.github.io/ai-agent-book/book/chapter5/) | Harness、现代 Agent 源码研究      | 修改如何落盘，结果如何验收？             |
| [6：交互](https://bojieli.github.io/ai-agent-book/book/chapter6/)                      | Browser Runtime、Production Agent | 外部事件到来时，正在执行的任务怎么办？   |
| [7：评估](https://bojieli.github.io/ai-agent-book/book/chapter7/)                      | Evaluation Observability Safety   | 什么证据说明任务真的完成了？             |
| [8：模型后训练](https://bojieli.github.io/ai-agent-book/book/chapter8/)                | Model Post-training               | 改的是模型参数，还是外围程序？           |
| [9：持续进化](https://bojieli.github.io/ai-agent-book/book/chapter9/)                  | Agent Evolution                   | 改动怎样经过评测，再发布或回滚？         |
| [10：多 Agent 协作](https://bojieli.github.io/ai-agent-book/book/chapter10/)           | Multi-Agent                       | 分工的收益是否超过通信与重复工作的成本？ |

同步上游不是整本复制，也不是照搬所有结论。本站保留工程主题结构，修正旧链接，并补充与已有知识连接的说明。书中示例涉及的特定模型、价格、实验分数仍需按原实验条件阅读；章节映射完成不代表 109 个配套实验都已复现。

## 1. 两个工程心智模型

- 实现视角：`Agent = Model + Context + Tools`。模型基于本轮上下文产生决定，工具把决定连接到外部世界。
- 系统视角：`Agent = Model + Harness`。Harness 组织 context、tool/runtime、permission/policy、execution control、validation、recovery、trace/session。

这两个公式用于划分工程责任，不是唯一的学术定义。一个固定 DAG 也许包含模型节点，但若控制权始终由预定义图掌握，它更接近 workflow。

```mermaid
flowchart LR
  U[Goal] --> C[Context Assembly]
  C --> M[Model]
  M --> D{Decision}
  D -->|tool| R[Tool Runtime]
  R --> O[Observation]
  O --> C
  D -->|final| V[Validation]
  V --> E[Evidence-backed Result]
```

## 2. 主线顺序

1. **Agent 基础**：先把模型、固定工作流（Workflow）、控制循环（Loop）、工具（Tool）、技能（Skill）与外围运行时（Harness）各自管什么分清楚。
2. **Agent Loop**：先写出能启动、能调用工具、也能按步数和超时停下来的最小单 Agent 循环，再按任务复杂度决定要不要加任务拆分或固定流程编排。
3. **Context Engineering**：解决“这一轮到底把什么塞给模型”的问题——包括输入预算分配、超长历史压缩、提示缓存前缀稳定性、按需加载，以及把外部数据与系统指令隔离开。
4. **Tools 与 Runtime**：解决“模型提出调用以后，程序怎么安全执行”的问题——包括参数 Schema、确定性权限检查、超时与幂等键、进程与浏览器执行，以及把结果整理成可核查的证据。
5. **Knowledge 与 Memory**：知识库检索（RAG）负责找可引用的外部事实，记忆系统（Memory）负责存跨轮次的用户偏好或任务状态；两者都往上下文送材料，但不是同一套子系统。
6. **Agent Harness**：把会话持久化、执行追踪（Trace）、中断恢复与扩展钩子放进外围运行框架，让 Agent 出错后能查、能停、能接着跑。
7. **Skills 与 Protocols**：先分清能力建模（Skill / Tool / Prompt）和互操作协议，再按修订版核对 MCP、A2A 与 ACP 各自连接的边界。
8. **Evaluation / Observability / Safety**：先准备固定任务集、终态检查器、追踪日志与人工确认审批，再讨论把能力放大。
9. **Production Agent**：把单次任务的成本上限、超时退避、服务降级、上线检查和排错手册落到生产运维里。
10. **Project Ladder**：按 P0–P7 从最小问答助手一步步升级到可验收的生产项目。
11. **完整链路与架构对照**：把前面拆开学的每个零件拼回一条端到端请求链路，对照主流开源框架的取舍。
12. **Multi-Agent**：只有当角色隔离、并行提速或权限隔离带来的实测收益超过通信和协调成本时，才拆成多个 Agent。
13. **Agent Evolution**：用离线评测、版本隔离、沙箱和回滚约束提示词、技能或工作流的持续改动。
14. **Model Post-training**：可选高阶专题；先分清一个问题该靠改外围 Harness 解决，还是靠微调/强化学习改模型参数。
15. **源码研究**：基于固定提交号和明确证据等级精读代表性开源项目，不把静态代码猜测当成产品承诺。

先把单 Agent 做到能验证、能交付，再按需学习多 Agent、进化与模型后训练。历史目录编号保留，网页按上述学习顺序展示。

## 3. 最小学习闭环

每学完一个阶段，按这条顺序动手验证一遍：先读清边界，再改一小段代码，看执行日志（Trace），跑验收测试，解释一次故意制造的失败，修完再跑回归。只展示一次跑成功的 Demo 不算完成；至少保留输入、模型决定、工具调用参数与返回值、停止原因和最终状态检查结果。

## 4. 哪些能力不是默认项

| 能力             | 何时引入                             | 何时暂缓                      |
| ---------------- | ------------------------------------ | ----------------------------- |
| Plan / Scheduler | 任务可拆分、依赖可验证、重规划有收益 | 单步或短链任务                |
| RAG              | 答案依赖外部可引用知识               | 模型与确定性工具已经足够      |
| Long-term Memory | 跨会话个性化或持续状态有明确收益     | 一次性任务或写入质量不可控    |
| Reflection       | 有独立 verifier 或可测反馈           | 只是让同一模型重复评价自己    |
| Multi-Agent      | 并行、隔离或异质能力收益可测         | 单 Agent + tools 已可可靠完成 |
| Post-training    | 有高质量轨迹、奖励和离线回归         | 仅靠 prompt/harness 就能修复  |

## 5. 毕业判据

- 能画出模型、上下文拼装、工具运行时、外围 Harness 与外部环境各自负责什么；
- 一次任务失败时，能通过日志定位它卡在选错工具、参数非法、权限拒绝、工具执行超时、空结果处理、终态验证还是超时终止；
- 凡是能用代码直接验证的状态（文件、数据库记录、引用编号存在性），优先用确定性检查器验收；
- 在预算耗尽、用户取消、进程重启和部分失败后，仍能保证外部状态一致且给出清晰原因；
- 能用固定评测集对比改动前后的成功率、耗时、Token 成本和安全拦截率；
- 遇到版本敏感结论时，能追溯到带核验日期的官方文档、规范或固定提交源码。

## 第一次做 Agent，先看清哪一步需要模型决定

从「查知识库并附上出处」开始。先写死一个三步脚本：按原词查标题 → 取第一篇 → 输出链接。接着给它一个找不到词的问题，比如用户问“重试两次会不会多写一条”，而文章标题叫“幂等键”。固定脚本在这里就卡死了；这时只把“搜不到时换一个关键词再查一次”交给模型决定，记录两次检索词、返回的 `[E2]` 证据和最终回答。你可以直接运行本仓库的 `npm run test:agent-loop` 观察这一步（见 `examples/agent-loop/cited-qa.test.mjs` 第 2 条测试），再对照以下公开教材理解工作流与 Agent 的分界：

- [Datawhale · Hello-Agents 开源课程](https://github.com/datawhalechina/hello-agents)（从零手写经典范式与多场景实战的教学编排）
- [Anthropic · Building Effective Agents](https://www.anthropic.com/engineering/building-effective-agents)（官方文档，2024-12 发布，区分预定义 Workflow 与动态 Agent）
- [Anthropic · Effective Context Engineering for AI Agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)（官方文档，2025-09 发布）
- [Anthropic · Demystifying Evals for AI Agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)（官方文档，2026-01 发布）
- [MIT Missing Semester](https://missing.csail.mit.edu/)（先用具体工具排错再总结概念的教学方法参考）
