# Spring AI 工程实现总览（可选）

已有 Spring 项目想接入模型时，可以先完成一次普通请求，再按需要加入结构化结果、工具或检索。Spring AI 提供这些集成入口；Agent 是否循环、如何停止、如何验证，仍然需要应用自己设计。

> **版本与资料依据**
> - `last_verified`: `2026-12-02`
> - `version_scope`: `Spring AI 2.1.0 GA（对应 Boot 4.2）与 2.0.3 GA（对应 Boot 4.0/4.1）；参考源码提交 fd3fd6ec700340b90c3d516be57c6e6c87dd7df1`
> - `source_type`: `Spring official reference + official-release-blog + official-repository`
> - `stability`: `fast-moving`

Spring AI 为 Java / Spring 应用提供接入大模型所需的常用集成组件，包括统一模型接口、`ChatClient` 链式入口、结构化输出转换、工具回调、会话记忆、检索增强与向量库、MCP 支持以及可观测性埋点。它属于工程实现层，不能替代 Agent 控制循环与业务验收本身。

## 分层与各自负责什么

- **Model API 与 `ChatClient`**：屏蔽不同模型厂商的 HTTP 细节，提供链式调用入口；
- **结构化输出（Structured Output）**：把模型返回的文本转换成 Java 对象，但字段解析成功不代表内容真实，仍需业务校验；
- **工具调用（Tool Calling）**：把 Java 方法暴露成工具并处理回调路由，但权限边界、参数范围与写入幂等仍由应用运行时把关；
- **会话记忆（Chat Memory）**：管理多轮对话消息存取，并不自动等于经过筛选和过期清理的长期用户记忆；
- **检索与向量库（RAG / Vector Store）**：通过 Advisor 拦截链拼装外部片段，但来源核验、检索前权限过滤（ACL）和文档新鲜度要自己兜底；
- **MCP 集成**：接入前必须核对所用 Spring AI 版本实际支持的 MCP 规范修订版（例如 `2025-11-25` 还是无状态的 `2026-07-28`）；
- **可观测性（Observability）**：记录模型与工具的延迟、Token 消耗和调用链 Trace，注意对提示词里的密钥与个人敏感信息（PII）脱敏。

```java
record Answer(String summary, java.util.List<String> sources) {}

Answer answer = chatClient.prompt()
    .user(question)
    .call()
    .entity(Answer.class);
```

反序列化成功只证明结构匹配；source 存在性、权限、业务不变量仍需 deterministic validation。

## Cross-reference

Agent 原理请阅读 `Agent开发 / 02-Agent Loop`、`03-Context Engineering`、`04-Tools与Runtime`、`05-Knowledge与Memory` 与 `06-Agent Harness`。本模块只讨论 Java/Spring AI 的实现映射，避免复制理论。

<!-- evidence-update:2026-10-25 -->

## 先验证结构，再验证答案

2026-11-20 发布的 [Spring AI 2.1.0 GA 与 2.0.3 GA 公告](https://spring.io/blog/2026/11/20/spring-ai-2-1-0-ga-and-2-0-3-ga-available-now) 明确了两条主线的配套边界：Spring Boot 4.2 项目对应 Spring AI 2.1.0，仍在 Boot 4.0.x / 4.1.x 的项目对应 Spring AI 2.0.x。按 BOM 选好配套版本后，先跑通一次不带工具的普通调用，再加结构化返回，不要第一天就把检索、记忆和工具循环全部叠上去，否则报错很难定位。

对上面的 Answer 做两道检查：第一道检查字段能否解析；第二道检查 sources 中的标识是否真实存在、当前用户能否读取、是否支持 summary 中的说法。故意给模型一段含虚构来源的输入，确认程序不会因为 Java record 构造成功就把答案标成已核实。

### 本节的核验依据

2026-10-25 查阅。下面的链接支持本节的机制说明；练习场景和选型建议是本教程的教学设计。

- [Spring AI：版本配套与入门](https://docs.spring.io/spring-ai/reference/getting-started.html)
- [Spring AI：结构化输出的保证范围](https://docs.spring.io/spring-ai/reference/api/structured-output-converter.html)

## 给模型一个工具，究竟是谁执行了它？

先做只读的“按订单号查状态”，在 Java 方法入口记一次调用。观察三份内容：模型请求使用的工具名和参数、应用实际执行得到的结果、模型读完结果生成的回答。Spring AI 把模型侧的选择和应用侧执行分开。权限、参数范围和敏感字段过滤应在应用侧落实。

[Spring AI · 工具调用](https://docs.spring.io/spring-ai/reference/api/tools.html)
