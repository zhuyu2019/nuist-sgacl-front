import { describe, expect, it } from 'vitest'
import {
  buildAssistantReplyStylePrompt,
  buildPromptWithSelection,
  normalizeSendOptions,
  resolveConversationRuntimePolicy,
  resolveRuntimeMetadata,
  resolveRuntimePolicy,
  resolveRuntimeTools,
  shouldShowWorkspaceControls
} from './runtime-policy'
import { LOCAL_SUBAGENT_TOOL_NAMES } from './tool-metadata'

describe('AI 运行时策略', () => {
  it('全局对话默认关闭工具，避免普通聊天自动获得 Agent 权限', () => {
    expect(resolveRuntimePolicy('global')).toEqual({
      mode: 'embedded',
      executionMode: 'chat',
      toolPolicy: 'none',
      skillPolicy: 'none',
      skillOnly: false,
      allowedSkills: undefined,
      allowedToolScopes: undefined,
      deniedToolScopes: ['terminal', 'filesystem', 'project', 'task'],
      requireUserConfirm: true
    })

    expect(
      resolveRuntimeTools('global', undefined, {
        toolsEnabled: true,
        allowedTools: ['read_file', 'bash']
      })
    ).toEqual([])
  })

  it('PDF 和 Markdown 面板默认只启用上下文工具', () => {
    expect(resolveRuntimePolicy('pdf')).toMatchObject({
      mode: 'embedded',
      toolPolicy: 'contextual',
      skillPolicy: 'contextual',
      skillOnly: true,
      allowedSkills: ['nuist-pdf-assistant', 'nuist-notebook'],
      allowedToolScopes: ['pdf', 'paper', 'backend', 'agent', 'ask'],
      requireUserConfirm: true
    })
    expect(resolveRuntimePolicy('pdf').deniedToolScopes).toContain('terminal')

    expect(resolveRuntimeTools('pdf', undefined, { toolsEnabled: true })).toEqual([
      'run_skill',
      'app_api_get',
      'app_api_post',
      'ask'
    ])
    expect(resolveRuntimePolicy('markdown').allowedToolScopes).toEqual([
      'markdown',
      'notebook',
      'note',
      'backend',
      'agent',
      'ask'
    ])
  })

  it('嵌入态默认通过 task scope 禁用所有子 Agent 工具', () => {
    for (const contextType of ['pdf', 'markdown', 'latex'] as const) {
      expect(resolveRuntimePolicy(contextType).deniedToolScopes).toContain('task')
    }
    expect(LOCAL_SUBAGENT_TOOL_NAMES).toEqual([
      'task',
      'explore',
      'research',
      'review',
      'security_review'
    ])
  })

  it('聊天执行模式在所有上下文中关闭工具', () => {
    for (const contextType of ['global', 'pdf', 'markdown', 'latex'] as const) {
      expect(resolveRuntimePolicy(contextType, { executionMode: 'chat' })).toMatchObject({
        mode: 'embedded',
        toolPolicy: 'none',
        skillPolicy: 'none',
        skillOnly: false
      })
      expect(
        resolveRuntimeTools(
          contextType,
          {
            executionMode: 'chat',
            toolPolicy: 'full'
          },
          {
            toolsEnabled: true,
            allowedTools: ['read_file', 'bash']
          }
        )
      ).toEqual([])
    }
  })

  it('全局普通对话会话优先于全局 Agent 设置并关闭工具和 Skill', () => {
    const policy = resolveConversationRuntimePolicy({
      contextType: 'global',
      runtimePolicy: {
        assistantMode: 'full',
        toolPolicy: 'full',
        skillPolicy: 'all'
      },
      conversation: {
        mode: 'chat'
      },
      fallbackExecutionMode: 'agent'
    })

    expect(policy).toMatchObject({
      assistantMode: 'embedded',
      executionMode: 'chat',
      toolPolicy: 'none',
      skillPolicy: 'none',
      skillOnly: false
    })
    expect(resolveRuntimeTools('global', policy, { toolsEnabled: true, allowedTools: ['run_skill'] })).toEqual([])
    expect(shouldShowWorkspaceControls('global', policy)).toBe(false)
  })

  it('全局项目会话按项目工作区保持 Agent 能力', () => {
    const policy = resolveConversationRuntimePolicy({
      contextType: 'global',
      runtimePolicy: {
        assistantMode: 'full',
        toolPolicy: 'full',
        skillPolicy: 'all'
      },
      conversation: {
        mode: 'project',
        workspace: 'E:\\project\\nuist-sgacl'
      },
      fallbackExecutionMode: 'chat'
    })

    expect(policy).toMatchObject({
      executionMode: 'agent',
      assistantMode: 'full',
      toolPolicy: 'full',
      skillPolicy: 'all'
    })
    expect(shouldShowWorkspaceControls('global', policy)).toBe(true)
  })

  it('只有聊天执行模式允许自由使用 emoji', () => {
    expect(buildAssistantReplyStylePrompt({ executionMode: 'chat' })).toBe('')
    expect(buildAssistantReplyStylePrompt({ executionMode: 'agent' })).toContain('不要使用 emoji')
    expect(buildAssistantReplyStylePrompt()).toContain('不要使用 emoji')
  })

  it('智能体执行模式按上下文返回不同工具集', () => {
    expect(
      resolveRuntimeTools('global', { executionMode: 'agent' }, {
        toolsEnabled: true,
        allowedTools: ['read_file', 'bash']
      })
    ).toEqual(['read_file', 'bash'])

    expect(resolveRuntimeTools('pdf', { executionMode: 'agent' }, { toolsEnabled: true })).toEqual([
      'run_skill',
      'app_api_get',
      'app_api_post',
      'ask'
    ])
    expect(
      resolveRuntimeTools('markdown', { executionMode: 'agent' }, { toolsEnabled: true })
    ).toEqual(['run_skill', 'app_api_get', 'app_api_post', 'ask'])
    expect(
      resolveRuntimeTools('latex', { executionMode: 'agent' }, { toolsEnabled: true })
    ).toEqual(['run_skill', 'app_api_get', 'app_api_post', 'ask', 'lsp_diagnostics'])
    expect(resolveRuntimePolicy('latex', { executionMode: 'agent' }).allowedToolScopes).toEqual([
      'latex',
      'diagnostics',
      'backend',
      'agent',
      'ask'
    ])
    expect(resolveRuntimePolicy('latex', { executionMode: 'agent' }).deniedToolScopes).not.toContain(
      'diagnostics'
    )
    expect(resolveRuntimePolicy('latex', { executionMode: 'agent' }).deniedToolScopes).toContain(
      'filesystem'
    )
  })

  it('上下文智能体隐藏工作区控制但保留 Skill 工具', () => {
    for (const contextType of ['pdf', 'markdown', 'latex'] as const) {
      expect(shouldShowWorkspaceControls(contextType, { executionMode: 'agent' })).toBe(false)
      expect(resolveRuntimePolicy(contextType, { executionMode: 'agent' })).toMatchObject({
        skillPolicy: 'contextual',
        skillOnly: true
      })
      expect(
        resolveRuntimeTools(contextType, { executionMode: 'agent' }, { toolsEnabled: true })
      ).toContain('run_skill')
    }

    expect(shouldShowWorkspaceControls('global', { executionMode: 'agent' })).toBe(true)
    expect(
      shouldShowWorkspaceControls('global', {
        executionMode: 'agent',
        toolPolicy: 'contextual'
      })
    ).toBe(false)
    expect(shouldShowWorkspaceControls('global', { executionMode: 'chat' })).toBe(false)
  })

  it('入口显式工具策略优先级高于上下文默认策略', () => {
    expect(
      resolveRuntimeTools(
        'pdf',
        {
          toolPolicy: 'none'
        },
        { toolsEnabled: true, allowedTools: ['read_file'] }
      )
    ).toEqual([])

    expect(
      resolveRuntimePolicy('markdown', {
        allowedToolScopes: ['markdown'],
        deniedToolScopes: ['terminal'],
        requireUserConfirm: false
      })
    ).toMatchObject({
      allowedToolScopes: ['markdown', 'notebook', 'note', 'backend', 'agent', 'ask'],
      deniedToolScopes: ['terminal', 'filesystem', 'project', 'task'],
      requireUserConfirm: false
    })
  })

  it('发送选中文本时只追加一次上下文内容', () => {
    expect(buildPromptWithSelection('请总结', '论文片段')).toBe('请总结\n\n选中内容：\n论文片段')
    expect(buildPromptWithSelection('请总结论文片段', '论文片段')).toBe('请总结论文片段')
  })

  it('归一化旧 boolean 参数并合并运行时 metadata', () => {
    expect(normalizeSendOptions(true)).toEqual({ enableThinking: true })
    expect(normalizeSendOptions({ action: 'summarize' })).toEqual({ action: 'summarize' })

    expect(
      resolveRuntimeMetadata({
        contextType: 'pdf',
        contextId: 'paper-1',
        contextTitle: '论文标题',
        selectedText: '选中文本',
        apiBaseUrl: 'http://localhost:8090',
        accessToken: 'token',
        runtimePolicy: {
          metadata: {
            paperId: 'p1',
            source: 'policy'
          }
        },
        metadata: {
          source: 'caller'
        }
      })
    ).toEqual({
      contextType: 'pdf',
      contextId: 'paper-1',
      contextTitle: '论文标题',
      selectedText: '选中文本',
      apiBaseUrl: 'http://localhost:8090',
      accessToken: 'token',
      paperId: 'p1',
      source: 'caller'
    })
  })
})
