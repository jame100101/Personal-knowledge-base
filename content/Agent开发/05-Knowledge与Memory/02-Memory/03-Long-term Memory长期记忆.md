# Long-term Memory：跨会话可复用知识

用户稳定的偏好可能值得跨会话保存，但某次临时要求未必如此。长期记忆的难点在于选择、更新和遗忘，而不是把聊天记录全部存起来。下面围绕一条记忆从写入到删除的过程展开。

长期记忆跨任务或跨会话保存，可能包含用户稳定偏好、项目约定、实体事实、成功策略、失败教训和历史摘要。它不是把所有聊天永久向量化，而是一个有写入门槛、来源、更新和遗忘策略的知识系统。

## 1. 记忆类型

- **Semantic memory**：稳定事实与概念，例如项目使用 Vue/Nuxt。
- **Episodic memory**：某次任务发生了什么、结果如何。
- **Procedural memory**：可复用流程、Skill 或操作步骤。
- **Preference memory**：用户明确表达且长期稳定的偏好。

不同类型的更新、检索和保留周期不同。

## 2. Memory Record

```python group=multi-0b088dbae726 label=Python
from dataclasses import dataclass
from typing import Literal

@dataclass(frozen=True)
class MemoryRecord:
    id: str
    kind: Literal["semantic", "episodic", "procedural", "preference"]
    subject: str
    content: str
    source_refs: tuple[str, ...]
    confidence: float
    valid_from: str
    scope: Literal["user", "workspace", "project", "task"]
    sensitivity: str
    valid_until: str | None = None
    supersedes: str | None = None
```

```rust group=multi-0b088dbae726 label=Rust
enum MemoryKind {
    Semantic,
    Episodic,
    Procedural,
    Preference,
}

enum MemoryScope {
    User,
    Workspace,
    Project,
    Task,
}

struct MemoryRecord {
    id: String,
    kind: MemoryKind,
    subject: String,
    content: String,
    source_refs: Vec<String>,
    confidence: f64,
    valid_from: String,
    valid_until: Option<String>,
    supersedes: Option<String>,
    scope: MemoryScope,
    sensitivity: String,
}
```

```javascript group=multi-0b088dbae726 label=JavaScript
/**
 * @typedef {{
 *   id: string,
 *   kind: 'semantic'|'episodic'|'procedural'|'preference',
 *   subject: string,
 *   content: string,
 *   sourceRefs: string[],
 *   confidence: number,
 *   validFrom: string,
 *   validUntil?: string,
 *   supersedes?: string,
 *   scope: 'user'|'workspace'|'project'|'task',
 *   sensitivity: string
 * }} MemoryRecord
 */
```

```typescript group=multi-0b088dbae726 label=TypeScript
type MemoryRecord = {
  id: string
  kind: 'semantic' | 'episodic' | 'procedural' | 'preference'
  subject: string
  content: string
  sourceRefs: string[]
  confidence: number
  validFrom: string
  validUntil?: string
  supersedes?: string
  scope: 'user' | 'workspace' | 'project' | 'task'
  sensitivity: string
}
```

来源、适用范围和有效期非常重要。没有这些字段，旧项目事实可能污染新项目，临时偏好也可能被当成永久偏好。

## 3. 写入策略

候选记忆先经过：

1. 是否对未来任务有复用价值；
2. 是否来自明确陈述或可靠证据；
3. 是否与已有记忆重复或冲突；
4. 是否适合保存；
5. 适用 scope 与 TTL；
6. 是否需要用户确认。

模型提出候选，确定性规则或人工确认决定最终写入。

## 4. 检索策略

结合：

- 当前任务与 workspace scope；
- 语义相似度；
- 关键词/实体匹配；
- 新鲜度；
- 置信度；
- 使用频率；
- 冲突与 supersedes 关系。

返回给模型时标注“来源于历史记忆，可能需要刷新”，并尽量用当前工具验证容易变化的事实。

