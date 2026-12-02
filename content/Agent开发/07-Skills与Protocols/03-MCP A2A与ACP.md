# MCP、A2A 与 ACP：三个不同互操作边界

面对几个协议缩写，先别急着记字段。先问连接的是谁：模型应用与工具服务，还是两个 Agent，或客户端与编码 Agent？明确通信双方和职责以后，再查对应版本的规范，会少很多混淆。

> **版本与资料依据**
> - `last_verified`: `2026-12-02`
> - `version_scope`: `MCP 2026-07-28（并对照历史稳定版 2025-11-25）; A2A 1.0; ACP v1`
> - `source_type`: `official-spec`
> - `stability`: `fast-moving`

## 先用一个实际场景分清三种协议

回到「带出处核验的知识库助手」。一开始它只查本地 Markdown；很快团队希望它同时查 GitHub Issue、工单系统和内部文档。如果每个数据源都手写一套私有参数格式和鉴权代码，很快就会维护不动——把应用和外部工具/数据源接起来的统一接口，就是 **MCP（Model Context Protocol）**。

如果把这个助手搬进代码编辑器，编辑器需要展示工具调用过程、弹出审批按钮并流式渲染修改，编辑器与编码 Agent 之间的会话协议是 **ACP（Agent Client Protocol）**；如果这个助手要把一项独立的长任务委派给另一套不透明的外部 Agent 服务（例如法务审校 Agent），跨 Agent 协作走的是 **A2A（Agent2Agent）**。

协议只约定“消息怎么发、怎么解析”，不替你执行业务逻辑。MCP Server 暴露“查询知识库”工具时，声明工具名、输入 Schema 和返回结构；真正检查调用者权限、查询数据库的是服务端代码。接通以后，必须分别测试正常返回、参数非法、超时和取消，而不能只测“连上了”。

## 2025-11-25 到 2026-07-28：为什么接线前一定要先核对 MCP 版本

