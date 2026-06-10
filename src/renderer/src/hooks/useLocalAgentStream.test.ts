import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOCAL_AGENT_TOOLS,
  createLocalAgentEventReplayGuard,
  parseSseBlocks
} from './useLocalAgentStream'

describe('useLocalAgentStream 事件流处理', () => {
  it('不会按内容去重 model.delta，避免重复换行和 Markdown 符号被吞掉', () => {
    const guard = createLocalAgentEventReplayGuard('run-1')

    expect(guard.shouldAccept('model.delta', { runId: 'run-1', content: '\n' })).toBe(true)
    expect(guard.shouldAccept('model.delta', { runId: 'run-1', content: '\n' })).toBe(true)
    expect(guard.shouldAccept('model.delta', { runId: 'run-1', content: '|' })).toBe(true)
    expect(guard.shouldAccept('model.delta', { runId: 'run-1', content: '|' })).toBe(true)
  })

  it('补拉 snapshot 时跳过实时已消费的文本 delta，只追加缺失尾部', () => {
    const guard = createLocalAgentEventReplayGuard('run-2')

    expect(guard.shouldAccept('model.delta', { runId: 'run-2', content: 'A' })).toBe(true)
    expect(guard.shouldAccept('model.delta', { runId: 'run-2', content: 'B' })).toBe(true)

    expect(
      guard.shouldAccept('model.delta', { runId: 'run-2', content: 'A' }, { snapshot: true })
    ).toBe(false)
    expect(
      guard.shouldAccept('model.delta', { runId: 'run-2', content: 'B' }, { snapshot: true })
    ).toBe(false)
    expect(
      guard.shouldAccept('model.delta', { runId: 'run-2', content: 'C' }, { snapshot: true })
    ).toBe(true)
  })

  it('同一轮主 Agent 与子 Agent usage 不会被 replay 去重误吞', () => {
    const guard = createLocalAgentEventReplayGuard('run-usage')

    expect(guard.shouldAccept('model.usage', { runId: 'run-usage', round: 0 })).toBe(true)
    expect(guard.shouldAccept('model.usage', { runId: 'run-usage', round: 0 })).toBe(false)
    expect(
      guard.shouldAccept('model.usage', {
        runId: 'run-usage',
        round: 0,
        parentCallId: 'call-task'
      })
    ).toBe(true)
    expect(
      guard.shouldAccept('model.usage', {
        runId: 'run-usage',
        round: 0,
        parentCallId: 'call-task'
      })
    ).toBe(false)
  })

  it('按 SSE 标准合并同一事件块内的多行 data', () => {
    const text = [
      'event: model.delta',
      'data: {"type":"model.delta",',
      'data: "runId":"run-3",',
      'data: "content":"hello"}',
      ''
    ].join('\n')

    expect(parseSseBlocks(text)).toEqual([
      {
        type: 'model.delta',
        data: { type: 'model.delta', runId: 'run-3', content: 'hello' }
      }
    ])
  })

  it('全局 Agent 默认包含 Reasonix 风格专用子 Agent 工具', () => {
    expect(DEFAULT_LOCAL_AGENT_TOOLS).toEqual(
      expect.arrayContaining(['task', 'explore', 'research', 'review', 'security_review'])
    )
  })
})
