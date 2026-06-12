import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { defineComponent, h, nextTick, ref } from 'vue'
import {
  createChatController,
  isPlaceholderAssistantContent
} from '../src/components/core/ai/nuist-ai-workspace/composables/infra/create-chat-controller'
import AiMessageList from '../src/components/core/ai/nuist-ai-workspace/modules/message/AiMessageList.vue'
import AiApprovalPanel from '../src/components/core/ai/nuist-ai-workspace/modules/tools/AiApprovalPanel.vue'
import AiAskPanel from '../src/components/core/ai/nuist-ai-workspace/modules/tools/AiAskPanel.vue'
import ContextUsagePanel from '../src/components/core/ai/nuist-ai-workspace/modules/debug/ContextUsagePanel.vue'
import { useAiSettingsStore } from '../src/store/modules/aiSettings'
import {
  collectPendingToolApprovals,
  collectPendingToolAsks,
  findToolApprovalMessageId,
  patchToolApprovalInMessages
} from '../src/components/core/ai/nuist-ai-workspace/composables/infra/message-events'
import { collectLatestTodos } from '../src/components/core/ai/nuist-ai-workspace/composables/features/todo-items'

const createBindings = () => {
  const messages = ref<any[]>([
    {
      id: 'assistant-1',
      role: 'assistant',
      content: '',
      segments: [],
      agentEvents: [],
      createdAt: '2026-06-04T00:00:00.000Z'
    }
  ])
  return {
    messages,
    streamingId: ref('assistant-1'),
    localAgentEvents: ref<any[]>([]),
    latestTodos: ref<any[]>([]),
    localAgentDebug: {
      lastEventType: '',
      promptTokens: 0,
      completionTokens: 0,
      reasoningTokens: 0,
      totalTokens: 0,
      estimatedContextTokens: 0,
      contextRatio: 0,
      runDurationMs: 0,
      reasoningEffort: ''
    },
    aiSettings: {
      reasoningEffort: 'medium'
    }
  }
}

const toolCalls = (message: any) =>
  (message.segments || [])
    .filter((segment: any) => segment.type === 'tool')
    .flatMap((segment: any) => segment.calls || [])

const ScrollbarStub = defineComponent({
  name: 'ElScrollbar',
  emits: ['scroll'],
  props: {
    maxHeight: {
      type: [String, Number],
      default: undefined
    }
  },
  setup(_props, { slots, expose, emit }) {
    const wrapRef = ref<HTMLElement | null>(null)
    const update = vi.fn()
    expose({ wrapRef, update })
    return () =>
      h(
        'div',
        {
          ref: wrapRef,
          class: 'el-scrollbar-stub',
          onScroll: () => emit('scroll', { scrollTop: wrapRef.value?.scrollTop || 0 })
        },
        slots.default?.()
      )
  }
})

const commonStubs = {
  ElScrollbar: ScrollbarStub,
  ElAvatar: { template: '<div class="el-avatar-stub" />' },
  ElTooltip: { template: '<span class="el-tooltip-stub"><slot /></span>' },
  NuistSvgIcon: { template: '<span class="nuist-svg-icon-stub" />' },
  NuistActionButton: { template: '<button class="nuist-action-button-stub"><slot /></button>' },
  NuistAgentChain: { template: '<div class="nuist-agent-chain-stub" />' },
  ChainSegment: { template: '<div class="chain-segment-stub"><slot /></div>' },
  MarkdownRender: {
    template: '<div class="markdown-render-stub">{{ content }}</div>',
    props: ['content']
  }
}

const createTestPinia = (options: { planMode?: boolean } = {}) => {
  const pinia = createPinia()
  const aiSettings = useAiSettingsStore(pinia)
  aiSettings.setToolPermissionMode(options.planMode ? 'plan' : 'ask')
  return pinia
}

const flushAutoScrollFrames = async () => {
  await nextTick()
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
  await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
  await nextTick()
}

const setScrollMetrics = (
  el: HTMLElement,
  metrics: { scrollHeight: number; clientHeight: number; scrollTop: number }
) => {
  Object.defineProperty(el, 'scrollHeight', { value: metrics.scrollHeight, configurable: true })
  Object.defineProperty(el, 'clientHeight', { value: metrics.clientHeight, configurable: true })
  el.scrollTop = metrics.scrollTop
}

const createTimelineMessage = (id: string) => ({
  id,
  role: 'assistant',
  content: '',
  createdAt: '2026-06-04T00:00:00.000Z',
  events: [
    {
      id: `${id}-thinking`,
      type: 'thinking',
      thinkingContent: '正在分析调用链'
    },
    {
      id: `${id}-tools`,
      type: 'tool_group',
      label: 'Tool calls',
      calls: [
        {
          id: `${id}-tool-call`,
          name: 'read_file',
          label: 'Read file',
          arguments: { path: 'src/demo.ts' },
          status: 'done',
          result: '文件内容',
          _expanded: true
        }
      ]
    },
    {
      id: `${id}-agent`,
      type: 'agent',
      agentName: 'review',
      label: '代码审查',
      result: '未发现问题',
      showAgentDetail: true,
      agentMessages: [{ role: 'assistant', content: '子 Agent 结论' }]
    }
  ]
})

const installResizeObserverMock = () => {
  const instances: Array<{ trigger: () => void }> = []
  const OriginalResizeObserver = globalThis.ResizeObserver
  const hadResizeObserver = 'ResizeObserver' in globalThis
  class ResizeObserverMock {
    private readonly callback: ResizeObserverCallback

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback
      instances.push({ trigger: () => this.callback([], this as unknown as ResizeObserver) })
    }

    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverMock)
  return {
    trigger: () => instances.forEach((item) => item.trigger()),
    restore: () => {
      if (OriginalResizeObserver) {
        vi.stubGlobal('ResizeObserver', OriginalResizeObserver)
      } else {
        delete (globalThis as any).ResizeObserver
        if (hadResizeObserver) vi.stubGlobal('ResizeObserver', undefined)
      }
    }
  }
}

