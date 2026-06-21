import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { isProxy, reactive } from 'vue'
import {
  DEFAULT_LOCAL_AGENT_TOOLS,
  LOCAL_AGENT_PAYLOAD_TOO_LARGE_MESSAGE,
  createLocalAgentEventReplayGuard,
  parseSseBlocks,
  useLocalAgentStream
} from './useLocalAgentStream'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.restoreAllMocks()
})

function createMockAgentApi(options: {
  baseUrl?: string
  provider?: Record<string, any>
  createRun?: (payload: Record<string, any>) => Promise<any> | any
  tools?: any[]
  eventBodyByRunId?: Record<string, string>
} = {}) {
  const baseUrl = options.baseUrl || 'http://agent-ipc.local'
  const eventHandlers = {
    chunk: [] as Array<(payload: { streamId: string; chunk: string }) => void>,
    done: [] as Array<(payload: { streamId: string }) => void>,
    error: [] as Array<(payload: { streamId: string; error: string; status?: number }) => void>
  }
  const api = {
    agentStart: vi.fn().mockResolvedValue({ success: true, url: baseUrl }),
    agentConfigureSavedProvider: vi.fn().mockResolvedValue({
      configured: true,
      model: 'agent-model',
      contextLength: 64000,
      ...(options.provider || {})
    }),
    agentHealth: vi.fn().mockResolvedValue({ url: baseUrl, workspaceDir: 'E:/workspace' }),
    agentTools: vi.fn().mockResolvedValue(options.tools || []),
    agentCreateRun: vi.fn(async (payload: Record<string, any>) => {
      if (options.createRun) return await options.createRun(payload)
      return { success: true, data: { runId: 'run-ipc' }, status: 200 }
    }),
    agentOpenRunEvents: vi.fn(async (runId: string, streamId: string) => {
      const body = options.eventBodyByRunId?.[runId] ?? [
        'event: run.completed',
        `data: {"runId":"${runId}","message":"完成"}`,
        '',
        ''
      ].join('\n')
      queueMicrotask(() => {
        eventHandlers.chunk.forEach((handler) => handler({ streamId, chunk: body }))
        queueMicrotask(() => {
          eventHandlers.done.forEach((handler) => handler({ streamId }))
        })
      })
      return { success: true, data: { streamId }, status: 200 }
    }),
    agentCloseRunEvents: vi.fn().mockResolvedValue(true),
    agentFetchRunEvents: vi.fn().mockResolvedValue({ success: true, data: '', status: 200 }),
    agentResolveApproval: vi.fn().mockResolvedValue({ success: true, status: 200 }),
    agentResolveAsk: vi.fn().mockResolvedValue({ success: true, status: 200 }),
    onAgentRunEventsChunk: vi.fn((handler) => {
      eventHandlers.chunk.push(handler)
      return () => {
        eventHandlers.chunk = eventHandlers.chunk.filter((item) => item !== handler)
      }
    }),
    onAgentRunEventsDone: vi.fn((handler) => {
      eventHandlers.done.push(handler)
      return () => {
        eventHandlers.done = eventHandlers.done.filter((item) => item !== handler)
      }
    }),
    onAgentRunEventsError: vi.fn((handler) => {
      eventHandlers.error.push(handler)
      return () => {
        eventHandlers.error = eventHandlers.error.filter((item) => item !== handler)
      }
    }),
    removeAgentRunEventsListeners: vi.fn()
  }
  ;(window as any).api = api
  return api
}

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

  it('会忽略 SSE heartbeat comment', () => {
    const text = [
      ': heartbeat',
      '',
      'event: model.delta',
      'data: {"runId":"run-heartbeat","content":"ok"}',
      '',
      ''
    ].join('\n')

    expect(parseSseBlocks(text)).toEqual([
      {
        type: 'model.delta',
        data: { runId: 'run-heartbeat', content: 'ok' }
      }
    ])
  })

  it('全局 Agent 默认包含 Reasonix 风格专用子 Agent 工具', () => {
    expect(DEFAULT_LOCAL_AGENT_TOOLS).toEqual(
      expect.arrayContaining(['task', 'explore', 'research', 'review', 'security_review'])
    )
  })

  it('本地 payload 超过预检阈值时不会创建 run，并给出明确错误', async () => {
    setActivePinia(createPinia())

    const api = createMockAgentApi()
    const stream = useLocalAgentStream()
    const errors: string[] = []
    await stream.sendMessage(
      {
        conversationId: 'conv-large',
        message: '测试超大 payload',
        history: [{ role: 'user', content: '长文本'.repeat(260_000) }]
      },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => errors.push(error)
      }
    )

    expect(api.agentCreateRun).not.toHaveBeenCalled()
    expect(errors).toEqual([LOCAL_AGENT_PAYLOAD_TOO_LARGE_MESSAGE])
  })

  it('Agent 返回 413 时显示请求内容过大提示', async () => {
    setActivePinia(createPinia())

    createMockAgentApi({
      createRun: () => ({
        success: false,
        status: 413,
        error: '请求体超过限制'
      })
    })
    const stream = useLocalAgentStream()
    const errors: string[] = []
    await stream.sendMessage(
      { conversationId: 'conv-413', message: '测试 413' },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => errors.push(error)
      }
    )

    expect(errors).toEqual([LOCAL_AGENT_PAYLOAD_TOO_LARGE_MESSAGE])
  })

  it('实时流按 parentCallId 把子 Agent 思考分流到 agent chunk', async () => {
    setActivePinia(createPinia())

    createMockAgentApi({
      createRun: () => ({ success: true, data: { runId: 'run-stream' }, status: 200 }),
      eventBodyByRunId: {
        'run-stream': [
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
      }
    })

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

  it('旧 tool.result 事件缺少新增字段时仍能处理', async () => {
    setActivePinia(createPinia())

    createMockAgentApi({
      createRun: () => ({ success: true, data: { runId: 'run-old-tool-result' }, status: 200 }),
      eventBodyByRunId: {
        'run-old-tool-result': [
          'event: tool.result',
          'data: {"runId":"run-old-tool-result","callId":"call-1","name":"read_file","result":{"ok":true,"content":"hello"}}',
          '',
          'event: run.completed',
          'data: {"runId":"run-old-tool-result","message":"完成"}',
          '',
          ''
        ].join('\n')
      }
    })

    const stream = useLocalAgentStream()
    const results: any[] = []
    await stream.sendMessage(
      { conversationId: 'conv-old-tool-result', message: '测试旧工具结果' },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => {
          throw new Error(error)
        },
        onToolResult: (result) => results.push(result)
      }
    )

    expect(results).toEqual([
      expect.objectContaining({
        id: 'call-1',
        name: 'read_file',
        raw: { ok: true, content: 'hello' },
        durationMs: undefined,
        retryCount: undefined,
        timedOut: undefined
      })
    ])
  })

  it('发送消息时按当前选择的 API Key 和模型配置本地 Agent', async () => {
    setActivePinia(createPinia())

    const requestBodies: any[] = []
    const api = createMockAgentApi({
      provider: {
        configured: true,
        profileId: 'mimo',
        model: 'mimo-v2.5-pro',
        contextLength: 1_048_576
      },
      createRun: (payload) => {
        requestBodies.push(payload)
        return { success: true, data: { runId: 'run-key' }, status: 200 }
      },
      eventBodyByRunId: {
        'run-key': [
          'event: run.completed',
          'data: {"runId":"run-key","message":"完成"}',
          '',
          ''
        ].join('\n')
      }
    })

    const stream = useLocalAgentStream()
    await stream.sendMessage(
      {
        conversationId: 'conv-key',
        message: '测试 Key 选择',
        apiKeyId: 'key-mimo',
        model: 'mimo-v2.5-pro'
      },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => {
          throw new Error(error)
        }
      }
    )

    expect(api.agentConfigureSavedProvider).toHaveBeenCalledWith('key-mimo', 'mimo-v2.5-pro')
    expect(requestBodies[0]).toEqual(
      expect.objectContaining({
        apiKeyId: 'key-mimo',
        model: 'mimo-v2.5-pro',
        contextLength: 1_048_576
      })
    )
  })

  it('未显式选择模型时沿用已配置 Provider 返回的默认模型', async () => {
    setActivePinia(createPinia())

    const requestBodies: any[] = []
    const api = createMockAgentApi({
      provider: {
        configured: true,
        profileId: 'deepseek',
        model: 'deepseek-v4-pro',
        contextLength: 1_000_000
      },
      createRun: (payload) => {
        requestBodies.push(payload)
        return { success: true, data: { runId: 'run-default-model' }, status: 200 }
      },
      eventBodyByRunId: {
        'run-default-model': [
          'event: run.completed',
          'data: {"runId":"run-default-model","message":"完成"}',
          '',
          ''
        ].join('\n')
      }
    })

    const stream = useLocalAgentStream()
    await stream.sendMessage(
      { conversationId: 'conv-default-model', message: '测试默认模型', apiKeyId: 'key-deepseek' },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => {
          throw new Error(error)
        }
      }
    )

    expect(api.agentConfigureSavedProvider).toHaveBeenCalledWith('key-deepseek', undefined)
    expect(requestBodies[0]).toEqual(
      expect.objectContaining({
        apiKeyId: 'key-deepseek',
        model: 'deepseek-v4-pro',
        contextLength: 1_000_000
      })
    )
  })

  it('对话执行模式会清空工具并禁用 Skill 策略', async () => {
    setActivePinia(createPinia())

    const requestBodies: any[] = []
    createMockAgentApi({
      provider: {
        configured: true,
        model: 'chat-model',
        contextLength: 64000
      },
      createRun: (payload) => {
        requestBodies.push(payload)
        return { success: true, data: { runId: 'run-chat-mode' }, status: 200 }
      },
      eventBodyByRunId: {
        'run-chat-mode': [
          'event: run.completed',
          'data: {"runId":"run-chat-mode","message":"完成"}',
          '',
          ''
        ].join('\n')
      }
    })

    const stream = useLocalAgentStream()
    await stream.sendMessage(
      {
        conversationId: 'conv-chat-mode',
        message: '普通对话',
        tools: ['run_skill', 'read_file'],
        runtimePolicy: {
          executionMode: 'chat',
          toolPolicy: 'full',
          skillPolicy: 'all',
          skillOnly: true
        }
      },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => {
          throw new Error(error)
        }
      }
    )

    expect(requestBodies[0]).toEqual(
      expect.objectContaining({
        tools: [],
        terminalPermission: 'disabled',
        runtimePolicy: expect.objectContaining({
          executionMode: 'chat',
          toolPolicy: 'none',
          skillPolicy: 'none',
          skillOnly: false
        })
      })
    )
    expect(requestBodies[0]).not.toHaveProperty('workspace')
  })

  it('项目全工具模式会优先使用 Agent 动态工具列表', async () => {
    setActivePinia(createPinia())

    const requestBodies: any[] = []
    createMockAgentApi({
      provider: {
        configured: true,
        model: 'agent-model',
        contextLength: 64000
      },
      tools: [{ name: 'read_file' }, { name: 'bash' }, { name: 'mcp__demo__tool' }],
      createRun: (payload) => {
        requestBodies.push(payload)
        return { success: true, data: { runId: 'run-full-tools' }, status: 200 }
      },
      eventBodyByRunId: {
        'run-full-tools': [
          'event: run.completed',
          'data: {"runId":"run-full-tools","message":"完成"}',
          '',
          ''
        ].join('\n')
      }
    })

    const stream = useLocalAgentStream()
    await stream.sendMessage(
      {
        conversationId: 'conv-full-tools',
        message: '项目模式',
        metadata: { workspace: 'E:/project/demo' },
        runtimePolicy: {
          executionMode: 'agent',
          toolPolicy: 'full',
          skillPolicy: 'all'
        }
      },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => {
          throw new Error(error)
        }
      }
    )

    expect(requestBodies[0]).toEqual(
      expect.objectContaining({
        tools: ['read_file', 'bash', 'mcp__demo__tool'],
        workspace: 'E:/project/demo',
        runtimePolicy: expect.objectContaining({
          executionMode: 'agent',
          toolPolicy: 'full',
          skillPolicy: 'all'
        })
      })
    )
  })

  it('创建 run 前会把响应式 metadata 转成可 IPC 克隆的普通 JSON 对象', async () => {
    setActivePinia(createPinia())

    const requestBodies: any[] = []
    createMockAgentApi({
      createRun: (payload) => {
        requestBodies.push(payload)
        return { success: true, data: { runId: 'run-json-safe' }, status: 200 }
      },
      eventBodyByRunId: {
        'run-json-safe': [
          'event: run.completed',
          'data: {"runId":"run-json-safe","message":"完成"}',
          '',
          ''
        ].join('\n')
      }
    })

    const metadata = reactive({
      workspace: 'E:/project/demo',
      nested: {
        value: 'ok'
      }
    })
    const stream = useLocalAgentStream()
    await stream.sendMessage(
      {
        conversationId: 'conv-json-safe',
        message: '测试 IPC 克隆',
        metadata,
        runtimePolicy: {
          executionMode: 'agent'
        }
      },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => {
          throw new Error(error)
        }
      }
    )

    expect(isProxy(metadata)).toBe(true)
    expect(isProxy(requestBodies[0].metadata)).toBe(false)
    expect(requestBodies[0].metadata).toEqual({
      workspace: 'E:/project/demo',
      nested: {
        value: 'ok'
      }
    })
  })

  it('LaTeX 面板会把实际编译入口注入系统提示且不泄露 token', async () => {
    setActivePinia(createPinia())

    const requestBodies: any[] = []
    createMockAgentApi({
      createRun: (payload) => {
        requestBodies.push(payload)
        return { success: true, data: { runId: 'run-latex-context' }, status: 200 }
      },
      eventBodyByRunId: {
        'run-latex-context': [
          'event: run.completed',
          'data: {"runId":"run-latex-context","message":"完成"}',
          '',
          ''
        ].join('\n')
      }
    })

    const stream = useLocalAgentStream()
    await stream.sendMessage(
      {
        conversationId: 'conv-latex-context',
        message: '检查当前文件诊断',
        metadata: {
          contextType: 'latex',
          projectName: '毕业论文',
          currentFilePath: 'chapters/intro.tex',
          mainFile: 'main.tex',
          compileTargetPath: 'main.tex',
          compileTargetKind: 'main',
          compileStatus: 'error',
          compileErrorSummary: '问题：存在未定义命令',
          compileContentSource: 'editor',
          compileTargetContentExcerpt: '\\documentclass{article}\n\\begin{document}\n\\badcommand\n\\end{document}',
          compileTargetContentTruncated: false,
          compileErrorContext: '   2 | \\begin{document}\n   3 | \\badcommand',
          accessToken: 'Bearer secret-token'
        },
        runtimePolicy: {
          executionMode: 'agent',
          toolPolicy: 'contextual',
          skillPolicy: 'contextual',
          skillOnly: true
        }
      },
      {
        onChunk: vi.fn(),
        onDone: vi.fn(),
        onError: (error) => {
          throw new Error(error)
        }
      }
    )

    const prompt = requestBodies[0].systemPrompt
    expect(prompt).toContain('当前嵌入式 LaTeX 编辑器上下文')
    expect(prompt).toContain('实际编译入口：main.tex')
    expect(prompt).toContain('当前打开文件：chapters/intro.tex')
    expect(prompt).toContain('最近编译错误摘要')
    expect(prompt).toContain('编译入口内容来源：当前编辑器字符串')
    expect(prompt).toContain('错误位置附近源码片段')
    expect(prompt).toContain('\\badcommand')
    expect(prompt).toContain('LaTeX 项目文件来自桌面应用编辑器或后端内容接口')
    expect(prompt).toContain('不要调用文件系统工具或 lsp_diagnostics 去查找 main.tex')
    expect(prompt).not.toContain('secret-token')
  })
})
