# 2026-12-02 课程更新

本轮覆盖 6 个栏目、71 个章节。70 个直接收录文章的章节都更新了至少一篇正文。Java 可选专项只收录子章节，入口补充了四个方向各自适合解决的问题。全库 314 篇文章中，有 83 篇修改了正文。

| 栏目 | 更新篇数 | 可以动手验证的问题 |
| --- | ---: | --- |
| 语言基础 | 4 | 比较类型收窄和断言的编译产物，检查 TypeScript 6.0 的输出目录，辨认 7.1 Beta 的配置边界 |
| 软件工程 | 9 | 用两位用户验收收藏去重，定位引入回归的提交，对照新旧版本判断是否继续放量 |
| 前端架构 | 9 | 预测微任务顺序，从 URL 还原筛选，在 Vue 和 React 上跑同一份用户行为测试 |
| 后端知识 | 8 | 用两个数据库会话观察快照，重复投递同一事件，核对用户与资源的权限关系 |
| Java 开发 | 24 | 查询 Boot 与 Cloud 的配套版本，检查默认代理的事务边界，分别观察消息发布确认与消费确认 |
| Agent 开发 | 29 | 模拟查无结果、超时和恢复，核对 MCP 版本，检查工具调用后的实际状态，沿固定提交读十个案例 |

## 读者可以怎样复查

- 软件工程的收藏练习从可观察的结果写验收例子。前端的笔记练习分别检查服务端写入和刷新后的结果。[Cucumber 规范](https://cucumber.io/docs/gherkin/reference/) · [Full Stack Open 课程](https://fullstackopen.com/en/part2/altering_data_in_server/)
- Java 的版本表分别查了 Spring Boot、Spring Cloud 和 Spring AI 的约束。Cloud 2025.1 从 2025.1.2 才增加对 Boot 4.1.x 的支持，这个补丁边界会影响现有项目的选择。[Boot 系统要求](https://docs.spring.io/spring-boot/system-requirements.html) · [Cloud 兼容表](https://spring.io/projects/spring-cloud/) · [Spring AI 2.0 文档](https://docs.spring.io/spring-ai/reference/2.0/getting-started.html)
- Agent 入门用同一道搜索题比较固定流程和模型自行决定下一步的流程。恢复练习检查中断前的动作是否重复执行；评测练习把用户收到的回复和真正保存的记录分开评分。[Hello-Agents 开源课程](https://github.com/datawhalechina/hello-agents) · [LangGraph 运行中断](https://docs.langchain.com/oss/python/langgraph/interrupts) · [Anthropic 的 Agent 评测实践](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- 对 19 个课程上游仓库比对了默认分支提交，其中 17 个相对上次审查有变化。十篇源码案例新增了带完整提交号的文件链接；每篇说明这份文件能回答哪一个具体问题。旧分析保留各自的日期和版本。提交号变化本身不能证明某条机制已经改变。