describe('AI Chat Controller P0 事件投影', () => {
  it('从 trace 事件投影 ask 卡片并回显答案', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.ask.required',
        data: {
          askId: 'ask-1',
          callId: 'call-ask',
          name: 'ask',
          args: { reason: '需要用户选择方案' },
          questions: [
            {
              id: 'mode',
              header: '实现方式',
              question: '这次用哪种方案？',
              options: [{ label: '最小改动' }, { label: '彻底重构' }]
            }
          ],
          readOnly: true
        }
      }
    })

    let askCall = toolCalls(bindings.messages.value[0]).find((call: any) => call.id === 'call-ask')
    expect(askCall).toBeTruthy()
    expect(askCall.status).toBe('ask_required')
    expect(askCall.askId).toBe('ask-1')
    expect(askCall.questions).toHaveLength(1)
    expect(askCall._expanded).toBe(true)

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.ask.resolved',
        data: {
          askId: 'ask-1',
          callId: 'call-ask',
          name: 'ask',
          answers: [{ questionId: 'mode', selected: ['最小改动'] }],
          readOnly: true
        }
      }
    })

    askCall = toolCalls(bindings.messages.value[0]).find((call: any) => call.id === 'call-ask')
    expect(askCall.status).toBe('done')
    expect(askCall.answers).toEqual([{ questionId: 'mode', selected: ['最小改动'] }])
    expect(
      bindings.messages.value[0].events.some((event: any) => event.type === 'tool_group')
    ).toBe(true)
  })

  it('从 trace 事件把子工具嵌套到父 task 卡片', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-task',
          name: 'task',
          args: { description: '调查 demo', prompt: '检查 sandbox' },
          readOnly: false
        }
      }
    })
    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-task/read-1',
          name: 'read_file',
          args: { path: 'sandbox/base.md' },
          readOnly: true,
          parentCallId: 'call-task'
        }
      }
    })
    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.result',
        data: {
          callId: 'call-task/read-1',
          name: 'read_file',
          result: { ok: true, content: 'demo' },
          readOnly: true,
          parentCallId: 'call-task'
        }
      }
    })

    const taskCall = toolCalls(bindings.messages.value[0]).find(
      (call: any) => call.id === 'call-task'
    )
    expect(taskCall).toBeTruthy()
    expect(taskCall.name).toBe('task')
    expect(taskCall.subCalls).toHaveLength(1)
    expect(taskCall.subCalls[0].id).toBe('call-task/read-1')
    expect(taskCall.subCalls[0].status).toBe('done')
    expect(taskCall.subCalls[0].result).toContain('"content": "demo"')
  })

  it('子工具事件早于父 task 到达时也会即时创建父卡片并显示轨迹', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-task/read-early',
          name: 'read_file',
          args: { path: 'sandbox/early.md' },
          readOnly: true,
          parentCallId: 'call-task'
        }
      }
    })

    let taskCall = toolCalls(bindings.messages.value[0]).find(
      (call: any) => call.id === 'call-task'
    )
    expect(taskCall).toBeTruthy()
    expect(taskCall.status).toBe('running')
    expect(taskCall.subCalls).toHaveLength(1)
    expect(taskCall.subCalls[0].id).toBe('call-task/read-early')
    expect(taskCall.subCalls[0].status).toBe('running')

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.result',
        data: {
          callId: 'call-task/read-early',
          name: 'read_file',
          result: { ok: true, content: 'early' },
          readOnly: true,
          parentCallId: 'call-task'
        }
      }
    })

    taskCall = toolCalls(bindings.messages.value[0]).find((call: any) => call.id === 'call-task')
    expect(taskCall.subCalls).toHaveLength(1)
    expect(taskCall.subCalls[0].status).toBe('done')
    expect(taskCall.subCalls[0].result).toContain('"content": "early"')

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-task',
          name: 'task',
          args: { description: '调查 demo', prompt: '检查 sandbox' },
          readOnly: false
        }
      }
    })

    taskCall = toolCalls(bindings.messages.value[0]).find((call: any) => call.id === 'call-task')
    expect(taskCall).toBeTruthy()
    expect(taskCall.arguments).toEqual({ description: '调查 demo', prompt: '检查 sandbox' })
    expect(taskCall.subCalls).toHaveLength(1)
    expect(taskCall.subCalls[0].id).toBe('call-task/read-early')
    expect(taskCall.subCalls[0].status).toBe('done')
    expect(taskCall.subCalls[0].result).toContain('"content": "early"')
  })

  it('父 task 已存在时子工具结果早于调用事件也会合并到同一个子调用', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-task',
          name: 'task',
          args: { description: '调查 demo', prompt: '检查 sandbox' },
          readOnly: false
        }
      }
    })
    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.result',
        data: {
          callId: 'call-task/read-late-call',
          name: 'read_file',
          result: { ok: true, content: 'late-call' },
          readOnly: true,
          parentCallId: 'call-task'
        }
      }
    })
    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-task/read-late-call',
          name: 'read_file',
          args: { path: 'sandbox/late.md' },
          readOnly: true,
          parentCallId: 'call-task'
        }
      }
    })

    const taskCall = toolCalls(bindings.messages.value[0]).find(
      (call: any) => call.id === 'call-task'
    )
    expect(taskCall).toBeTruthy()
    expect(taskCall.subCalls).toHaveLength(1)
    expect(taskCall.subCalls[0].id).toBe('call-task/read-late-call')
    expect(taskCall.subCalls[0].status).toBe('done')
    expect(taskCall.subCalls[0].arguments).toEqual({ path: 'sandbox/late.md' })
    expect(taskCall.subCalls[0].result).toContain('"content": "late-call"')
  })

  it('子 Agent 流式思考不进入可渲染明细，最终结果只保留为 task 元数据', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)

    controller.dispatch({
      type: 'tool.calls',
      calls: [
        {
          id: 'call-task',
          name: 'task',
          arguments: { description: '检查 demo', prompt: '检查 sandbox' },
          readOnly: false
        }
      ]
    })
    controller.dispatch({
      type: 'agent.chunk',
      chunk: {
        agent_name: 'task',
        parentCallId: 'call-task',
        type: 'thinking',
        data: '先读取 demo'
      }
    })
    controller.dispatch({
      type: 'tool.result',
      result: {
        id: 'call-task',
        name: 'task',
        is_agent: true,
        agent_name: 'task',
        parentCallId: 'call-task',
        content: '子 Agent 已完成检查。',
        agent_messages: [{ role: 'assistant', content: '子 Agent 已完成检查。' }],
        token_usage: { total_tokens: 128, prompt_tokens: 80, completion_tokens: 48 },
        total_time: 1.2,
        raw: { ok: true }
      }
    })

    const message = bindings.messages.value[0]
    const taskCall = toolCalls(message).find((call: any) => call.id === 'call-task')
    expect(taskCall).toBeTruthy()
    expect(taskCall.agentResult).toBe('子 Agent 已完成检查。')
    expect(taskCall.agentMessages).toHaveLength(1)
    expect(taskCall.agentMessages?.[0]?.reasoning_content).toBeUndefined()
    expect(taskCall.tokenUsage.total_tokens).toBe(128)
    expect(taskCall.status).toBe('done')
    expect(message.segments.some((segment: any) => segment.type === 'agent')).toBe(false)
  })

  it('task 卡片只展示子工具轨迹，不展示子 Agent 思考和最终结论', async () => {
    const messages = [
      {
        id: 'assistant-task-ui',
        role: 'assistant',
        content: '',
        createdAt: '2026-06-04T00:00:00.000Z',
        events: [
          {
            id: 'task-group',
            type: 'tool_group',
            label: '工具调用',
            showToolCalls: true,
            calls: [
              {
                id: 'call-task-ui',
                name: 'task',
                label: '子 Agent：检查 demo',
                arguments: { description: '检查 demo', prompt: '检查 sandbox' },
                status: 'done',
                _expanded: true,
                agentResult: '子 Agent 已完成检查。',
                agentMessages: [
                  {
                    role: 'assistant',
                    content: '',
                    tool_calls: [
                      {
                        id: 'read-1',
                        function: {
                          name: 'read_file',
                          arguments: '{"path":"sandbox/base.md"}'
                        }
                      }
                    ]
                  },
                  { role: 'tool', tool_call_id: 'read-1', content: '{"content":"demo"}' },
                  { role: 'assistant', content: '子 Agent 已完成检查。' }
                ],
                toolCallsDetail: [{ name: 'read_file', duration: 0.2, success: true }]
              }
            ]
          }
        ]
      }
    ]

    const wrapper = mount(AiMessageList, {
      props: {
        messages,
        customId: 'p0-task-agent-trace-ui-test'
      },
      global: {
        plugins: [createPinia()],
        stubs: commonStubs
      }
    })

    await nextTick()
    expect(wrapper.find('.task-agent-chain .nuist-agent-chain-stub').exists()).toBe(false)
    expect(wrapper.text()).toContain('子 Agent 轨迹 · 1 个工具明细')
    expect(wrapper.text()).toContain('read_file')
    expect(wrapper.text()).not.toContain('最终结论')
    expect(wrapper.text()).not.toContain('子 Agent 已完成检查。')
    expect(wrapper.text()).not.toContain('0 个子调用')
    expect(wrapper.text()).not.toContain('子 Agent 暂无工具调用轨迹')
  })

  it('父 task 追加 subCalls 时消息展示缓存会立即刷新子 Agent 轨迹', async () => {
    const baseMessage = {
      id: 'assistant-task-live-cache',
      role: 'assistant',
      content: '',
      createdAt: '2026-06-04T00:00:00.000Z',
      segments: [
        {
          _id: 'tool-segment-live-cache',
          type: 'tool',
          source: 'local-agent',
          label: '工具调用',
          showToolCalls: true,
          calls: [
            {
              id: 'call-task-live-cache',
              name: 'explore',
              label: '代码探索',
              category: 'agent',
              arguments: { task: '探索项目结构' },
              status: 'running',
              _expanded: true
            }
          ]
        }
      ]
    }

    const wrapper = mount(AiMessageList, {
      props: {
        messages: [baseMessage],
        customId: 'p0-task-agent-live-cache-test',
        streamingId: 'assistant-task-live-cache'
      },
      global: {
        plugins: [createPinia()],
        stubs: commonStubs
      }
    })

    await nextTick()
    expect(wrapper.text()).toContain('子 Agent 暂无工具调用轨迹')

    const nextMessage = {
      ...baseMessage,
      segments: [
        {
          ...baseMessage.segments[0],
          calls: [
            {
              ...baseMessage.segments[0].calls[0],
              subCalls: [
                {
                  id: 'call-task-live-cache/read-1',
                  name: 'read_file',
                  category: 'filesystem',
                  arguments: { path: 'package.json' },
                  status: 'running',
                  readOnly: true,
                  parentCallId: 'call-task-live-cache'
                }
              ]
            }
          ]
        }
      ]
    }

    await wrapper.setProps({ messages: [nextMessage] })
    await nextTick()

    expect(wrapper.text()).toContain('子 Agent 轨迹 · 1 个子调用')
    expect(wrapper.text()).toContain('读取文件 package.json')
    expect(wrapper.text()).not.toContain('子 Agent 暂无工具调用轨迹')
  })

  it('保留后台 task 的 job 状态并仍挂在父 task 卡片', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)

    controller.dispatch({
      type: 'tool.calls',
      calls: [
        {
          id: 'call-task-bg',
          name: 'task',
          arguments: {
            description: '后台检查',
            prompt: '后台扫描 sandbox',
            run_in_background: true
          },
          readOnly: false
        }
      ]
    })
    controller.dispatch({
      type: 'tool.result',
      result: {
        id: 'call-task-bg',
        name: 'task',
        content: JSON.stringify({ ok: true, background: true, jobId: 'task-1', status: 'running' }),
        raw: { ok: true, background: true, jobId: 'task-1', status: 'running' }
      }
    })

    const taskCall = toolCalls(bindings.messages.value[0]).find(
      (call: any) => call.id === 'call-task-bg'
    )
    expect(taskCall.jobId).toBe('task-1')
    expect(taskCall.background).toBe(true)
    expect(taskCall.status).toBe('running')
    expect(
      bindings.messages.value[0].segments.some((segment: any) => segment.type === 'agent')
    ).toBe(false)
  })

  it('识别并过滤无正文占位回复', () => {
    expect(isPlaceholderAssistantContent('模型本轮只返回了思考内容，未可发送正文')).toBe(true)

    const bindings = createBindings()
    const controller = createChatController(bindings)
    controller.dispatch({
      type: 'run.completed',
      data: {
        runId: 'run-placeholder',
        message: '模型本轮只返回了思考内容，未可发送正文'
      }
    })

    expect(bindings.messages.value[0].content).toBe('')
    expect(bindings.messages.value[0].segments).toEqual([])
  })

  it('过滤 todo_write 和 complete_step 内部工具，不污染普通工具时间线', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-todo',
          name: 'todo_write',
          args: { todos: [{ content: '检查 P0', status: 'in_progress' }] },
          readOnly: true
        }
      }
    })
    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-complete',
          name: 'complete_step',
          args: { step: '检查 P0' },
          readOnly: true
        }
      }
    })

    expect(toolCalls(bindings.messages.value[0])).toEqual([])
  })

  it('恢复任务事件时 completed 状态不会被后续旧状态回滚', () => {
    const message = {
      id: 'assistant-todos',
      role: 'assistant',
      content: '',
      createdAt: '2026-06-04T00:00:00.000Z',
      agentEvents: [
        {
          type: 'tool.call',
          data: {
            callId: 'todo-1',
            name: 'todo_write',
            args: {
              todos: [
                { content: '阅读任务 A', status: 'completed' },
                { content: '阅读任务 B', status: 'in_progress' },
                { content: '修改任务 C', status: 'pending' }
              ]
            }
          }
        },
        {
          type: 'tool.result',
          data: {
            callId: 'complete-2',
            name: 'complete_step',
            result: {
              ok: true,
              step: '阅读任务 B',
              evidence: [{ kind: 'manual', summary: '人工确认阅读完成' }]
            }
          }
        },
        {
          type: 'tool.call',
          data: {
            callId: 'todo-stale',
            name: 'todo_write',
            args: {
              todos: [
                { content: '阅读任务 A', status: 'pending' },
                { content: '阅读任务 B', status: 'in_progress' },
                { content: '修改任务 C', status: 'pending' }
              ]
            }
          }
        }
      ]
    }

    const todos = collectLatestTodos([message])

    expect(todos.map((todo) => [todo.content, todo.status])).toEqual([
      ['阅读任务 A', 'completed'],
      ['阅读任务 B', 'completed'],
      ['修改任务 C', 'in_progress']
    ])
  })

  it('ask 问询不在消息链中渲染表单，由输入区面板提交结构化答案', async () => {
    const messages = [
      {
        id: 'assistant-ask-ui',
        role: 'assistant',
        content: '',
        createdAt: '2026-06-04T00:00:00.000Z',
        events: [
          {
            id: 'ask-group',
            type: 'tool_group',
            label: '工具调用',
            showToolCalls: true,
            calls: [
              {
                id: 'call-ask-ui',
                name: 'ask',
                label: '询问用户',
                category: 'interaction',
                arguments: {},
                status: 'ask_required',
                askId: 'ask-ui-1',
                _expanded: true,
                questions: [
                  {
                    id: 'mode',
                    header: '实现方式',
                    question: '这次用哪种方案？',
                    options: [
                      { label: '最小改动', description: '优先稳定' },
                      { label: '彻底重构', description: '优先架构' }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      }
    ]

    const wrapper = mount(AiMessageList, {
      props: {
        messages,
        customId: 'p0-ask-ui-test'
      },
      global: {
        plugins: [createPinia()],
        stubs: commonStubs
      }
    })

    await nextTick()
    expect(wrapper.find('.tool-ask-panel').exists()).toBe(false)
    expect(wrapper.find('.ai-ask-panel').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('询问用户')
    expect(wrapper.text()).not.toContain('待选择')
    expect(collectPendingToolAsks(messages)).toEqual([
      expect.objectContaining({
        askId: 'ask-ui-1',
        callId: 'call-ask-ui'
      })
    ])

    const askWrapper = mount(AiAskPanel, {
      props: {
        asks: [
          {
            askId: 'ask-ui-1',
            callId: 'call-ask-ui',
            label: '询问用户',
            questions: messages[0].events[0].calls[0].questions
          }
        ]
      },
      global: {
        stubs: {
          NuistSvgIcon: commonStubs.NuistSvgIcon,
          ElInput: {
            props: ['modelValue'],
            emits: ['update:modelValue'],
            template: '<input class="el-input-stub" :value="modelValue" />'
          }
        }
      }
    })

    expect(askWrapper.find('.ai-ask-panel').exists()).toBe(true)
    expect(askWrapper.text()).toContain('这次用哪种方案？')

    await askWrapper.findAll('.ai-ask-option')[0].trigger('click')
    await nextTick()
    await askWrapper.find('.ai-ask-submit').trigger('click')

    expect(askWrapper.emitted('resolveAsk')).toEqual([
      ['ask-ui-1', [{ questionId: 'mode', selected: ['最小改动'] }]]
    ])
  })

  it('恢复后的 approval 状态可以定位历史消息并完成签收', () => {
    const messages = [
      {
        id: 'assistant-approval',
        role: 'assistant',
        content: '',
        createdAt: '2026-06-04T00:00:00.000Z',
        events: [
          {
            id: 'approval-group',
            type: 'tool_group',
            label: '工具调用',
            calls: [
              {
                id: 'call-edit',
                name: 'edit_file',
                label: '编辑文件',
                arguments: { path: 'src/lib/copy.js' },
                status: 'approval_required',
                approvalId: 'approval-1',
                risk: 'write'
              }
            ]
          }
        ]
      }
    ]

    expect(collectPendingToolApprovals(messages)).toEqual([
      expect.objectContaining({
        approvalId: 'approval-1',
        callId: 'call-edit'
      })
    ])
    expect(findToolApprovalMessageId(messages, 'approval-1')).toBe('assistant-approval')

    expect(
      patchToolApprovalInMessages(messages, 'approval-1', {
        status: 'running',
        approved: true
      })
    ).toBe(true)

    expect(collectPendingToolApprovals(messages)).toEqual([])
    expect(messages[0].events[0].calls[0]).toMatchObject({
      status: 'running',
      approved: true
    })
  })

  it('approval 由输入区面板签收，主消息链只保留状态痕迹', async () => {
    const messages = [
      {
        id: 'assistant-approval-ui',
        role: 'assistant',
        content: '',
        createdAt: '2026-06-04T00:00:00.000Z',
        events: [
          {
            id: 'approval-group',
            type: 'tool_group',
            label: '工具调用',
            calls: [
              {
                id: 'call-edit-ui',
                name: 'edit_file',
                label: '编辑文件',
                arguments: { path: 'src/lib/copy.js' },
                status: 'approval_required',
                approvalId: 'approval-ui-1',
                risk: 'write'
              }
            ]
          }
        ]
      }
    ]

    const wrapper = mount(AiMessageList, {
      props: {
        messages,
        customId: 'p1-approval-ui-test'
      },
      global: {
        plugins: [createPinia()],
        stubs: commonStubs
      }
    })

    await nextTick()
    expect(wrapper.find('.approval-btn').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('允许')
    expect(wrapper.text()).not.toContain('拒绝')
    expect(collectPendingToolApprovals(messages)).toEqual([
      expect.objectContaining({
        approvalId: 'approval-ui-1',
        callId: 'call-edit-ui'
      })
    ])

    const approvalWrapper = mount(AiApprovalPanel, {
      props: {
        approvals: collectPendingToolApprovals(messages)
      },
      global: {
        stubs: {
          NuistSvgIcon: commonStubs.NuistSvgIcon
        }
      }
    })

    expect(approvalWrapper.find('.ai-approval-panel').exists()).toBe(true)
    expect(approvalWrapper.text()).toContain('编辑文件')

    await approvalWrapper.find('.ai-approval-btn.allow').trigger('click')
    await approvalWrapper.find('.ai-approval-btn.reject').trigger('click')

    expect(approvalWrapper.emitted('resolveApproval')).toEqual([
      ['approval-ui-1', true, false],
      ['approval-ui-1', false, false]
    ])
  })

  it('run completed 会把残留 running 工具结算为 stopped', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-running',
          name: 'read_file',
          args: { path: 'src/main.js' },
          readOnly: true
        }
      }
    })
    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.call',
        data: {
          callId: 'call-done',
          name: 'project_search',
          args: { query: 'demo' },
          readOnly: true
        }
      }
    })
    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'tool.result',
        data: {
          callId: 'call-done',
          name: 'project_search',
          result: { ok: true, matches: [] },
          readOnly: true
        }
      }
    })

    controller.dispatch({
      type: 'run.completed',
      data: {
        runId: 'run-stopped',
        message: '完成'
      }
    })

    const calls = toolCalls(bindings.messages.value[0])
    expect(calls.find((call: any) => call.id === 'call-running')?.status).toBe('stopped')
    expect(calls.find((call: any) => call.id === 'call-done')?.status).toBe('done')
  })

  it('补拉恢复 run trace 后保留思考、工具和最终回复', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)
    const message = bindings.messages.value[0]

    controller.hydrateMessageTrace(message, [
      {
        type: 'run.metadata',
        data: {
          runId: 'run-hydrate',
          context: { estimatedTokens: 128 }
        }
      },
      {
        type: 'model.reasoning.delta',
        data: { content: '先阅读 demo。' }
      },
      {
        type: 'tool.call',
        data: {
          callId: 'call-read',
          name: 'read_file',
          args: { path: 'README.md' },
          readOnly: true
        }
      },
      {
        type: 'tool.result',
        data: {
          callId: 'call-read',
          name: 'read_file',
          result: { ok: true, content: 'demo' },
          readOnly: true
        }
      },
      {
        type: 'model.round.completed',
        data: {
          content: '最终回复已恢复。',
          hasToolCalls: false
        }
      },
      {
        type: 'run.completed',
        data: {
          runId: 'run-hydrate',
          completedAt: '2026-06-04T00:00:01.000Z'
        }
      }
    ])

    expect(message.content).toBe('最终回复已恢复。')
    expect(message.segments.some((segment: any) => segment.type === 'thinking')).toBe(true)
    expect(toolCalls(message).find((call: any) => call.id === 'call-read')?.status).toBe('done')
    expect(message.events.some((event: any) => event.type === 'thinking')).toBe(true)
    expect(message.events.some((event: any) => event.type === 'tool_group')).toBe(true)
    expect(message.events.some((event: any) => event.type === 'reply')).toBe(true)
  })

  it('补拉恢复 run trace 时不把子 Agent 思考写入主思考或可渲染明细', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)
    const message = bindings.messages.value[0]

    controller.hydrateMessageTrace(message, [
      {
        type: 'tool.call',
        data: {
          callId: 'call-task',
          name: 'task',
          args: { subagent_type: 'explore', prompt: '检查项目结构' },
          readOnly: false
        }
      },
      {
        type: 'model.reasoning.delta',
        data: {
          runId: 'run-hydrate-agent-thinking',
          round: 0,
          content: '主 Agent 先委派子任务。',
        }
      },
      {
        type: 'model.reasoning.delta',
        data: {
          runId: 'run-hydrate-agent-thinking',
          round: 0,
          parentCallId: 'call-task',
          content: '子 Agent 正在检查 src 目录。',
          agent_name: 'explore'
        }
      },
      {
        type: 'model.round.completed',
        data: {
          content: '最终回复。',
          hasToolCalls: false
        }
      }
    ])

    const thinkingSegments = (message.segments || []).filter((segment: any) => segment.type === 'thinking')
    expect(thinkingSegments).toHaveLength(1)
    expect(thinkingSegments[0].thinkingContent).toBe('主 Agent 先委派子任务。')
    expect(thinkingSegments[0].thinkingContent).not.toContain('子 Agent 正在检查')

    const taskCall = toolCalls(message).find((call: any) => call.id === 'call-task')
    expect(taskCall).toBeTruthy()
    expect(taskCall.agentMessages).toBeUndefined()
  })

  it('多轮 usage 累计资源消耗，但上下文水位使用最近请求快照', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)
    const message = bindings.messages.value[0]

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'model.usage',
        data: {
          runId: 'run-usage',
          round: 0,
          usage: {
            prompt_tokens: 1000,
            completion_tokens: 100,
            total_tokens: 1100,
            reasoning_tokens: 20,
            prompt_cache_hit_tokens: 700,
            prompt_cache_miss_tokens: 300
          },
          context: {
            measuredPromptTokens: 1000,
            maxContextTokens: 10000,
            tokenSource: 'usage'
          }
        }
      }
    })

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'model.usage',
        data: {
          runId: 'run-usage',
          round: 1,
          usage: {
            prompt_tokens: 1800,
            completion_tokens: 200,
            total_tokens: 2000,
            reasoning_tokens: 30,
            prompt_cache_hit_tokens: 1400,
            prompt_cache_miss_tokens: 400
          },
          context: {
            measuredPromptTokens: 1800,
            maxContextTokens: 10000,
            tokenSource: 'usage'
          }
        }
      }
    })

    expect(message.runMeta.usageRounds).toHaveLength(2)
    expect(message.runMeta.usageTotal).toMatchObject({
      prompt_tokens: 2800,
      completion_tokens: 300,
      total_tokens: 3100,
      reasoning_tokens: 50,
      prompt_cache_hit_tokens: 2100,
      prompt_cache_miss_tokens: 700
    })
    expect(bindings.localAgentDebug.promptTokens).toBe(2800)
    expect(bindings.localAgentDebug.completionTokens).toBe(300)
    expect(bindings.localAgentDebug.reasoningTokens).toBe(50)
    expect(bindings.localAgentDebug.totalTokens).toBe(3100)
    expect(bindings.localAgentDebug.cacheHitTokens).toBe(2100)
    expect(bindings.localAgentDebug.cacheMissTokens).toBe(700)
    expect(bindings.localAgentDebug.contextUsedTokens).toBe(1800)
    expect(bindings.localAgentDebug.contextWindowTokens).toBe(10000)
    expect(bindings.localAgentDebug.contextRatio).toBe(0.18)
  })

  it('新一轮 run.metadata 的低可信估算不会覆盖上一轮实测上下文水位', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)
    const message = bindings.messages.value[0]

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'model.usage',
        data: {
          runId: 'run-prev',
          round: 0,
          usage: {
            prompt_tokens: 11775,
            completion_tokens: 700,
            total_tokens: 12475
          },
          context: {
            measuredPromptTokens: 11775,
            maxContextTokens: 1000000,
            tokenSource: 'usage'
          }
        }
      }
    })

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'run.metadata',
        data: {
          runId: 'run-next',
          context: {
            messageCount: 5,
            charCount: 1622,
            estimatedTokens: 4200,
            maxContextTokens: 1000000,
            tokenPerChar: 0.25,
            tokenSource: 'estimate'
          }
        }
      }
    })

    expect(message.runMeta.context).toMatchObject({
      messageCount: 5,
      charCount: 1622,
      estimatedTokens: 4200,
      contextUsedTokens: 11775,
      maxContextTokens: 1000000,
      tokenSource: 'estimate',
      contextSnapshotStatus: 'previous'
    })
    expect(bindings.localAgentDebug.contextUsedTokens).toBe(11775)
    expect(bindings.localAgentDebug.contextSnapshotStatus).toBe('previous')
    expect(bindings.localAgentDebug.contextSource).toBe('estimate')
    expect(bindings.localAgentDebug.contextRatio).toBe(11775 / 1000000)

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'model.usage',
        data: {
          runId: 'run-next',
          round: 0,
          usage: {
            prompt_tokens: 12437,
            completion_tokens: 95,
            total_tokens: 12532
          },
          context: {
            measuredPromptTokens: 12437,
            maxContextTokens: 1000000,
            tokenSource: 'usage'
          }
        }
      }
    })

    expect(message.runMeta.context).toMatchObject({
      measuredPromptTokens: 12437,
      contextUsedTokens: 12437,
      maxContextTokens: 1000000,
      tokenSource: 'usage',
      contextSnapshotStatus: 'measured'
    })
    expect(bindings.localAgentDebug.contextUsedTokens).toBe(12437)
    expect(bindings.localAgentDebug.contextSnapshotStatus).toBe('measured')
    expect(bindings.localAgentDebug.contextSource).toBe('usage')
  })

  it('同一轮 model.usage 事件与 usage action 共存时不会重复累计', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)
    const message = bindings.messages.value[0]

    const usage = {
      prompt_tokens: 1200,
      completion_tokens: 80,
      total_tokens: 1280,
      reasoning_tokens: 10,
      prompt_cache_hit_tokens: 900,
      prompt_cache_miss_tokens: 300
    }
    const context = {
      measuredPromptTokens: 1200,
      maxContextTokens: 8000,
      tokenSource: 'usage'
    }

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'model.usage',
        data: {
          runId: 'run-dedupe',
          round: 0,
          usage,
          context
        }
      }
    })
    controller.dispatch({
      type: 'usage',
      usage,
      context,
      meta: {
        runId: 'run-dedupe',
        round: 0
      }
    })

    expect(message.runMeta.usageRounds).toHaveLength(1)
    expect(message.runMeta.usageTotal).toMatchObject({
      prompt_tokens: 1200,
      completion_tokens: 80,
      total_tokens: 1280,
      reasoning_tokens: 10,
      prompt_cache_hit_tokens: 900,
      prompt_cache_miss_tokens: 300
    })
    expect(bindings.localAgentDebug.promptTokens).toBe(1200)
    expect(bindings.localAgentDebug.contextUsedTokens).toBe(1200)
  })

  it('子 Agent usage 计入资源累计，但不覆盖主 Agent 上下文快照', () => {
    const bindings = createBindings()
    const controller = createChatController(bindings)
    const message = bindings.messages.value[0]

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'model.usage',
        data: {
          runId: 'run-main',
          round: 0,
          usage: {
            prompt_tokens: 24000,
            completion_tokens: 600,
            total_tokens: 24600,
            prompt_cache_hit_tokens: 18000,
            prompt_cache_miss_tokens: 6000
          },
          context: {
            measuredPromptTokens: 24000,
            maxContextTokens: 1000000,
            tokenSource: 'usage'
          }
        }
      }
    })

    controller.dispatch({
      type: 'trace.event',
      event: {
        type: 'model.usage',
        data: {
          runId: 'run-main',
          round: 0,
          parentCallId: 'call-task',
          usage: {
            prompt_tokens: 3000,
            completion_tokens: 120,
            total_tokens: 3120,
            prompt_cache_hit_tokens: 1000,
            prompt_cache_miss_tokens: 2000
          },
          context: {
            measuredPromptTokens: 3000,
            maxContextTokens: 1000000,
            tokenSource: 'usage'
          }
        }
      }
    })

    expect(message.runMeta.usageRounds).toHaveLength(2)
    expect(message.runMeta.usageTotal).toMatchObject({
      prompt_tokens: 27000,
      completion_tokens: 720,
      total_tokens: 27720,
      prompt_cache_hit_tokens: 19000,
      prompt_cache_miss_tokens: 8000
    })
    expect(message.runMeta.context).toMatchObject({
      measuredPromptTokens: 24000,
      maxContextTokens: 1000000
    })
    expect(bindings.localAgentDebug.promptTokens).toBe(27000)
    expect(bindings.localAgentDebug.totalTokens).toBe(27720)
    expect(bindings.localAgentDebug.contextUsedTokens).toBe(24000)
    expect(bindings.localAgentDebug.contextWindowTokens).toBe(1000000)
    expect(bindings.localAgentDebug.contextRatio).toBe(0.024)
  })

  it('上下文面板展示本轮预估，避免新一轮发送时显示为空快照', () => {
    const wrapper = mount(ContextUsagePanel, {
      props: {
        debug: {
          contextUsedTokens: 1200,
          contextWindowTokens: 10000,
          contextSource: 'estimate',
          contextSnapshotStatus: 'pending',
          estimatedContextTokens: 1200,
          contextRatio: 0.12,
          historyMessages: 2,
          historyChars: 120,
          historyRounds: 0,
          reasoningEffort: 'high'
        },
        messages: []
      },
      global: {
        stubs: {
          ElTag: { template: '<span class="el-tag-stub"><slot /></span>' },
          NuistSvgIcon: commonStubs.NuistSvgIcon
        }
      }
    })

    expect(wrapper.text()).toContain('本轮上下文 1,200 / 10,000')
    expect(wrapper.text()).toContain('本轮预估')
  })

  it('消息持续加载时底部自动贴底，用户上翻后不抢滚动', async () => {
    const messages = [
      {
        id: 'assistant-scroll',
        role: 'assistant',
        content: '第一段',
        createdAt: '2026-06-04T00:00:00.000Z',
        events: [{ id: 'reply-1', type: 'reply', content: '第一段' }]
      }
    ]
    const wrapper = mount(AiMessageList, {
      props: {
        messages,
        customId: 'p0-scroll-test',
        streamingId: 'assistant-scroll',
        streamingChunkCount: 1
      },
      global: {
        plugins: [createPinia()],
        stubs: commonStubs
      }
    })

    const outerScrollbar = wrapper.find('.el-scrollbar-stub').element as HTMLElement
    setScrollMetrics(outerScrollbar, { scrollHeight: 1000, clientHeight: 300, scrollTop: 700 })

    await wrapper.setProps({
      messages: [
        {
          ...messages[0],
          content: '第一段\n第二段',
          events: [{ id: 'reply-1', type: 'reply', content: '第一段\n第二段' }]
        }
      ],
      streamingChunkCount: 2
    })
    await flushAutoScrollFrames()
    expect(outerScrollbar.scrollTop).toBe(1000)

    setScrollMetrics(outerScrollbar, { scrollHeight: 1200, clientHeight: 300, scrollTop: 200 })
    await wrapper.find('.el-scrollbar-stub').trigger('scroll')

    await wrapper.setProps({
      messages: [
        {
          ...messages[0],
          content: '第一段\n第二段\n第三段',
          events: [{ id: 'reply-1', type: 'reply', content: '第一段\n第二段\n第三段' }]
        }
      ],
      streamingChunkCount: 3
    })
    await flushAutoScrollFrames()
    expect(outerScrollbar.scrollTop).toBe(200)

    setScrollMetrics(outerScrollbar, { scrollHeight: 1600, clientHeight: 300, scrollTop: 200 })
    await wrapper.setProps({
      messages: [
        {
          ...messages[0],
          content: '第一段\n第二段\n第三段',
          events: [{ id: 'reply-1', type: 'reply', content: '第一段\n第二段\n第三段' }]
        },
        {
          id: 'assistant-scroll-next',
          role: 'assistant',
          content: '新回复',
          createdAt: '2026-06-04T00:00:02.000Z',
          events: [{ id: 'reply-next', type: 'reply', content: '新回复' }]
        }
      ]
    })
    await flushAutoScrollFrames()
    expect(outerScrollbar.scrollTop).toBe(1600)
  })

  it('长 Markdown 渲染后续增高时保持底部贴合，用户上翻后不抢滚动', async () => {
    const resizeObserver = installResizeObserverMock()
    const messages = [
      {
        id: 'assistant-markdown-scroll',
        role: 'assistant',
        content: '# 长回复\n\n' + '正文\n'.repeat(80),
        createdAt: '2026-06-04T00:00:00.000Z',
        events: [
          {
            id: 'reply-markdown',
            type: 'reply',
            content: '# 长回复\n\n' + '正文\n'.repeat(80)
          }
        ]
      }
    ]

    try {
      const wrapper = mount(AiMessageList, {
        props: {
          messages,
          customId: 'p0-markdown-scroll-test',
          streamingId: 'assistant-markdown-scroll',
          streamingChunkCount: 1
        },
        global: {
          plugins: [createPinia()],
          stubs: commonStubs
        }
      })

      const outerScrollbar = wrapper.find('.el-scrollbar-stub').element as HTMLElement
      setScrollMetrics(outerScrollbar, { scrollHeight: 1000, clientHeight: 300, scrollTop: 700 })
      await flushAutoScrollFrames()

      setScrollMetrics(outerScrollbar, { scrollHeight: 1320, clientHeight: 300, scrollTop: 700 })
      resizeObserver.trigger()
      await flushAutoScrollFrames()
      expect(outerScrollbar.scrollTop).toBe(1320)

      setScrollMetrics(outerScrollbar, { scrollHeight: 1400, clientHeight: 300, scrollTop: 260 })
      await wrapper.find('.el-scrollbar-stub').trigger('scroll')
      resizeObserver.trigger()
      await flushAutoScrollFrames()
      expect(outerScrollbar.scrollTop).toBe(260)
    } finally {
      resizeObserver.restore()
    }
  })

  it('巨量消息只渲染可见窗口，减少滚动 DOM 压力', async () => {
    const messages = Array.from({ length: 220 }, (_, index) => ({
      id: `message-${index}`,
      role: index % 2 === 0 ? 'user' : 'assistant',
      content: `第 ${index} 条消息`,
      createdAt: '2026-06-04T00:00:00.000Z'
    }))

    const wrapper = mount(AiMessageList, {
      props: {
        messages,
        customId: 'p0-virtual-message-test'
      },
      global: {
        plugins: [createPinia()],
        stubs: commonStubs
      }
    })

    const outerScrollbar = wrapper.find('.el-scrollbar-stub').element as HTMLElement
    setScrollMetrics(outerScrollbar, { scrollHeight: 38000, clientHeight: 360, scrollTop: 0 })
    await wrapper.find('.el-scrollbar-stub').trigger('scroll')
    await flushAutoScrollFrames()

    const firstWindowItems = wrapper.findAll('.message-item')
    expect(firstWindowItems.length).toBeLessThan(60)
    expect(firstWindowItems.length).toBeGreaterThan(1)
    expect(wrapper.find('[data-message-id="message-0"]').exists()).toBe(true)
    expect(wrapper.find('[data-message-id="message-219"]').exists()).toBe(false)

    setScrollMetrics(outerScrollbar, { scrollHeight: 38000, clientHeight: 360, scrollTop: 37000 })
    await wrapper.find('.el-scrollbar-stub').trigger('scroll')
    await flushAutoScrollFrames()

    expect(wrapper.findAll('.message-item').length).toBeLessThan(60)
    expect(wrapper.find('[data-message-id="message-219"]').exists()).toBe(true)
  })

  it('回复过程中展开 timeline，回复完成后折叠该回复链全部块', async () => {
    const message = createTimelineMessage('assistant-timeline')
    const wrapper = mount(AiMessageList, {
      props: {
        messages: [message],
        customId: 'p0-collapse-timeline-test',
        streamingId: 'assistant-timeline'
      },
      global: {
        plugins: [createPinia()],
        stubs: commonStubs
      }
    })

    await nextTick()
    expect(wrapper.find('.thinking-body').exists()).toBe(true)
    expect(wrapper.find('.tool-card-list').exists()).toBe(true)
    expect(wrapper.find('.tool-call-detail-card').exists()).toBe(true)
    expect(wrapper.find('.agent-block-body').exists()).toBe(true)

    await wrapper.setProps({ streamingId: undefined })
    await flushAutoScrollFrames()

    expect(wrapper.find('.thinking-body').exists()).toBe(false)
    expect(wrapper.find('.tool-card-list').exists()).toBe(false)
    expect(wrapper.find('.tool-call-detail-card').exists()).toBe(false)
    expect(wrapper.find('.agent-block-body').exists()).toBe(false)
  })

  it('普通模式不会把独立 file_preview 当作主链工具展示', async () => {
    const messages = [
      {
        id: 'assistant-preview-hidden',
        role: 'assistant',
        content: '',
        createdAt: '2026-06-04T00:00:00.000Z',
        events: [
          {
            id: 'preview-event',
            type: 'tool_preview',
            call: {
              id: 'call-preview-hidden',
              name: 'file_preview',
              label: 'Preview change',
              arguments: { path: 'src/demo.ts' },
              status: 'done',
              previewChange: {
                path: 'src/demo.ts',
                diff: '--- a/src/demo.ts\n+++ b/src/demo.ts\n@@\n-old\n+new'
              },
              _expanded: true
            }
          }
        ]
      }
    ]

    const wrapper = mount(AiMessageList, {
      props: {
        messages,
        customId: 'p0-preview-hidden-test'
      },
      global: {
        plugins: [createTestPinia({ planMode: false })],
        stubs: commonStubs
      }
    })

    await nextTick()
    expect(wrapper.find('.tool-call-card').exists()).toBe(false)
    expect(wrapper.find('.tool-preview-wrapper').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('src/demo.ts')
    expect(wrapper.text()).not.toContain('+new')
  })

  it('普通模式仍在写入工具卡片内展示 previewChange 证据', async () => {
    const messages = [
      {
        id: 'assistant-write-preview',
        role: 'assistant',
        content: '',
        createdAt: '2026-06-04T00:00:00.000Z',
        events: [
          {
            id: 'write-group',
            type: 'tool_group',
            label: 'Tool calls',
            calls: [
              {
                id: 'call-edit-preview',
                name: 'edit_file',
                label: 'Edit file',
                arguments: {
                  path: 'src/demo.ts',
                  oldText: 'old',
                  newText: 'new'
                },
                status: 'done',
                previewChange: {
                  path: 'src/demo.ts',
                  diff: '--- a/src/demo.ts\n+++ b/src/demo.ts\n@@\n-old\n+new'
                },
                _expanded: true
              }
            ]
          }
        ]
      }
    ]

    const wrapper = mount(AiMessageList, {
      props: {
        messages,
        customId: 'p0-write-preview-test'
      },
      global: {
        plugins: [createTestPinia({ planMode: false })],
        stubs: commonStubs
      }
    })

    await nextTick()
    expect(wrapper.findAll('.tool-call-card')).toHaveLength(1)
    expect(wrapper.find('.tool-preview-wrapper').exists()).toBe(true)
    expect(wrapper.text()).toContain('src/demo.ts')
    expect(wrapper.text()).toContain('+new')
  })

  it('计划模式保留独立 file_preview 作为拟议变更', async () => {
    const messages = [
      {
        id: 'assistant-plan-preview',
        role: 'assistant',
        content: '',
        createdAt: '2026-06-04T00:00:00.000Z',
        events: [
          {
            id: 'preview-event',
            type: 'tool_preview',
            call: {
              id: 'call-preview-plan',
              name: 'file_preview',
              label: 'Preview change',
              arguments: { path: 'src/demo.ts' },
              status: 'done',
              previewChange: {
                path: 'src/demo.ts',
                diff: '--- a/src/demo.ts\n+++ b/src/demo.ts\n@@\n-old\n+new'
              },
              _expanded: true
            }
          }
        ]
      }
    ]

    const wrapper = mount(AiMessageList, {
      props: {
        messages,
        customId: 'p0-plan-preview-test'
      },
      global: {
        plugins: [createTestPinia({ planMode: true })],
        stubs: commonStubs
      }
    })

    await nextTick()
    expect(wrapper.findAll('.tool-call-card')).toHaveLength(1)
    expect(wrapper.find('.tool-preview-wrapper').exists()).toBe(true)
    expect(wrapper.text()).toContain('src/demo.ts')
    expect(wrapper.text()).toContain('+new')
  })
})
