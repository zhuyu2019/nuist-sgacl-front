import { describe, expect, it } from 'vitest'
import { resolveAiRuntimePolicy } from '../src/components/core/ai/nuist-ai-workspace/composables/core/useAiWorkspaceConfig'

describe('AI 工作区上下文策略', () => {
  it('全局 AI 对话窗口默认拥有全量工具权限', () => {
    const policy = resolveAiRuntimePolicy('global')

    expect(policy.assistantMode).toBe('full')
    expect(policy.toolPolicy).toBe('full')
    expect(policy.requireUserConfirm).toBe(false)
    expect(policy.allowedToolScopes).toBeUndefined()
    expect(policy.deniedToolScopes).toBeUndefined()
  })

  it('PDF AI 助手默认隔离为 PDF 上下文工具', () => {
    const policy = resolveAiRuntimePolicy('pdf')

    expect(policy.assistantMode).toBe('embedded')
    expect(policy.toolPolicy).toBe('contextual')
    expect(policy.requireUserConfirm).toBe(true)
    expect(policy.allowedToolScopes).toEqual(['pdf', 'paper', 'backend', 'agent'])
    expect(policy.deniedToolScopes).toContain('terminal')
    expect(policy.deniedToolScopes).toContain('filesystem')
    expect(policy.deniedToolScopes).toContain('project')
  })

  it('Markdown AI 助手默认隔离为笔记上下文工具', () => {
    const policy = resolveAiRuntimePolicy('markdown')

    expect(policy.assistantMode).toBe('embedded')
    expect(policy.toolPolicy).toBe('contextual')
    expect(policy.allowedToolScopes).toEqual(['markdown', 'notebook', 'note', 'backend', 'agent'])
    expect(policy.deniedToolScopes).toContain('terminal')
    expect(policy.deniedToolScopes).toContain('filesystem')
  })

  it('入口显式策略会补充当前上下文默认 scope，不会误关 skill', () => {
    const policy = resolveAiRuntimePolicy('pdf', {
      allowedToolScopes: ['pdf', 'custom-scope'],
      metadata: {
        paperId: 'paper-1'
      }
    })
    const defaultPolicy = resolveAiRuntimePolicy('pdf')

    expect(policy.allowedToolScopes).toEqual(['pdf', 'paper', 'backend', 'agent', 'custom-scope'])
    expect(policy.metadata).toEqual({ paperId: 'paper-1' })
    expect(defaultPolicy.allowedToolScopes).toEqual(['pdf', 'paper', 'backend', 'agent'])
  })

  it('LaTeX 智能体保留诊断能力但禁用终端和任务', () => {
    const policy = resolveAiRuntimePolicy('latex')

    expect(policy.allowedToolScopes).toEqual(['latex', 'diagnostics', 'backend', 'agent'])
    expect(policy.deniedToolScopes).toContain('terminal')
    expect(policy.deniedToolScopes).toContain('task')
    expect(policy.deniedToolScopes).not.toContain('filesystem')
  })
})
