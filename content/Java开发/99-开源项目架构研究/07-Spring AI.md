# Spring AI 架构研究入口

研究 Spring AI 时，先选一次模型调用，跟踪请求怎样经过客户端与扩展点，再到提供商适配层。向量检索、工具调用和记忆可以分别阅读，不必把所有集成能力看成每次调用都会执行的步骤。

> **版本与资料依据**
> - `last_verified`: `2026-12-02`
> - `version_scope`: `源码定位提交 fd3fd6ec700340b90c3d516be57c6e6c87dd7df1；版本生态核对至 Spring AI 2.1.0 GA / 2.0.3 GA`
> - `source_type`: `official-repository + official-release-blog`
> - `stability`: `fast-moving`

## 研究对象与固定基线

- **仓库地址**：[spring-projects/spring-ai](https://github.com/spring-projects/spring-ai)
- **固定源码提交**：[`fd3fd6ec700340b90c3d516be57c6e6c87dd7df1`](https://github.com/spring-projects/spring-ai/tree/fd3fd6ec700340b90c3d516be57c6e6c87dd7df1)
- **复核日期**：`2026-12-02`（官方已于 2026-11-20 发布 [Spring AI 2.1.0 GA 与 2.0.3 GA](https://spring.io/blog/2026/11/20/spring-ai-2-1-0-ga-and-2-0-3-ga-available-now)，2.1 线适配 Spring Boot 4.2；下面源码入口仍以固定提交为准，对照新版行为时请核对对应发布标签）
- **研究目标**：看清 Java / Spring 应用接入大模型时的模块边界——包括统一模型接口、`ChatClient` 链式调用、结构化输出转换、工具回调、会话记忆、向量检索、MCP 客户端/服务端支持与可观测指标。

## 模块依赖图从哪里画起

不要一上来翻某一个厂商 SDK 的实现类。先打开仓库根目录的 BOM 与模块清单，顺着 `model → core → client → advisors → vector-store → mcp → observability` 画出实际依赖方向，确认哪些模块是核心必选、哪些只是可选集成。

## 跟着一次真实调用走完数据流

拿一条 `ChatClient` 调用当入口：先看提示词怎样经过 Advisor 拦截链拼装，再进入底层模型适配层发出请求并拿回响应；然后打开工具调用开关，单步跟踪模型返回的 tool call 怎样路由回应用侧注册的 Java 回调方法，确认权限校验、参数范围检查和错误兜底应该插在哪一层。

## 值得借鉴的设计

- 用统一模型抽象和 Spring 自动配置把厂商差异收在适配层；
- 用可组合的 Advisor 拦截链把日志、检索增强、会话记忆拆成独立步骤，而不是揉进一坨业务逻辑；
- 从第一天就把延迟、Token 与追踪埋点接进 Spring 的可观测体系。

## 不能照搬的边界

不同模型厂商对工具调用、结构化输出和缓存的支持并不完全等价。Spring AI 帮你把对象反序列化成 Java `record` 或把调用路由到回调，但**来源是否真实存在、当前用户有没有权限读原文、重复提交会不会写两条记录**，仍然必须由业务层用确定性代码验证。

## 证据等级说明

- **已确认（CONFIRMED）**：仓库地址、固定提交号、2026-11-20 发布的 Spring AI 2.1.0 GA / 2.0.3 GA 版本事实，以及本文链接到的公开目录入口。
- **静态推断（INFERENCE）**：上述模块职责与调用路径基于固定提交的目录与命名梳理，落地到具体业务项目前需通过集成测试与真实运行 Trace 复核。
- **待按版本核对（UNKNOWN）**：各第三方模型厂商最新能力差异、MCP `2026-07-28` 无状态修订版在各 Spring AI 补丁版中的具体覆盖进度。

## 阅读任务

1. 在固定 commit 建立 module/dependency map；
2. 从启动入口跟踪一条请求到持久化或外部系统；
3. 选择一个成功测试和一个失败/安全测试；
4. 记录 transaction、identity、error、observability 与 deployment boundary；
5. 输出可定位文件/符号的笔记，不用 stars 代替技术证据。
