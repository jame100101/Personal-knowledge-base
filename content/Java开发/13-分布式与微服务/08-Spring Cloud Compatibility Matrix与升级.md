# Spring Cloud Compatibility Matrix 与升级检查

升级 Cloud 项目时，单独改一个 Boot 版本可能带来组合问题。把 JDK、Boot、Cloud 发行列车和第三方组件一起核对，再执行回归测试。本页记录的是指定日期的兼容关系，后续升级仍要重新检查。

> **版本与资料依据**
> - `last_verified`: `2026-12-02`
> - `version_scope`: `verified 2026-12-02`
> - `source_type`: `official-compatibility-table`
> - `stability`: `fast-moving`

| Spring Cloud train | Spring Boot line | Java | 状态/说明 |
|---|---|---|---|
| 2026.0.0 Paddington | 4.2.0 | 17+ | 发行列车文档明确列出这组版本 |
| 2025.1 Oakwood | 4.0.x，从 2025.1.2 起也支持 4.1.x | 17+（Boot 实际项目可选 25） | 官方 Supported Versions 当前支持列 |
| 2025.0 Northfields | 3.5.x | 17+ | 仍需逐次检查 OSS support 页面 |
| Spring Cloud Alibaba 2025.1.x | Cloud 2025.1.x / Boot 4.0.x | 17+ | 官方仓库分支说明；不是所有项目默认依赖 |

选定 Cloud 后再选 Boot。比如两个项目都叫 Oakwood，其中一个还在 2025.1.0，另一个已到 2025.1.2，它们可选的 Boot 范围就不同。把具体补丁版本写入升级记录，再跑项目所用网关、注册中心和配置客户端的集成测试。[Spring Cloud 官方兼容表](https://spring.io/projects/spring-cloud/) [2026.0.0 发行说明](https://docs.spring.io/spring-cloud-release/reference/index.html)

## Upgrade gate

1. 读取 Boot/Cloud/Alibaba release notes 与 support/EOL；
2. 检查 CVE、deprecated/removed module、Jakarta/Servlet/Jackson 等基础变化；
3. 用 BOM，不逐个覆盖 Cloud 组件版本；
4. 核对 Nacos/Sentinel/Seata/SkyWalking/OpenFeign/Gateway 的自身支持矩阵；
5. contract/integration/load/failure tests；
6. canary、observability、rollback 与数据库兼容。

Nacos、Sentinel、Seata 和 SkyWalking 是可选生态组件，不是 Spring Cloud 或所有微服务的默认组成。

## 官方来源

- [Spring Cloud Supported Versions](https://github.com/spring-cloud/spring-cloud-release/wiki/Supported-Versions)
- [Spring Cloud Alibaba repository](https://github.com/alibaba/spring-cloud-alibaba)