2026-12-02 核对 [MCP 官方规范入口](https://modelcontextprotocol.io/specification)：MCP 采用日期版本号（表示最近一次破坏性变更的日期），当前最新规范为 `2026-07-28`，上一重要里程碑为 `2025-11-25`。维护存量系统时，必须先确认客户端与服务端实际支持的修订版，不要把新版特性直接套在旧 SDK 上：

| 对比维度 | MCP `2025-11-25`（上一稳定版） | MCP `2026-07-28`（当前最新版） | 工程排查要点 |
| --- | --- | --- | --- |
| 连接与会话 | 依赖 `initialize` / `notifications/initialized` 握手建立会话 | 无状态核心，移除强制初始化握手 | 放在普通轮询负载均衡后的服务更易横向扩展 |
| 版本与能力声明 | 握手阶段协商一次 | 每个请求通过 `_meta`（HTTP 带 `MCP-Protocol-Version` 头）自声明版本，并新增可选 `server/discover` | 调试时记录单次请求的协议头与修订号 |
| 路由与长任务 | Tasks 作为实验能力放在核心协议中 | 新增 `Mcp-Method` / `Mcp-Name` HTTP 头方便网关路由，Tasks 移入官方可选扩展（Extensions） | 网关鉴权与扩展能力需单独核对版本清单 |

> **证据区分**：上表协议演进事实核验自 [modelcontextprotocol.io/specification](https://modelcontextprotocol.io/specification)（2026-12-02 查阅）；排查清单为本教程结合工程实践整理的核对建议。

## 1. 先按边界选协议

| 协议 | 主要互操作边界 | 发现/加载 | 典型生命周期 |
|---|---|---|---|
| MCP | 应用/Agent 与 tools、resources、prompts 等 context capabilities | capability discovery / list；SDK 与 extension 依版本 | request/response；按 2026-07-28 核心不再假定持久会话 |
| A2A | 独立、可能不透明的 Agent 系统之间 | Agent Card、interfaces、skills、security schemes | message、task、stream/push、artifact、cancel |
| ACP | 编辑器/客户端与 Coding Agent | 客户端启动或连接 agent，协商 capabilities | session、prompt、streamed updates、permission/UI interactions |

Skill、Tool、Prompt 是能力建模概念；MCP/A2A/ACP 是互操作协议。协议可承载或引用这些概念，但彼此不互相替代。

## 2. MCP 2026-07-28 的关键校正

当前规范以**无状态核心**为方向：每个请求自描述，旧式“Host 永久持有 Client session、Client 永久连接 Server”不再是通用前提。HTTP 请求可用 `Mcp-Method` / `Mcp-Name` 等头辅助路由；list 结果支持稳定排序与 cache hint；server-to-client 多轮交互转向 Multi Round-Trip Requests。Tasks、MCP Apps、Enterprise Managed Authorization 等属于 extensions，采用时需记录扩展版本与能力协商。

授权必须校验 issuer，远程部署仍需 TLS、client identity、resource/operation scope、redirect/SSRF 防护与最小权限。SDK API 不等于规范本身；各语言 SDK 对该 revision 的支持必须按所用版本的发布说明与契约测试核对；不能从语言名称或维护等级推断兼容。

## 3. A2A 1.0

A2A 面向独立 Agent：Agent Card 描述 interfaces、capabilities、skills 与 security；Task 有状态、artifact 与更新；规范包含 JSON-RPC、gRPC、HTTP+JSON/REST bindings，并要求不同 binding 的功能语义等价。客户端发送版本信息并校验 capability；认证通常在协议交互外取得 credential，服务端仍逐操作授权。A2A 的“skill”是 Agent Card 能力描述，不应直接等同于本仓库的 SKILL.md 文件格式。

## 4. ACP

ACP 用 JSON-RPC 风格接口标准化 editor/client 与 coding agent 的交互，并尽量复用 MCP 类型。它关注 UX、session、流式内容、工具调用呈现、权限请求与终端/文件等客户端能力。其信任模型假定用户选择的客户端与 Agent 参与交互；具体执行仍需各实现的 sandbox 和 permission policy。

## 5. 生命周期、安全与版本

| 检查 | MCP | A2A | ACP |
|---|---|---|---|
| 身份 | client/server/resource server | agent/client + security scheme | local/remote client-agent trust |
| 版本 | spec revision + SDK + extensions | protocol version + bindings/extensions | protocol/schema + implementation |
| 主要风险 | confused deputy、SSRF、工具过权 | task 数据泄漏、伪造 Agent Card、push endpoint | 编辑器能力过权、终端/文件副作用 |
| 证据 | method/name、scope、result | task transition、artifact、signature | session update、permission decision、tool result |

## 6. 选择示例

- IDE 对接多个 Coding Agent：ACP；
- 一个 Agent 暴露数据库查询工具：MCP；
- 采购 Agent 把任务委派给外部物流 Agent：A2A；
- Coding Agent 通过 MCP 使用 issue tracker，并通过 ACP 在编辑器展示 patch：可组合使用。

## 7. 官方来源

- [MCP 2026-07-28 specification](https://modelcontextprotocol.io/specification/2026-07-28)
- [MCP 2026-07-28 release notes](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [A2A latest specification](https://a2a-protocol.org/latest/specification/)
- [ACP introduction](https://agentclientprotocol.com/get-started/introduction)
- [ACP architecture](https://agentclientprotocol.com/get-started/architecture)

<!-- evidence-update:2026-10-25 -->

## 按版本接线：别把三个握手过程混用

本次复核中，MCP 的规范入口仍指向 `2026-07-28`。这一版删除了旧的 `initialize` 握手与协议级 session，加入 `server/discover`，每个请求携带版本和能力信息。旧 SDK 或旧 Server 不能仅靠换一个网址就自动获得这些行为。

MCP 这一版还要求结果区分 `complete` 与 `input_required`；流中断后重新发起请求，需要考虑业务动作会不会重复。协议请求 ID 用来对应请求和响应，业务幂等键用来避免重复动作，两者用途不同。

ACP 官方文档当前把 v1 标成 Latest、v2 标成 Draft。v1 仍有自己的初始化流程，不能把 MCP 的变化套到 ACP。A2A 则应以当前规范中的版本、任务与绑定定义为准；本页原来的 `whats-new-v1` 链接已经失效，阅读应回到规范入口。

练习可以只做一张兼容表：客户端版本、服务端版本、协议 revision、可用扩展、失败处理。先让普通查询跑通，再测试版本不匹配、取消和结果未知，最后才接有副作用的工具。

### 本节的核验依据

2026-10-25 查阅。下面的链接支持本节的机制说明；练习场景和选型建议是本教程的教学设计。

- [MCP 2026-07-28：规范变更](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [ACP v1：初始化](https://agentclientprotocol.com/protocol/v1/initialization)
- [A2A：当前规范](https://a2a-protocol.org/latest/specification/)

## 模拟旧客户端接新服务

先列出客户端和服务端实际支持的修订版，再决定第一步发什么。MCP 的 2025-11-25 版通过 initialize 协商，2026-07-28 版可通过 server/discover 获取服务说明，每个请求自己携带协议元数据。调试时保存修订号和请求方法，再去看 SDK 的兼容分支。业务对话的记忆仍由应用管理。

[MCP TypeScript SDK · 协议版本](https://ts.sdk.modelcontextprotocol.io/v2/protocol-versions)
