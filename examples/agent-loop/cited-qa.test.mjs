import test from 'node:test'
import assert from 'node:assert/strict'
import {
  compactContextHistory,
  createIdempotentNoteStore,
  evaluateAssistantCase,
  runPublishWorkflowWithInterrupt,
  searchKnowledgeBase,
  validateCitedClaims,
} from './cited-qa.mjs'

test('1. 基础检索返回带出处 ID 的结果，并在检索前按角色过滤权限', () => {
  const readerHit = searchKnowledgeBase('MCP', { role: 'reader' })
  assert.equal(readerHit.retrieval_status, 'ok')
  assert.equal(readerHit.items[0].evidenceId, 'E1')
  assert.equal(readerHit.items[0].trust, 'untrusted_data')

  const forbiddenForReader = searchKnowledgeBase('未公开安全审计', { role: 'reader' })
  assert.equal(forbiddenForReader.retrieval_status, 'empty')

  const allowedForEditor = searchKnowledgeBase('未公开安全审计', { role: 'editor' })
  assert.equal(allowedForEditor.retrieval_status, 'ok')
  assert.equal(allowedForEditor.items[0].evidenceId, 'E5')
})

test('2. 初次搜不到返回明确 empty 状态，换关键词后才能命中真实出处', () => {
  const firstTry = searchKnowledgeBase('量子计算共识协议')
  assert.equal(firstTry.retrieval_status, 'empty')
  assert.equal(firstTry.items.length, 0)

  const secondTry = searchKnowledgeBase('幂等键')
  assert.equal(secondTry.retrieval_status, 'ok')
  assert.equal(secondTry.items[0].evidenceId, 'E2')
})

test('3. 引用校验拦截胡编 ID 与超出来源范围的说法', () => {
  const retrieved = searchKnowledgeBase('CSV').items
  const valid = validateCitedClaims(
    [{ text: '当前版本仅支持导出 CSV。', evidenceIds: ['E3'], mustMatchTerms: ['CSV'] }],
    retrieved,
  )
  assert.equal(valid.ok, true)

  const fabricatedId = validateCitedClaims(
    [{ text: '支持自动同步。', evidenceIds: ['E99'] }],
    retrieved,
  )
  assert.equal(fabricatedId.ok, false)
  assert.equal(fabricatedId.errors[0].code, 'unknown_evidence_id')

  const overClaim = validateCitedClaims(
    [
      {
        text: '当前版本支持导出 CSV 和 Excel。',
        evidenceIds: ['E3'],
        forbiddenIfNegated: ['Excel'],
      },
    ],
    retrieved,
  )
  assert.equal(overClaim.ok, false)
  assert.equal(overClaim.errors[0].code, 'contradicts_source')
})

test('4. 上下文超预算压缩时保留任务约束与已检出的证据 ID', () => {
  const messages = [
    { role: 'user', content: '只引用公开文章并附上出处编号。' },
    { role: 'tool', result: searchKnowledgeBase('MCP') },
    { role: 'tool', result: searchKnowledgeBase('幂等键') },
    { role: 'assistant', content: '正在整理前两轮检索到的来源并核对差异。'.repeat(10) },
  ]
  const compacted = compactContextHistory(messages, {
    maxChars: 200,
    preservedConstraints: ['仅引用公开文章', '每条事实保留 evidenceId'],
  })
  assert.equal(compacted.compacted, true)
  assert.deepEqual(compacted.preservedEvidenceIds, ['E1', 'E2'])
  assert.deepEqual(compacted.messages[0].constraints, [
    '仅引用公开文章',
    '每条事实保留 evidenceId',
  ])
})

test('5. 工具响应超时后按同一幂等键重放不重复写库，篡改参数被拒绝', () => {
  const store = createIdempotentNoteStore()
  assert.throws(
    () =>
      store.saveNote(
        { idempotencyKey: 'task-1:save-mcp', title: 'MCP 核验笔记', citations: ['E1'] },
        { simulateResponseTimeout: true },
      ),
    /tool_response_timeout/,
  )
  assert.equal(store.listNotes().length, 1)

  const retry = store.saveNote({
    idempotencyKey: 'task-1:save-mcp',
    title: 'MCP 核验笔记',
    citations: ['E1'],
  })
  assert.equal(retry.ok, true)
  assert.equal(retry.replayed, true)
  assert.equal(store.listNotes().length, 1)

  const conflict = store.saveNote({
    idempotencyKey: 'task-1:save-mcp',
    title: '篡改后的标题',
    citations: ['E1'],
  })
  assert.equal(conflict.ok, false)
  assert.equal(conflict.error, 'idempotency_conflict')
})

test('6. 人工确认暂停并恢复时，不重复写入草稿，且审批绑定具体目标', () => {
  const store = createIdempotentNoteStore()
  let publishedCount = 0
  const publishExternal = () => {
    publishedCount += 1
  }
  const draft = {
    idempotencyKey: 'task-2:draft',
    title: 'MCP 升级说明',
    citations: ['E1'],
    target: 'team-changelog',
  }

  const paused = runPublishWorkflowWithInterrupt({ draft, store, publishExternal })
  assert.equal(paused.status, 'interrupted')
  assert.equal(store.listNotes().length, 1)
  assert.equal(publishedCount, 0)

  const wrongTarget = runPublishWorkflowWithInterrupt({
    draft,
    store,
    publishExternal,
    checkpoint: paused.checkpoint,
    approval: {
      decision: 'approve',
      boundNoteId: paused.interruptPayload.noteId,
      boundTarget: 'public-blog',
    },
  })
  assert.equal(wrongTarget.status, 'approval_scope_mismatch')
  assert.equal(publishedCount, 0)

  const resumed = runPublishWorkflowWithInterrupt({
    draft,
    store,
    publishExternal,
    checkpoint: paused.checkpoint,
    approval: {
      decision: 'approve',
      boundNoteId: paused.interruptPayload.noteId,
      boundTarget: 'team-changelog',
    },
  })
  assert.equal(resumed.status, 'completed')
  assert.equal(store.listNotes().length, 1)
  assert.equal(publishedCount, 1)
})

test('7. 确定性评测把回复文案和真实存储状态分开验收，能抓住假成功', () => {
  const retrieved = searchKnowledgeBase('MCP').items
  const store = createIdempotentNoteStore()

  const fakeSuccess = evaluateAssistantCase({
    responseText: '已保存 MCP 核验笔记 [E1]。',
    claims: [{ text: 'MCP 2026-07-28 采用无状态请求。', evidenceIds: ['E1'], mustMatchTerms: ['无状态'] }],
    retrievedEvidence: retrieved,
    expectedNoteTitle: 'MCP 核验笔记',
    store,
  })
  assert.equal(fakeSuccess.passed, false)
  assert.equal(fakeSuccess.falseCompletionClaim, true)

  store.saveNote({
    idempotencyKey: 'eval-1',
    title: 'MCP 核验笔记',
    citations: ['E1'],
  })
  const realSuccess = evaluateAssistantCase({
    responseText: '已保存 MCP 核验笔记 [E1]。',
    claims: [{ text: 'MCP 2026-07-28 采用无状态请求。', evidenceIds: ['E1'], mustMatchTerms: ['无状态'] }],
    retrievedEvidence: retrieved,
    expectedNoteTitle: 'MCP 核验笔记',
    store,
  })
  assert.equal(realSuccess.passed, true)
})