## 5. 更新与遗忘

- 新事实不应直接覆盖旧记录，而是建立版本或 supersedes；
- 对时间敏感事实设置 TTL；
- 低置信、长期未使用、已冲突的记忆降权；
- 支持按用户、项目、主题删除；
- 删除后同步清理向量索引与缓存；
- 记录谁在何时写入、读取和修改。

## 6. 风险

- 错误事实被长期放大；
- 跨项目泄漏；
- 用户临时要求被误当永久偏好；
- 记忆检索结果形成 prompt injection；
- 删除只删主表，向量副本仍存在；
- 过度记忆导致每轮上下文噪声。

## 参考资料

- [Generative Agents](https://arxiv.org/abs/2304.03442)
- [Mem0](https://github.com/mem0ai/mem0)
- [Letta](https://github.com/letta-ai/letta)


## 7. 长期记忆的三种语义

| 类型       | 保存内容       | 示例                                  | 主要风险                 |
| ---------- | -------------- | ------------------------------------- | ------------------------ |
| Semantic   | 稳定事实与偏好 | 用户偏好简洁回答、项目使用 TypeScript | 事实过期、主体混淆       |
| Episodic   | 过去经历与结果 | 某次部署失败原因及修复结果            | 过度类比、噪声累积       |
| Procedural | 做事规则与经验 | 发布前必须运行哪些验证                | 与当前策略冲突、版本陈旧 |

长期记忆应有 namespace、主体、来源、时间、置信度、版本和过期策略。仅存一段无来源自然语言，会使后续系统难以判断该事实属于谁、是否仍有效。

## 8. 写入与读取是两套决策

```mermaid
flowchart LR
  E[会话事件] --> W{值得长期保存}
  W -->|否| X[仅留 Trace]
  W -->|是| N[规范化 + 去重 + 来源]
  N --> S[Store]
  Q[新任务] --> R[按主体、类型、相关性检索]
  S --> R
  R --> V[时效与冲突校验]
  V --> C[装配进 Context]
```

写入可在响应热路径完成，也可由后台任务整理。热路径及时但增加延迟；后台整理能合并冲突和去重，但存在最终一致性。读取时不能只做向量相似度，还要过滤主体、权限、时间和任务范围。

参考：[LangGraph 长期记忆文档](https://docs.langchain.com/oss/python/langchain/long-term-memory)。

<!-- evidence-update:2026-10-25 -->

## 跨会话不是跨所有用户

一个偏好能在新会话中读到，说明它跨了会话边界，不意味着应该让所有用户都读到。先给记忆确定用户或组织作用域，再决定是否要做语义检索。

StoreBackend 的源码把 namespace 作为存储接口的一部分；实际权限仍由应用和底层存储共同保证。可以先用一个明确的键保存语言偏好，等查询真的需要模糊匹配时再加向量搜索。

练习用甲、乙两个虚构用户：甲保存中文偏好，乙保存英文偏好，再分别新开会话读回。接着修改甲的偏好并删除乙的偏好，检查不会读到陈旧记录或其他人的记录。

### 本节的核验依据

2026-10-25 查阅。下面的链接支持本节的机制说明；练习场景和选型建议是本教程的教学设计。

- [Deep Agents：跨 thread StoreBackend（固定源码）](https://github.com/langchain-ai/deepagents/blob/793ac5af081079977616fe1925b09670871121d3/libs/deepagents/deepagents/backends/store.py)

## 开两条对话，检查谁能记起哪句话

给用户甲开两条会话，让第一条记住一个测试偏好，再分别用第二条会话和用户乙查询。LangGraph 将随线程保存的短期状态与跨线程的长期存储分开。明确你要哪一种效果，记录使用的 thread ID 与用户命名空间，最后删除测试偏好并复查查询结果。

[LangChain · 记忆的作用域](https://docs.langchain.com/oss/python/langgraph/memory)
