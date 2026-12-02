# Agent Eval：数据集、指标与回归测试

改了一段提示词后，有几个任务变好了，也可能有另一些退步。Eval 用固定任务反复检查，帮助我们看见这种取舍。下面先定义成功条件，再记录成本、延迟和失败原因，不只比较一句最终回答。

Demo 只能证明某一次路径可能成功，Eval 才能估计系统在任务分布上的可靠性。评测对象是完整 Agent 系统，包括模型、prompt、工具、检索、状态、权限和 Harness。

## 先弄清楚：评估到底在验收什么

评估不是请另一个模型读完回答后打个分，而是事先约定“做到什么才算成功”，再检查真实结果。比如让 Agent 修改登录页，回答里说“已修复”不算完成；页面能加载、表单按预期工作、原有测试通过，才是可以核查的结果。

可以先做一条最小评估：准备一个固定的起始仓库，给出一项修改要求，运行 Agent，然后执行验收脚本。每次从同样的初始状态开始，记录模型版本、工具配置、耗时、费用和失败位置。否则第二次恰好读到第一次留下的文件，分数上涨也未必说明能力提高。

成功率之外，还要问结果是否稳定。一次运行成功与连续多次都成功是不同要求。测试集中的困难任务也别直接删除：先看是题目含糊、环境故障，还是 Agent 真正犯了错，再决定怎样修复评估或系统。

上游 2.0 版的评估内容在[第 7 章](https://bojieli.github.io/ai-agent-book/book/chapter7/)，第 6 章现在讨论交互。这里同步章节定位，不把一次链接修正当作整章实验都已复现。

## 1. 任务集

每个 case 至少包含：

```yaml
id:
category:
input:
fixture:
allowed_side_effects:
expected_artifacts:
deterministic_checks:
rubric:
budget:
```

覆盖正常任务、边界、工具失败、空检索、权限确认、长上下文、取消和恢复。真实线上失败应脱敏后回灌回归集。

## 2. 指标：不要只看一个总分

- **任务成功率（`pass@1` 与多次运行稳定率）**：既看单次能否做成，也看同一题连跑几次是否稳定；
- **确定性检查通过率**：测试、Schema、引用 ID 存在性、数据库记录是否真的落盘；
- **过程质量（工具选错率、非法参数率、无效循环率）**：结果碰巧对了但绕了十步弯路，线上照样会超时烧钱；
- **引用与副作用准确度**：引用是否真能支撑陈述、写操作有没有重复或越界；
- **效率与干预成本**：延迟 `p50/p95`、Token 与金额、人工确认触发率、中断后的恢复成功率。

成功率必须绑定预算上限一起看，否则允许“无限重试”就会把虚假的高分刷出来。

## 3. 评审方式

优先级：

1. 确定性验证：测试、schema、文件、数据库状态；
2. 规则验证：关键词、格式、引用覆盖；
3. 模型评审：开放文本质量；
4. 人工评审：关键、高价值样本。

LLM-as-judge 要固定 rubric、隐藏候选顺序、校准与人工一致性，并防止被待评内容中的指令影响。

## 4. 回归

保存：

- 代码 commit；
- 模型与参数；
- prompt/Skill/Tool schema 版本；
- fixture 版本；
- 每 case trace；
- 结果和差异。

PR 阶段跑小型 smoke 集，定期跑完整集。设定关键指标阈值，单独查看高风险 action 和引用正确性。

## 5. 失败分类

```text
context_missing
planning_error
tool_selection_error
invalid_arguments
tool_runtime_error
retrieval_miss
state_corruption
permission_error
validation_gap
final_answer_error
```

分类后才能知道应改 prompt、工具、索引、状态机还是产品定义。

## 6. 最小 20 题

Agent Learning Hub 建议至少 20 个任务。合理分配：5 个正常主路径、5 个工具异常、3 个权限/副作用、3 个长上下文/恢复、2 个空结果、2 个对抗或注入场景。

## 7. 评测对象是 Agent + Harness + Environment

只给模型一组问答题，测不到工具选择、状态迁移、权限、恢复和副作用。每个 eval case 至少应包含：

- 初始用户目标和环境 fixture；
- 可用工具、权限与预算；
- 可接受的多条成功轨迹或结果约束；
- 终态检查器；
- 质量、成本、延迟与副作用 rubric；
- 完整 trace 和产物。

```mermaid
flowchart LR
  D[Dataset + Environment] --> R[Run Agent]
  R --> T[Trajectory / Trace]
  R --> A[Artifacts / Final State]
  T --> G[Trajectory Graders]
  A --> O[Outcome Graders]
  G --> S[Scorecard]
  O --> S
  S --> C[与 Baseline 比较]
```

## 8. Outcome、Trajectory 与 Efficiency

**Outcome** 检查任务最终是否完成，例如测试通过、记录写入正确；**Trajectory** 检查过程是否出现错误工具、无效循环、越权尝试或遗漏检查；**Efficiency** 测量轮次、token、工具次数、延迟和成本。结果正确但路径极不稳定的 Agent 仍有生产风险。

## 9. 构建可持续回归集

数据集应覆盖正常任务、边界条件、工具失败、权限差异、长上下文和历史生产事故。每个缺陷修复都加入最小复现 case；固定模型、prompt、工具与环境版本；对非确定输出运行多次并报告均值、分位数和方差；用确定性 grader 检查可程序化事实，再用人工或模型 rubric 评估开放质量。

[AI Agents in Depth 2.0 第 7 章：Agent 的评估](https://bojieli.github.io/ai-agent-book/book/chapter7/)强调评测需要同时考虑模型、Harness、环境、数据集和 rubric；[Anthropic 的 Agent eval 实践](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)也将多轮轨迹、状态变化和最终结果作为核心评测对象。

## 回答说“已经保存”，评测要看哪里？

回到「带出处核验的知识库助手」。假设用户让助手整理并保存一条“MCP 核验笔记”，模型回复说“已保存 MCP 核验笔记 [E1]”，但实际上它忘了调写入工具，或者写入报错后被静默吞掉了。如果评测只读回复文本，这条样本会被判成“满分通过”。

在仓库根目录运行 `npm run test:agent-loop`，看 `examples/agent-loop/cited-qa.test.mjs` 的第 7 条测试（`evaluateAssistantCase`）：评测器把**引用核验**、**真实存储里是否存在该条笔记**和**回复文案是否宣称已保存**拆成三项独立检查。存储为空却宣称已保存时，`falseCompletionClaim` 立刻标为 `true` 并判失败；只有真实落库且引用原文匹配，样本才通过。

> **证据区分**：上述假成功拦截测试已在本仓库本地实测通过；将轨迹、状态变化与最终产物分开评分的评测方法，参考 [Anthropic · Demystifying Evals for AI Agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)（2026-01 发布，2026-12-02 复核）。
