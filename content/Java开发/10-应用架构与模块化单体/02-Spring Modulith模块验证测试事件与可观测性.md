# Spring Modulith：模块验证、集成测试、事件与可观测性

约定“订单模块不要直接访问库存内部类”很容易，长期遵守却需要工具帮助。Spring Modulith 可以检查部分模块关系，并支持围绕模块测试和观察事件。它验证的是你的设计，不会自动替你划分业务。

> **版本与资料依据**
> - `last_verified`: `2026-08-24`
> - `version_scope`: `spring-projects/spring-modulith at fc0a547c05dfd240d23c32f3fbb9fa45283af21f`
> - `source_type`: `official-repository + official-docs`
> - `stability`: `fast-moving`

Spring Modulith 基于 Spring Boot 应用的 package 结构发现 application modules，并提供 module verification、module-focused integration testing、运行时观察与 event publication 能力。它帮助验证模块化单体，不会自动替你定义正确业务边界。

## 关键能力

- ApplicationModules：检查 cycles、模块 API 访问与可选规则；
- `@ApplicationModuleTest`：限制/引导模块集成测试范围；
- module observability：让模块交互映射到运行时观察；
- event publication registry：记录事件发布状态，支持失败后的补偿/重发思路；
- externalization：按具体版本/模块把内部事件交给外部 broker。

## 边界

模块事件与数据库事务要明确：同步 listener 可参与当前事务；异步 listener 产生新的失败窗口；可靠跨进程发布使用 transactional outbox/event publication，而不是假设一次方法调用和 broker publish 原子完成。

先在单 JVM 内验证 module API、transaction 与 events；只有在组织/部署/数据所有权收益明确时再把同一边界物理拆分。

<!-- evidence-update:2026-10-25 -->

## 区分“发过事件”与“处理完事件”

订单保存成功后，通知模块处理失败怎么办？接入对应的持久化事件登记实现后，Spring Modulith 可以在原业务事务中记录需要投递给事务监听器的事件，监听器成功后再标记完成。失败记录如何重发，还要配置并验证，不能理解成“加注解后永不丢失”。

练习：让通知监听器第一次故意失败，检查记录仍未完成；恢复监听器并触发重发，检查状态变化。再模拟通知已经发送、完成标记尚未保存就崩溃，说明为什么接收方仍需要识别重复业务操作。

### 本节的核验依据

2026-10-25 查阅。下面的链接支持本节的机制说明；练习场景和选型建议是本教程的教学设计。

- [Spring Modulith：事件发布登记与恢复](https://docs.spring.io/spring-modulith/reference/events.html)

## 用一次结构测试找出反向依赖

在练习分支让订单模块直接引用库存模块未开放的内部类，然后执行 ApplicationModules.of(应用入口类).verify()。读错误信息指出的源类和目标类，再改用对方公开的接口。Spring Modulith 的验证还能检查模块循环依赖，把它加进测试后，下次跨过同一条边界时就能早点发现。

[Spring Modulith · 结构验证](https://docs.spring.io/spring-modulith/reference/verification.html)
