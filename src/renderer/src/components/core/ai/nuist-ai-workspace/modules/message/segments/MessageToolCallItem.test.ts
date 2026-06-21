import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import MessageToolCallItem from './MessageToolCallItem.vue'
import { getTaskAutoSelectionPanel } from '../../../composables/infra/task-auto-selection'
import type { ToolCallItem, ToolRenderHelpers } from '../../../types/tools'

const MarkdownStub = defineComponent({
  name: 'MarkdownRender',
  props: {
    content: {
      type: String,
      default: ''
    }
  },
  setup(props) {
    return () => h('div', { class: 'markdown-stub' }, props.content)
  }
})

const IconStub = defineComponent({
  name: 'NuistSvgIcon',
  setup() {
    return () => h('span', { class: 'icon-stub' })
  }
})

const ActionButtonStub = defineComponent({
  name: 'NuistActionButton',
  emits: ['click'],
  setup(_, { emit, slots }) {
    return () =>
      h(
        'button',
        {
          class: 'action-button-stub',
          onClick: (event: MouseEvent) => emit('click', event)
        },
        slots.default?.()
      )
  }
})

const createHelpers = (): ToolRenderHelpers => ({
  resolveToolIcon: () => 'ri:robot-line',
  getToolSummary: () => '子 Agent',
  getToolMeta: (tool) => getTaskAutoSelectionPanel(tool)?.failureLabel || '',
  isToolSettled: () => true,
  isToolRunning: () => false,
  getToolStatusClass: () => 'is-done',
  getToolStatusIcon: () => 'ri:check-line',
  getToolStatusText: () => '完成',
  useCompactToolStatus: () => false,
  canExpandTool: () => true,
  isQuietTool: () => false,
  isTerminalToolCall: () => false,
  isTaskToolCall: (tool) => tool.name === 'task',
  shouldShowNestedPanel: () => false,
  getNestedToolCalls: () => [],
  getNestedPanelTitle: () => '子 Agent 轨迹',
  getTaskAgentMeta: () => '',
  getTaskAgentResult: () => '',
  getTaskAutoSelectionPanel,
  getToolAbsolutePath: () => '',
  getToolTargetPath: () => '',
  getReadableContent: () => '',
  getToolPreviewChange: () => null,
  getToolPreviewDiffLines: () => [],
  getDiffLineClass: () => 'context',
  getToolPreviewMeta: () => '',
  getTerminalCommand: () => '',
  getTerminalCommandPreview: () => '',
  getTerminalExitCode: () => null,
  getTerminalOutput: () => '',
  getTerminalStderr: () => '',
  getTerminalWorkdir: () => '',
  hasTerminalResult: () => false,
  isTerminalPending: () => false,
  getMarkdownContent: (content) => content
})

const autoSelectionPrompt = '请审查当前改动的风险和测试缺口。'
const autoSelectionSuggestedTask = `task({ subagent_type: "review", prompt: ${JSON.stringify(autoSelectionPrompt)} })`

const createAutoSelectionTool = (): ToolCallItem => ({
  id: 'call-task',
  name: 'task',
  arguments: {},
  status: 'done',
  result: JSON.stringify({
    ok: false,
    requiresSelection: true,
    failureType: 'ambiguous_candidates',
    message: '自动选择存在多个接近候选。',
    guidance: '请根据候选 reason 显式选择。',
    candidates: [
      {
        name: 'review',
        title: '代码审查',
        description: '审查风险和测试缺口',
        score: 5,
        confidence: 'low',
        reason: '命中意图词:review',
        tags: ['review'],
        suggestedTask: autoSelectionSuggestedTask
      }
    ]
  })
})

