# Spring 集成测试、Testcontainers 与契约测试

单元测试通过，SQL 却在真实数据库上报错，这正是集成测试要补上的空缺。先选定要验证的边界，再决定使用 Spring 切片、Testcontainers 还是真实 HTTP 请求，避免每个测试都启动整套系统。

把框架切片测试、真实数据库测试和服务契约测试配合起来，才能一起检查序列化、事务、SQL、配置，以及不同部分之间的接口是否兼容。

## 1. 本文覆盖范围

- Spring TestContext 与 slice
- Testcontainers 真实依赖
- 数据夹具与事务
- HTTP/消息契约测试

## 2. 核心知识详解

### 1. Spring 测试范围

`@SpringBootTest` 启动完整应用上下文，`@WebMvcTest`、`@DataJpaTest` 等 slice 只加载目标层。选择最小能验证风险的范围。

- 上下文缓存要求配置稳定，避免每个测试产生唯一配置。
- MockMvc/WebTestClient 验证路由、序列化、校验和安全。
- 测试配置与生产结构相似，但凭据和外部地址隔离。

slice 测试中的 mock 可能掩盖真实序列化或事务问题，关键链路仍需完整集成测试。

### 2. Testcontainers

Testcontainers 用临时 Docker 容器运行与生产同类的数据库、broker 或浏览器，并通过动态属性把地址注入应用。

- 固定受支持镜像版本，等待真实 readiness 条件。
- 容器可按测试类/套件复用，但数据必须隔离。
- CI 预留 Docker、镜像缓存和并发资源。

用 H2 替代 MySQL/PostgreSQL 会隐藏方言、锁、索引和事务差异。

### 3. 数据夹具

fixture 要小、可读且只声明测试相关字段。迁移脚本先执行，再通过 builder、SQL 或 API 准备数据。

- 每个测试拥有独立 schema/事务/唯一租户，避免污染。
- 提交、锁和异步事件测试不依赖自动回滚假象。
- 失败时输出 SQL、容器日志和相关记录。

测试方法自动回滚可能让代码看不到真实 commit 后事件或锁行为。

### 4. 契约测试

provider/consumer contract 把请求、响应、消息 schema 和兼容规则自动化，帮助服务独立发布。

- 消费者只声明真实使用字段和场景。
- 提供者在 CI 验证所有受支持消费者契约。
- breaking change 通过新版本和迁移窗口发布。

契约测试不覆盖提供者内部正确性，也不替代少量端到端链路。

## 3. 工程链路

```mermaid
flowchart LR
  A["Migration"] --> B["Testcontainer 启动"]
  B --> C["Spring Context"]
  C --> D["准备最小 Fixture"]
  D --> E["调用 HTTP/消息入口"]
  E --> F["断言响应 + DB + 事件"]
  F --> G["清理/隔离"]
```

## 4. 教学示例（结合本章运行前提）

容器启动后会提供实际连接信息，应用测试应使用这些信息，而不是假设固定端口或账号。这里补齐 URL、用户名和密码；仍需要对应测试依赖、数据库驱动及可运行容器的环境。

```java
@Testcontainers
@SpringBootTest
class OrderRepositoryIT {
  @Container
  static PostgreSQLContainer<?> postgres =
      new PostgreSQLContainer<>("postgres:18-alpine");

  @DynamicPropertySource
  static void database(DynamicPropertyRegistry r) {
    r.add("spring.datasource.url", postgres::getJdbcUrl);
    r.add("spring.datasource.username", postgres::getUsername);
    r.add("spring.datasource.password", postgres::getPassword);
  }
}
```

## 5. 实践与验证

1. 用 PostgreSQL Testcontainer 验证事务隔离和索引查询。
2. 为 REST 接口写 provider/consumer contract。
3. 比较 slice 与完整上下文的覆盖范围和耗时。

## 6. 掌握检查

- [ ] 能选 Spring 测试范围。
- [ ] 能运行真实依赖。
- [ ] 能隔离数据。
- [ ] 能管理契约兼容性。

## 把依赖数据库的断言放到真实引擎上

假设查询用了 PostgreSQL 特有的语法，内存数据库的绿灯很难说明上线后也能工作。测试里启动一个版本与部署目标匹配的 PostgreSQL 容器，运行应用的迁移，再通过仓库接口写入并读回一行。这样一条小测试就同时覆盖了 SQL、字段映射和迁移之间的约定。

[Testcontainers for Java · 数据库测试](https://java.testcontainers.org/modules/databases/postgres/)

## 参考资料

- [Testcontainers for Java](https://java.testcontainers.org/)
- [Spring Boot Testing](https://docs.spring.io/spring-boot/reference/testing/)
- [Spring Cloud Contract](https://spring.io/projects/spring-cloud-contract)

示例细节可对照：[Testcontainers 官方 Spring Boot 示例](https://github.com/testcontainers/testcontainers-java-spring-boot-quickstart/blob/main/README.md)。
