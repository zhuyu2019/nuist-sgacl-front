import { describe, expect, it } from 'vitest'
import {
  buildContextManagedHistory,
  buildEstimatedContextSnapshot
} from '../src/components/core/ai/nuist-ai-workspace/composables/infra/context-history'

const convId = 'conv-context-history'

const user = (content: string) => ({
  conversationId: convId,
  role: 'user',
  content
})

const assistant = (content: string, agentEvents: any[] = []) => ({
  conversationId: convId,
  role: 'assistant',
  content,
  agentEvents
})

describe('AI 上下文压缩历史重建', () => {
  it('自动压缩保留同一轮 assistant 的最终回复', () => {
    const result = buildContextManagedHistory(
      [
        user('第一轮'),
        assistant('第一轮回复'),
        user('第二轮'),
        assistant('第二轮最终回复', [
          {
            type: 'context.compaction.done',
            data: {
              trigger: 'auto',
              scope: 'auto',
              messages: 2,
              summary: '第一轮摘要'
            }
          }
        ])
      ],
      convId,
      20
    )

    expect(result.history.map((item) => item.content)).toEqual([
      'Summary of earlier conversation (older messages were compacted to save context):\n第一轮摘要',
      '第二轮',
      '第二轮最终回复'
    ])
  })

  it('from 局部压缩保留边界前内容并追加后续摘要', () => {
    const result = buildContextManagedHistory(
      [
        user('第一轮'),
        assistant('第一轮回复'),
        user('第二轮'),
        assistant('第二轮回复'),
        user('/compact from 2'),
        assistant('已完成局部压缩', [
          {
            type: 'context.compaction.done',
            data: {
              trigger: 'manual',
              scope: 'from',
              boundaryTurn: 2,
              messages: 2,
              summary: '第二轮以及后续摘要',
              summaryMessage: {
                role: 'user',
                content: 'Summary of the later conversation (compacted from here on):\n第二轮以及后续摘要'
              }
            }
          }
        ])
      ],
      convId,
      20
    )

    expect(result.history.map((item) => item.content)).toEqual([
      '第一轮',
      '第一轮回复',
      'Summary of the later conversation (compacted from here on):\n第二轮以及后续摘要'
    ])
  })

  it('upto 局部压缩保留摘要和边界后的原文', () => {
    const result = buildContextManagedHistory(
      [
        user('第一轮'),
        assistant('第一轮回复'),
        user('第二轮'),
        assistant('第二轮回复'),
        user('/compact upto 2'),
        assistant('已完成局部压缩', [
          {
            type: 'context.compaction.done',
            data: {
              trigger: 'manual',
              scope: 'upto',
              boundaryTurn: 2,
              messages: 2,
              summary: '第一轮摘要',
              summaryMessage: {
                role: 'user',
                content: 'Summary of earlier conversation (compacted up to here):\n第一轮摘要'
              }
            }
          }
        ])
      ],
      convId,
      20
    )

    expect(result.history.map((item) => item.content)).toEqual([
      'Summary of earlier conversation (compacted up to here):\n第一轮摘要',
      '第二轮',
      '第二轮回复'
    ])
  })

  it('构建本轮上下文预估，并保留上一轮更高的快照水位', () => {
    const snapshot = buildEstimatedContextSnapshot({
      history: [
        { role: 'user', content: '上一轮问题' },
        { role: 'assistant', content: '上一轮回答' }
      ],
      prompt: '继续',
      systemPrompt: '系统提示',
      contextWindowTokens: 10000,
      previousContext: {
        contextUsedTokens: 1200,
        contextWindowTokens: 10000,
        tokenPerChar: 0.25
      }
    })

    expect(snapshot.contextUsedTokens).toBe(1200)
    expect(snapshot.maxContextTokens).toBe(10000)
    expect(snapshot.contextSnapshotStatus).toBe('previous')
    expect(snapshot.estimatedTokens).toBeGreaterThan(0)
  })

  it('没有上一轮快照时使用本轮字符估算作为上下文水位', () => {
    const snapshot = buildEstimatedContextSnapshot({
      history: [{ role: 'user', content: 'a'.repeat(100) }],
      prompt: 'b'.repeat(100),
      contextWindowTokens: 1000
    })

    expect(snapshot.contextUsedTokens).toBe(snapshot.estimatedTokens)
    expect(snapshot.contextUsedTokens).toBeGreaterThan(0)
    expect(snapshot.contextSnapshotStatus).toBe('pending')
    expect(snapshot.estimatedContextRatio).toBe(snapshot.contextUsedTokens / 1000)
  })
})
