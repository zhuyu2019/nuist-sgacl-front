export type AgentDefinitionMutationAction = 'save' | 'import' | 'delete' | 'refresh' | 'export' | 'copy-template'

export interface AgentCompletionRefreshCandidate {
  name?: string
  title?: string
  description?: string
  mode?: 'primary' | 'subagent'
  enabled?: boolean
  hidden?: boolean
  scope?: string
  tags?: string[]
}

const AGENT_COMPLETION_CACHE_INVALIDATING_ACTIONS = new Set<AgentDefinitionMutationAction>([
  'save',
  'import',
  'delete'
])

export function shouldInvalidateAgentCompletionCache(action: AgentDefinitionMutationAction): boolean {
  return AGENT_COMPLETION_CACHE_INVALIDATING_ACTIONS.has(action)
}

export function buildAgentCompletionRefreshFingerprint(
  agents: AgentCompletionRefreshCandidate[]
): string {
  const visibleAgents = (agents || [])
    .filter((agent) => String(agent?.name || '').trim())
    .filter((agent) => (agent.mode || 'subagent') === 'subagent')
    .filter((agent) => agent.enabled !== false && agent.hidden !== true)
    .map((agent) => ({
      name: String(agent.name || '').trim(),
      title: String(agent.title || '').trim(),
      description: String(agent.description || '').trim(),
      scope: String(agent.scope || '').trim(),
      tags: normalizeTags(agent.tags)
    }))
    .sort((left, right) => left.name.localeCompare(right.name))

  return JSON.stringify(visibleAgents)
}

export function shouldInvalidateAgentCompletionCacheAfterRefresh(
  previousFingerprint: string | null | undefined,
  nextFingerprint: string
): boolean {
  return Boolean(previousFingerprint) && previousFingerprint !== nextFingerprint
}

function normalizeTags(tags?: string[]): string[] {
  return Array.from(
    new Set((tags || []).map((tag) => String(tag || '').trim()).filter(Boolean))
  ).sort((left, right) => left.localeCompare(right))
}
