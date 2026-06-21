export type AgentProviderProfileId = 'generic-openai-compatible' | 'deepseek' | 'mimo' | 'opencode-go'
export type AgentReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'
export type AgentReasoningContentMode = 'auto' | 'include' | 'omit'

export interface AgentProviderProfile {
  id: AgentProviderProfileId
  displayName: string
  defaultBaseUrl: string
  defaultModel: string
  defaultContextLength: number
  defaultReasoningContentMode: AgentReasoningContentMode
  supportedReasoningEfforts: AgentReasoningEffort[]
  match: {
    names: string[]
    baseUrlIncludes: string[]
    modelPrefixes: string[]
  }
  contextLengthByModel: Array<{ pattern: RegExp; tokens: number }>
}

const DEEPSEEK_CONTEXT_LENGTH = 1_000_000
const MIMO_LONG_CONTEXT_LENGTH = 1_048_576
const OPENCODE_GO_LONG_CONTEXT_LENGTH = 1_048_576
const OPENCODE_GO_DEEPSEEK_CONTEXT_LENGTH = 1_000_000
const DEFAULT_CONTEXT_LENGTH = 4096

export const AGENT_PROVIDER_PROFILES: Record<AgentProviderProfileId, AgentProviderProfile> = {
  'generic-openai-compatible': {
    id: 'generic-openai-compatible',
    displayName: 'OpenAI Compatible',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    defaultContextLength: DEFAULT_CONTEXT_LENGTH,
    defaultReasoningContentMode: 'auto',
    supportedReasoningEfforts: ['low', 'medium', 'high', 'xhigh', 'max'],
    match: {
      names: [],
      baseUrlIncludes: [],
      modelPrefixes: []
    },
    contextLengthByModel: []
  },
  deepseek: {
    id: 'deepseek',
    displayName: 'DeepSeek',
    defaultBaseUrl: 'https://api.deepseek.com',
    defaultModel: 'deepseek-v4-pro',
    defaultContextLength: DEEPSEEK_CONTEXT_LENGTH,
    defaultReasoningContentMode: 'include',
    supportedReasoningEfforts: ['low', 'medium', 'high', 'max'],
    match: {
      names: ['deepseek'],
      baseUrlIncludes: ['deepseek.com'],
      modelPrefixes: ['deepseek-']
    },
    contextLengthByModel: [{ pattern: /^deepseek-v4(?:-|$)/i, tokens: DEEPSEEK_CONTEXT_LENGTH }]
  },
  mimo: {
    id: 'mimo',
    displayName: 'Xiaomi MiMo',
    defaultBaseUrl: 'https://api.xiaomimimo.com/v1',
    defaultModel: 'mimo-v2.5-pro',
    defaultContextLength: MIMO_LONG_CONTEXT_LENGTH,
    defaultReasoningContentMode: 'include',
    supportedReasoningEfforts: ['low', 'medium', 'high'],
    match: {
      names: ['mimo', 'xiaomi', 'xiaomimimo'],
      baseUrlIncludes: ['xiaomimimo.com'],
      modelPrefixes: ['mimo-']
    },
    contextLengthByModel: [
      { pattern: /^mimo-v2\.5-pro$/i, tokens: MIMO_LONG_CONTEXT_LENGTH },
      { pattern: /^mimo-v2\.5$/i, tokens: MIMO_LONG_CONTEXT_LENGTH }
    ]
  },
  'opencode-go': {
    id: 'opencode-go',
    displayName: 'OpenCode Go',
    defaultBaseUrl: 'https://opencode.ai/zen/go/v1',
    defaultModel: 'deepseek-v4-pro',
    defaultContextLength: OPENCODE_GO_DEEPSEEK_CONTEXT_LENGTH,
    defaultReasoningContentMode: 'include',
    supportedReasoningEfforts: ['low', 'medium', 'high'],
    match: {
      names: ['opencode-go', 'opencode go'],
      baseUrlIncludes: ['opencode.ai/zen/go'],
      modelPrefixes: ['opencode-go/']
    },
    contextLengthByModel: [
      { pattern: /^deepseek-v4-(?:pro|flash)$/i, tokens: OPENCODE_GO_DEEPSEEK_CONTEXT_LENGTH },
      { pattern: /^mimo-v2\.5(?:-pro)?$/i, tokens: OPENCODE_GO_LONG_CONTEXT_LENGTH }
    ]
  }
}

export function resolveAgentProviderProfile(input: {
  profileId?: string
  name?: string
  baseUrl?: string
  model?: string
}): AgentProviderProfile {
  const explicit = normalizeProfileId(input.profileId)
  if (explicit) return AGENT_PROVIDER_PROFILES[explicit]

  const normalizedName = normalize(input.name)
  const normalizedBaseUrl = normalize(input.baseUrl)
  const normalizedModel = normalize(input.model)
  for (const profile of [
    AGENT_PROVIDER_PROFILES['opencode-go'],
    AGENT_PROVIDER_PROFILES.deepseek,
    AGENT_PROVIDER_PROFILES.mimo
  ]) {
    if (profile.match.names.some((item) => normalizedName.includes(item))) return profile
    if (profile.match.baseUrlIncludes.some((item) => normalizedBaseUrl.includes(item))) return profile
    if (profile.match.modelPrefixes.some((item) => normalizedModel.startsWith(item))) return profile
  }
  return AGENT_PROVIDER_PROFILES['generic-openai-compatible']
}

export function inferAgentContextLength(input: {
  contextLength?: number
  profileId?: string
  providerName?: string
  baseUrl?: string
  model?: string
}): number {
  const saved = Number(input.contextLength) || 0
  const profile = resolveAgentProviderProfile({
    profileId: input.profileId,
    name: input.providerName,
    baseUrl: input.baseUrl,
    model: input.model
  })
  const model = String(input.model || profile.defaultModel).trim()
  const matched = profile.contextLengthByModel.find((item) => item.pattern.test(model))?.tokens
  return Math.max(saved, matched || profile.defaultContextLength || DEFAULT_CONTEXT_LENGTH)
}

export function normalizeAgentBaseUrl(input: {
  profileId?: string
  name?: string
  baseUrl?: string
  model?: string
}): string {
  const profile = resolveAgentProviderProfile(input)
  const value = String(input.baseUrl || profile.defaultBaseUrl).trim().replace(/\/+$/, '')
  if (profile.id === 'deepseek') return value.replace(/\/v1$/i, '') || profile.defaultBaseUrl
  if (profile.id === 'opencode-go') {
    return value.replace(/\/chat\/completions$/i, '') || profile.defaultBaseUrl
  }
  return value || profile.defaultBaseUrl
}

export function normalizeAgentReasoningContentMode(
  value: string | undefined,
  profile: AgentProviderProfile
): AgentReasoningContentMode {
  const normalized = String(value || '').trim().toLowerCase()
  if (normalized === 'auto' || normalized === 'include' || normalized === 'omit') return normalized
  return profile.defaultReasoningContentMode
}

export function normalizeProfileId(value?: string): AgentProviderProfileId | undefined {
  const normalized = String(value || '').trim().toLowerCase()
  if (
    normalized === 'generic-openai-compatible' ||
    normalized === 'deepseek' ||
    normalized === 'mimo' ||
    normalized === 'opencode-go'
  ) {
    return normalized
  }
  return undefined
}

function normalize(value?: string): string {
  return String(value || '').trim().toLowerCase()
}
