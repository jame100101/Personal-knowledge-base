import type { KnowledgeLocale } from '~/composables/useLocale'
import type { Folder, FolderNode, KnowledgeDocument } from '~/types/knowledge'
import { documentPublicPath, orderedFolderEntries } from '~/utils/folders'

export type CurriculumMeta = {
  order: string
  stage: string
  solves: string
  audience: string
  connectsTo: string
}

const curriculumByLocale: Record<KnowledgeLocale, Record<string, CurriculumMeta>> = {
  'zh-CN': {
    语言基础: {
      order: '01',
      stage: '起点 · 编程模型',
      solves: '用 TypeScript 跑通第一段程序，分清编译期类型检查与运行时行为，再对照 JS / Java / Python / C++。',
      audience: '刚接触编程，或想系统补齐类型与语言心智的读者',
      connectsTo: '打牢语法与异步模型后，衔接「软件工程」或进入「前端架构 / 后端知识」',
    },
    软件工程: {
      order: '02',
      stage: '通用 · 工程方法',
      solves: '围绕一个收藏功能，跑完需求验收、模块拆分、Git 协作、自动化测试、持续集成与上线回滚。',
      audience: '会写零散代码，但想学会把功能做成可维护产品的开发者',
      connectsTo: '这套需求、测试与发布纪律贯穿前端、后端、Java 与 Agent 四个方向',
    },
    前端架构: {
      order: '03',
      stage: '界面 · 浏览器与框架',
      solves: '从 HTML/CSS 与事件循环出发，掌握组件状态边界、路由数据流，并用同一套练习对照 Vue 与 React。',
      audience: '希望做出可访问、可测试现代 Web 界面的开发者',
      connectsTo: '界面联调与接口契约直接衔接「后端知识」',
    },
    后端知识: {
      order: '04',
      stage: '服务 · 数据与可靠性',
      solves: '沿一次请求进入服务端，理清事务隔离、幂等、认证授权、架构边界以及分布式容错取舍。',
      audience: '负责 API、数据库与线上稳定性的服务端或全栈开发者',
      connectsTo: '可继续深入「Java 开发」企业级生态，或为「Agent 开发」构建可靠工具后端',
    },
    Java开发: {
      order: '05',
      stage: '深修 · JVM 与 Spring',
      solves: '覆盖 Java 核心库、JVM 并发、Spring Boot/Cloud 配套版本边界、性能排查与生产微服务实战。',
      audience: '以 Java / Spring 为主力技术栈的后端工程师',
      connectsTo: '结合 Spring AI 与后端工程经验，可平滑过渡到生产级「Agent 开发」',
    },
    Agent开发: {
      order: '06',
      stage: '综合 · AI 工程系统',
      solves: '以「带出处核验的知识库助手」串联 Loop、上下文预算、工具幂等、RAG/记忆、MCP、人工确认、评测与运维。',
      audience: '具备基础编程能力，想从原理到生产搭建可控 Agent 系统的开发者',
      connectsTo: '综合运用前五栏的类型契约、测试验收、接口可靠性与观测排错能力',
    },
  },
  'zh-TW': {
    语言基础: {
      order: '01',
      stage: '起點 · 程式模型',
      solves: '用 TypeScript 跑通第一段程式，分清編譯期型別檢查與執行期行為，再對照 JS / Java / Python / C++。',
      audience: '剛接觸程式設計，或想系統補齊型別與語言心智的讀者',
      connectsTo: '打牢語法與非同步模型後，銜接「軟體工程」或進入「前端架構 / 後端知識」',
    },
    软件工程: {
      order: '02',
      stage: '通用 · 工程方法',
      solves: '圍繞一個收藏功能，跑完需求驗收、模組拆分、Git 協作、自動化測試、持續整合與上線回滾。',
      audience: '會寫零散程式碼，但想學會把功能做成可維護產品的開發者',
      connectsTo: '這套需求、測試與發布紀律貫穿前端、後端、Java 與 Agent 四個方向',
    },
    前端架构: {
      order: '03',
      stage: '介面 · 瀏覽器與框架',
      solves: '從 HTML/CSS 與事件循環出發，掌握元件狀態邊界、路由資料流，並用同一套練習對照 Vue 與 React。',
      audience: '希望做出可存取、可測試現代 Web 介面的開發者',
      connectsTo: '介面聯調與介面契約直接銜接「後端知識」',
    },
    后端知识: {
      order: '04',
      stage: '服務 · 資料與可靠性',
      solves: '沿一次請求進入服務端，理清交易隔離、冪等、認證授權、架構邊界與分散式容錯取捨。',
      audience: '負責 API、資料庫與線上穩定性的服務端或全端開發者',
      connectsTo: '可繼續深入「Java 開發」企業級生態，或為「Agent 開發」建構可靠工具後端',
    },
    Java开发: {
      order: '05',
      stage: '深修 · JVM 與 Spring',
      solves: '涵蓋 Java 核心庫、JVM 併發、Spring Boot/Cloud 配套版本邊界、效能排查與生產微服務實戰。',
      audience: '以 Java / Spring 為主力技術棧的後端工程師',
      connectsTo: '結合 Spring AI 與後端工程經驗，可平滑過渡到生產級「Agent 開發」',
    },
    Agent开发: {
      order: '06',
      stage: '綜合 · AI 工程系統',
      solves: '以「帶出處核驗的知識庫助手」串聯 Loop、上下文預算、工具冪等、RAG/記憶、MCP、人工確認、評測與維運。',
      audience: '具備基礎程式能力，想從原理到生產搭建可控 Agent 系統的開發者',
      connectsTo: '綜合運用前五欄的型別契約、測試驗收、介面可靠性與觀測排錯能力',
    },
  },
  en: {
    语言基础: {
      order: '01',
      stage: 'Start · Mental Model',
      solves: 'Run your first TypeScript program, separate compile-time types from runtime behavior, then compare across JS, Java, Python, and C++.',
      audience: 'New programmers or developers formalizing their type-system mental model',
      connectsTo: 'Leads naturally into Software Engineering, Frontend, or Backend foundations',
    },
    软件工程: {
      order: '02',
      stage: 'Core · Delivery Habits',
      solves: 'Build one favorites feature end-to-end: acceptance examples, modular boundaries, Git review, tests, CI, and safe rollbacks.',
      audience: 'Developers moving from standalone scripts to maintainable team software',
      connectsTo: 'Underpins testing, design, and release habits across all other tracks',
    },
    前端架构: {
      order: '03',
      stage: 'UI · Browser & Frameworks',
      solves: 'Progress from HTML/CSS and the event loop to state boundaries, routing, and parallel Vue vs. React implementations.',
      audience: 'Developers building accessible, testable modern web interfaces',
      connectsTo: 'Connects directly to API contracts and data reliability in Backend Knowledge',
    },
    后端知识: {
      order: '04',
      stage: 'Server · Data & Reliability',
      solves: 'Trace a request through APIs, database isolation, idempotency, authorization, and pragmatic distributed trade-offs.',
      audience: 'Backend and full-stack developers owning APIs, storage, and reliability',
      connectsTo: 'Extends into Java / Spring systems or powers reliable tool runtimes for Agents',
    },
    Java开发: {
      order: '05',
      stage: 'Deep Dive · JVM & Spring',
      solves: 'Covers Java core APIs, JVM concurrency, Spring Boot/Cloud version boundaries, performance tuning, and microservices.',
      audience: 'Engineers building production services on the JVM and Spring ecosystem',
      connectsTo: 'Pairs with Spring AI and service reliability for production Agent systems',
    },
    Agent开发: {
      order: '06',
      stage: 'Capstone · AI Engineering',
      solves: 'Use a cited knowledge-base assistant to connect loops, context budgets, tool idempotency, RAG/memory, MCP, HITL, evals, and ops.',
      audience: 'Developers building verifiable, production-ready AI Agent systems',
      connectsTo: 'Integrates contracts, testing, backend reliability, and observability from tracks 01–05',
    },
  },
}

export function getCurriculumMeta(
  folderName: string,
  locale: KnowledgeLocale,
  fallbackIndex: number,
): CurriculumMeta | null {
  const table = curriculumByLocale[locale] || curriculumByLocale['zh-CN']
  const exact = table[folderName]
  if (exact) return exact
  return {
    order: String(fallbackIndex + 1).padStart(2, '0'),
    stage: locale === 'en' ? 'Curriculum Track' : '专题栏目',
    solves: '',
    audience: '',
    connectsTo: '',
  }
}

export function firstDocumentInNode(
  node: FolderNode,
  allFolders: Folder[],
): { document: KnowledgeDocument; path: string } | null {
  const entries = orderedFolderEntries(node.children, node.documents)
  for (const entry of entries) {
    if (entry.kind === 'document' && entry.item.status === 'published') {
      return {
        document: entry.item,
        path: documentPublicPath(entry.item, allFolders),
      }
    }
    if (entry.kind === 'folder') {
      const nested = firstDocumentInNode(entry.item, allFolders)
      if (nested) return nested
    }
  }
  return null
}
