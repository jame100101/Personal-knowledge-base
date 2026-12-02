# 先用假模型跑明白 Agent Loop 与带出处知识库助手

这组练习全部使用 Node.js 22.12+ 内置能力，不需要 API Key、网络调用或真实外部写入。先把运行规则和失败边界跑通，再接入真实大模型与线上数据库。

在仓库根目录运行全部 17 条测试：

```bash
npm run test:agent-loop
```

## 两份可运行练习

1. **`examples/agent-loop/loop.mjs` + `loop.test.mjs`（10 条测试）**：最小控制循环本身。依次观察正常调用回传 ID、未知工具、参数非法、权限拒绝、同键复用与参数冲突、权限撤销、外部取消、超时与步数耗尽。
2. **`examples/agent-loop/cited-qa.mjs` + `cited-qa.test.mjs`（7 条测试）**：贯穿 Agent 课程主线的「带出处核验的知识库助手」。沿着同一个项目依次触发并验收：
   - 检索前按角色过滤权限，返回带 `[E1]` 出处编号与 `untrusted_data` 标记的片段；
   - 初次关键词搜不到返回明确 `empty` 状态，换关键词重搜后命中 `[E2]`；
   - 引用校验器拦截胡编 `[E99]` 以及把「不支持 Excel」答成支持 Excel 的越界说法；
   - 上下文超预算压缩时，保住任务约束和已检索到的 `evidenceIds`；
   - `save_note` 写入提交后模拟响应超时，用同一业务幂等键重放不重复写库，篡改内容则报 `idempotency_conflict`；
   - 发布前触发人工确认中断并输出 `checkpoint`，审批绑定具体目标后恢复执行且不重复保存草稿；
   - 确定性评测同时检查回复文本、引用真实性与真实存储状态，抓住「嘴上说已保存、库里没有记录」的假成功。

## 这份代码的边界

- 这是为教学和回归设计的本地确定性实现，不包含真实模型推理、真实分布式事务、跨进程持久化数据库或容器沙箱。
- `loop.mjs` 的 `complete` 只表示模型返回了最终文本，不代表事实核验通过；事实与状态验收必须由独立校验器完成（见 `cited-qa.mjs` 的 `validateCitedClaims` 与 `evaluateAssistantCase`）。
- 生产环境的写入幂等需要服务端持久化唯一键与冲突处理，人工确认恢复需要持久化检查点（例如数据库 checkpointer）。

## 机制依据（2026-12-02 核验）

本实现与测试是本项目的教学设计，所有测试均在本仓库本地通过 `npm run test:agent-loop` 实际运行验证。相关工程模式参考以下官方说明：

- [Anthropic：Building Effective Agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Anthropic：Effective Context Engineering for AI Agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [Anthropic：Demystifying Evals for AI Agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- [OpenAI Agents SDK：Human-in-the-loop 审批与 RunState](https://openai.github.io/openai-agents-python/human_in_the_loop/)
- [LangGraph：Interrupts 与恢复重放边界](https://docs.langchain.com/oss/python/langgraph/interrupts)
- [Node.js：AbortController 与 AbortSignal](https://nodejs.org/api/globals.html#class-abortcontroller)
