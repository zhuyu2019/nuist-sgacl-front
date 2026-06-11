import { describe, expect, it } from 'vitest'
import {
  buildAgentCompletionRefreshFingerprint,
  shouldInvalidateAgentCompletionCacheAfterRefresh,
  shouldInvalidateAgentCompletionCache,
  type AgentDefinitionMutationAction
} from './agent-completion-cache-invalidation'

describe('agent-completion-cache-invalidation', () => {
  it('AgentDefinition 发生写入变更时需要清理 @agent 补全缓存', () => {
    const actions: AgentDefinitionMutationAction[] = ['save', 'import', 'delete']

    expect(actions.every((action) => shouldInvalidateAgentCompletionCache(action))).toBe(true)
  })

  it('只读操作不清理 @agent 补全缓存', () => {
    const actions: AgentDefinitionMutationAction[] = ['refresh', 'export', 'copy-template']

    expect(actions.some((action) => shouldInvalidateAgentCompletionCache(action))).toBe(false)
  })

  it('刷新后可见 Agent 候选变化时需要清理 @agent 补全缓存', () => {
    const previous = buildAgentCompletionRefreshFingerprint([
      { name: 'review', mode: 'subagent', description: '审查代码', scope: 'builtin' }
    ])
    const next = buildAgentCompletionRefreshFingerprint([
      { name: 'review', mode: 'subagent', description: '审查代码', scope: 'builtin' },
      { name: 'docs_writer', mode: 'subagent', description: '撰写文档', scope: 'workspace' }
    ])

    expect(shouldInvalidateAgentCompletionCacheAfterRefresh(previous, next)).toBe(true)
  })

  it('首次刷新只记录指纹，不清理 @agent 补全缓存', () => {
    const next = buildAgentCompletionRefreshFingerprint([{ name: 'review', mode: 'subagent' }])

    expect(shouldInvalidateAgentCompletionCacheAfterRefresh(null, next)).toBe(false)
  })

  it('隐藏、停用和 primary Agent 不参与刷新指纹', () => {
    const previous = buildAgentCompletionRefreshFingerprint([
      { name: 'review', mode: 'subagent', description: '审查代码' }
    ])
    const next = buildAgentCompletionRefreshFingerprint([
      { name: 'review', mode: 'subagent', description: '审查代码' },
      { name: 'build', mode: 'primary', description: '主 Agent' },
      { name: 'secret', mode: 'subagent', hidden: true, description: '隐藏' },
      { name: 'disabled', mode: 'subagent', enabled: false, description: '停用' }
    ])

    expect(next).toBe(previous)
    expect(shouldInvalidateAgentCompletionCacheAfterRefresh(previous, next)).toBe(false)
  })

  it('tag 顺序变化不造成刷新误判', () => {
    const previous = buildAgentCompletionRefreshFingerprint([
      { name: 'review', mode: 'subagent', tags: ['code', 'review'] }
    ])
    const next = buildAgentCompletionRefreshFingerprint([
      { name: 'review', mode: 'subagent', tags: ['review', 'code', 'code'] }
    ])

    expect(next).toBe(previous)
  })
})
