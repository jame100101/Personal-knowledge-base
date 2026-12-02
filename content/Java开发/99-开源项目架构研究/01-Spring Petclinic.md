# Spring Petclinic 架构研究入口

Petclinic 的业务比较直观，适合第一次练习读 Spring 应用源码。可以选“查看主人及宠物信息”这条路径，从页面或接口找到控制器，再跟到数据访问和测试，不必先通读所有配置。

> **版本与资料依据**
> - `last_verified`: `2026-08-24`
> - `version_scope`: `88e37c15cf6fc8490b01bc3e8e2c800cec1ac272`
> - `source_type`: `official-repository`
> - `stability`: `fast-moving`

## Research identity

- **Repository**: [spring-projects/spring-petclinic](https://github.com/spring-projects/spring-petclinic)
- **Commit**: [`88e37c15cf6fc8490b01bc3e8e2c800cec1ac272`](https://github.com/spring-projects/spring-petclinic/tree/88e37c15cf6fc8490b01bc3e8e2c800cec1ac272)
- **研究日期**: `2026-08-24`
- **Purpose**: 学习单体 Spring Boot MVC、persistence 与 test 的清晰小型结构。

## Architecture / module map

关注 application entry、owner/vet/visit 等领域包、web controller、repository 与 test source set。

## Entry points / request-data flow

从 PetClinicApplication 启动，沿 owner 查询/编辑请求追踪 MVC mapping、validation、service/repository 与数据库。

## Patterns worth learning

小型 vertical slice、表单校验、repository test、profile/config 的可读组合。

## Patterns not to copy blindly

示例规模、领域和安全要求有限；不要直接当生产脚手架。

## Evidence status

- **CONFIRMED**：仓库身份、commit 以及本文链接到的公开目录/入口；结论只覆盖该快照。
- **INFERENCE**：模块责任和 flow 由静态目录、依赖与命名推断，需通过测试/运行 trace 复核。
- **UNKNOWN**：特定 profile、数据库实现与最新 UI 构建在所有发行渠道中的差异。

## 阅读任务

1. 在固定 commit 建立 module/dependency map；
2. 从启动入口跟踪一条请求到持久化或外部系统；
3. 选择一个成功测试和一个失败/安全测试；
4. 记录 transaction、identity、error、observability 与 deployment boundary；
5. 输出可定位文件/符号的笔记，不用 stars 代替技术证据。

## 沿着一次查找宠物主人的操作读源码

先在 Petclinic 实际页面里查一位主人，再在固定提交里追踪入口、仓库查询和返回页面。每找到一处，记录它接收的参数以及下一站使用的值。最后换一个查不到的名字，对照成功和空结果走了哪两条路。项目 README 提供启动方式，具体行为要以所选提交的实现和测试为准。

[Spring Petclinic · 示例项目](https://github.com/spring-projects/spring-petclinic)
