import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import {
  DEFAULT_LOCAL_AGENT_TOOLS,
  createLocalAgentEventReplayGuard,
  parseSseBlocks,
  useLocalAgentStream
} from './useLocalAgentStream'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.restoreAllMocks()
})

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

  it('实时流按 parentCallId 把子 Agent 思考分流到 agent chunk', async () => {
    setActivePinia(createPinia())

    const baseUrl = 'http://agent-smoke.local'
    ;(window as any).api = {
      agentStart: vi.fn().mockResolvedValue({ success: true, url: baseUrl }),
      agentConfigureSavedProvider: vi.fn().mockResolvedValue({ configured: true, contextLength: 64000 }),
      agentHealth: vi.fn().mockResolvedValue({ url: baseUrl, workspaceDir: 'E:/workspace' })
    }

    globalThis.fetch = vi.fn(async (url: RequestInfo | URL) => {
      const href = String(url)
      if (href === `${baseUrl}/runs`) {
        return new Response(JSON.stringify({ code: 200, data: { runId: 'run-stream' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
      }
      if (href === `${baseUrl}/runs/run-stream/events`) {
        const body = [
          'event: model.reasoning.delta',
          'data: {"runId":"run-stream","content":"主思考。","round":0}',
          '',
          'event: model.reasoning.delta',
          'data: {"runId":"run-stream","content":"子思考。","round":0,"parentCallId":"call-task","agent_name":"explore"}',
          '',
          'event: run.completed',
          'data: {"runId":"run-stream","message":"完成"}',
          '',
          ''
        ].join('\n')
        return new Response(body, {
          status: 200,
          headers: { 'content-type': 'text/event-stream' }
        })
      }
      throw new Error(`未预期 fetch：${href}`)
    }) as any

    const stream = useLocalAgentStream()
    const thinking: string[] = []
    const agentChunks: any[] = []
    await stream.sendMessage(
      { conversationId: 'conv-stream', message: '测试子 Agent 思考分流' },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => {
          throw new Error(error)
        },
        onThinking: (chunk) => thinking.push(chunk),
        onAgentChunk: (chunk) => agentChunks.push(chunk)
      }
    )

    expect(thinking).toEqual(['主思考。'])
    expect(agentChunks).toEqual([
      expect.objectContaining({
        type: 'thinking',
        data: '子思考。',
        parentCallId: 'call-task',
        agent_name: 'explore'
      })
    ])
  })
})
