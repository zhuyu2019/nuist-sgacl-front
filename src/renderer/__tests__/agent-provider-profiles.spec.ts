import { describe, expect, it } from 'vitest'
import {
  inferAgentContextLength,
  normalizeAgentBaseUrl,
  normalizeAgentReasoningContentMode,
  resolveAgentProviderProfile
} from '@shared/agent-provider-profiles'

describe('agent provider profiles', () => {
  it('按显式 profile、名称、baseUrl 和模型推断供应商', () => {
    expect(resolveAgentProviderProfile({ profileId: 'mimo' }).id).toBe('mimo')
    expect(resolveAgentProviderProfile({ name: 'deepseek' }).id).toBe('deepseek')
    expect(resolveAgentProviderProfile({ baseUrl: 'https://api.xiaomimimo.com/v1' }).id).toBe(
      'mimo'
    )
    expect(resolveAgentProviderProfile({ name: 'opencode-go' }).id).toBe('opencode-go')
    expect(
      resolveAgentProviderProfile({
        baseUrl: 'https://opencode.ai/zen/go/v1/chat/completions',
        model: 'deepseek-v4-pro'
      }).id
    ).toBe('opencode-go')
    expect(resolveAgentProviderProfile({ model: 'custom-model' }).id).toBe(
      'generic-openai-compatible'
    )
  })

  it('按 profile 提供默认上下文和 baseUrl 规范化', () => {
    expect(
      inferAgentContextLength({
        profileId: 'deepseek',
        model: 'deepseek-v4-pro',
        contextLength: 4096
      })
    ).toBe(1_000_000)
    expect(inferAgentContextLength({ profileId: 'mimo', model: 'mimo-v2.5-pro' })).toBe(
      1_048_576
    )
    expect(inferAgentContextLength({ profileId: 'mimo', model: 'mimo-v2-flash' })).toBe(262_144)
    expect(inferAgentContextLength({ profileId: 'opencode-go', model: 'deepseek-v4-pro' })).toBe(
      1_000_000
    )
    expect(inferAgentContextLength({ profileId: 'opencode-go', model: 'glm-5.1' })).toBe(202_752)
    expect(normalizeAgentBaseUrl({ profileId: 'deepseek', baseUrl: 'https://api.deepseek.com/v1' }))
      .toBe('https://api.deepseek.com')
    expect(
      normalizeAgentBaseUrl({
        profileId: 'opencode-go',
        baseUrl: 'https://opencode.ai/zen/go/v1/chat/completions'
      })
    ).toBe('https://opencode.ai/zen/go/v1')
  })

  it('按 profile 规范 reasoning_content 默认策略', () => {
    const deepseek = resolveAgentProviderProfile({ profileId: 'deepseek' })
    const generic = resolveAgentProviderProfile({ profileId: 'generic-openai-compatible' })
    const opencodeGo = resolveAgentProviderProfile({ profileId: 'opencode-go' })

    expect(normalizeAgentReasoningContentMode(undefined, deepseek)).toBe('include')
    expect(normalizeAgentReasoningContentMode(undefined, generic)).toBe('auto')
    expect(normalizeAgentReasoningContentMode(undefined, opencodeGo)).toBe('include')
    expect(normalizeAgentReasoningContentMode('omit', deepseek)).toBe('omit')
  })
})