describe('MessageToolCallItem 自动选择失败提示', () => {
  it('展示候选解释并复制显式 task 调用建议', async () => {
    const wrapper = mount(MessageToolCallItem, {
      props: {
        tool: createAutoSelectionTool(),
        expanded: true,
        helpers: createHelpers()
      },
      global: {
        stubs: {
          MarkdownRender: MarkdownStub,
          NuistSvgIcon: IconStub,
          NuistActionButton: ActionButtonStub,
          ElTooltip: { template: '<span><slot /></span>' },
          ElScrollbar: { template: '<div><slot /></div>' },
          MessageNestedToolCalls: true,
          MessageTerminalToolDetail: true
        }
      }
    })

    expect(wrapper.find('.task-auto-selection-card').exists()).toBe(true)
    expect(wrapper.text()).toContain('需要选择子 Agent')
    expect(wrapper.text()).toContain('候选不明确')
    expect(wrapper.text()).toContain('代码审查')
    expect(wrapper.text()).toContain('score=5')
    expect(wrapper.text()).toContain('命中意图词:review')

    await wrapper.find('.candidate-copy').trigger('click')

    expect(wrapper.emitted('copy')?.[0]).toEqual([autoSelectionSuggestedTask])
    expect(wrapper.emitted('copy')?.[0]?.[0]).toContain(JSON.stringify(autoSelectionPrompt))
    expect(wrapper.emitted('copy')?.[0]?.[0]).not.toContain('请在这里填写子任务说明')
  })

  it('普通 task 结果不显示自动选择失败面板和子 Agent 最终结论', () => {
    const tool: ToolCallItem = {
      id: 'call-task',
      name: 'task',
      arguments: {},
      status: 'done',
      result: JSON.stringify({ ok: true, answer: '完成' })
    }
    const helpers = createHelpers()
    const wrapper = mount(MessageToolCallItem, {
      props: {
        tool,
        expanded: true,
        helpers: {
          ...helpers,
          getTaskAgentResult: () => '完成'
        }
      },
      global: {
        stubs: {
          MarkdownRender: MarkdownStub,
          NuistSvgIcon: IconStub,
          NuistActionButton: ActionButtonStub,
          ElTooltip: { template: '<span><slot /></span>' },
          ElScrollbar: { template: '<div><slot /></div>' },
          MessageNestedToolCalls: true,
          MessageTerminalToolDetail: true
        }
      }
    })

    expect(wrapper.find('.task-auto-selection-card').exists()).toBe(false)
    expect(wrapper.find('.task-agent-result').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('最终结论')
  })
})

describe('MessageToolCallItem 只读工具失败态', () => {
  it('失败的读取文件保持紧凑行样式', () => {
    const tool: ToolCallItem = {
      id: 'call-read-file',
      name: 'read_file',
      arguments: { path: 'assets/binary-probe.bin' },
      status: 'error',
      result: JSON.stringify({ ok: false, error: '二进制文件无法按文本读取' }),
      readOnly: true
    }
    const helpers = createHelpers()
    const wrapper = mount(MessageToolCallItem, {
      props: {
        tool,
        expanded: false,
        helpers: {
          ...helpers,
          getToolSummary: () => '读取文件 assets/binary-probe.bin',
          getToolMeta: () => '失败：二进制文件无法按文本读取 · 只读',
          getToolStatusClass: () => 'is-error',
          getToolStatusIcon: () => 'ri:error-warning-line',
          getToolStatusText: () => '失败',
          useCompactToolStatus: () => true,
          isQuietTool: () => true,
          canExpandTool: () => true
        }
      },
      global: {
        stubs: {
          MarkdownRender: MarkdownStub,
          NuistSvgIcon: IconStub,
          NuistActionButton: ActionButtonStub,
          ElTooltip: { template: '<span><slot /></span>' },
          ElScrollbar: { template: '<div><slot /></div>' },
          MessageNestedToolCalls: true,
          MessageTerminalToolDetail: true
        }
      }
    })

    expect(wrapper.find('.tool-call-row.quiet').exists()).toBe(true)
    expect(wrapper.find('.status-badge.compact.is-error').exists()).toBe(true)
    expect(wrapper.find('.status-badge').text()).not.toContain('失败')
    expect(wrapper.text()).toContain('失败：二进制文件无法按文本读取')
  })
})
