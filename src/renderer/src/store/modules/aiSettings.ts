import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

export interface AiContextSettings {
  avatar: string
  name: string
  toolsEnabled: boolean
  allowedTools: string[]
  enabledAgents: string[]
  agentTools: Record<string, string[]>
  defaultThinking: boolean
  temperature: number | null
  maxHistoryRounds: number
  customPrompt: string
  ragEnabled: boolean
  ragKnowledgeId: string | number | undefined
  ragKnowledgeMode: 'auto' | 'manual'
  ragTopK: number
  ragMinScore: number
  terminalPermission: 'ask' | 'trust' | 'disabled'
}

export interface TerminalPermissionRules {
  mode: 'allow' | 'ask' | 'deny'
  allow: string[]
  ask: string[]
  deny: string[]
}

export type PermissionDecision = 'allow' | 'ask' | 'deny'

export interface ToolPermissionRules {
  mode?: PermissionDecision
  allow: string[]
  ask: string[]
  deny: string[]
}

export type SortOrder = 'time-desc' | 'time-asc' | 'title'
export type ToolPermissionMode = 'off' | 'plan' | 'ask' | 'autonomous'
export type ToolPermissionSelection = 'plan' | ToolPermissionMode
export type LegacyToolPermissionMode =
  | ToolPermissionSelection
  | 'readonly'
  | 'workspace'
  | 'allow'
  | 'deny'
export type AiExecutionMode = 'chat' | 'agent'
export type ReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'
export type ActiveReasoningEffort = 'low' | 'medium' | 'high' | 'max'

export function normalizeToolPermissionMode(mode: LegacyToolPermissionMode): ToolPermissionMode {
  if (mode === 'readonly' || mode === 'workspace' || mode === 'plan') return 'ask'
  if (mode === 'allow') return 'autonomous'
  if (mode === 'deny') return 'off'
  if (mode === 'off' || mode === 'ask' || mode === 'autonomous') return mode
  return 'ask'
}

export function isPlanModeSelection(mode: LegacyToolPermissionMode | undefined): boolean {
  return mode === 'readonly' || mode === 'plan'
}

export function resolveToolPermissionSelection(
  planMode: boolean,
  mode: ToolPermissionMode
): ToolPermissionSelection {
  return planMode ? 'plan' : mode
}

const defaultSettings = (): AiContextSettings => ({
  avatar: '',
  name: 'AI 助手',
  toolsEnabled: false,
  allowedTools: [],
  enabledAgents: [],
  agentTools: {},
  defaultThinking: false,
  temperature: null,
  maxHistoryRounds: 0,
  customPrompt: '',
  ragEnabled: false,
  ragKnowledgeId: undefined,
  ragKnowledgeMode: 'manual',
  ragTopK: 5,
  ragMinScore: 0.65,
  terminalPermission: 'ask'
})

export const useAiSettingsStore = defineStore(
  'aiSettings',
  () => {
    const contexts = ref<Record<string, AiContextSettings>>({})

    const sortOrder = ref<SortOrder>('time-desc')
    const proxyEnabled = ref(false)
    const proxyUrl = ref('http://127.0.0.1:7890')
    const proxyTools = ref<string[]>([])
    const agentKeys = ref<Record<string, string>>({})
    const activeApiKeyId = ref('')
    const activeModelByKey = ref<Record<string, string>>({})
    const showLocalDebugPanel = ref(false)
    const executionMode = ref<AiExecutionMode>('agent')
    const toolPermissionMode = ref<ToolPermissionMode>('ask')
    const planMode = ref(false)
    const terminalPermissionRules = ref<TerminalPermissionRules>({
      mode: 'ask',
      allow: ['bash(git status*)', 'bash(git diff*)', 'bash(rg *)', 'bash(ls *)'],
      ask: [],
      deny: ['bash(rm -rf*)', 'bash(git push*)', 'bash(git reset --hard*)', 'bash(git clean -f*)']
    })
    const toolPermissionRules = ref<ToolPermissionRules>({
      allow: [],
      ask: [],
      deny: []
    })
    const reasoningEffort = ref<ActiveReasoningEffort>('high')
    const agentWorkspace = ref('')
    const agentWorkspaceHistory = ref<string[]>([])

    function getContextSettings(contextType: string): AiContextSettings {
      if (!contexts.value[contextType]) {
        contexts.value[contextType] = defaultSettings()
      }
      return contexts.value[contextType]
    }

    function updateContextSettings(contextType: string, settings: Partial<AiContextSettings>) {
      const current = getContextSettings(contextType)
      if (settings.avatar !== undefined) current.avatar = settings.avatar
      if (settings.name !== undefined) current.name = settings.name
      if (settings.toolsEnabled !== undefined) current.toolsEnabled = settings.toolsEnabled
      if (settings.allowedTools !== undefined) current.allowedTools = settings.allowedTools
      if (settings.enabledAgents !== undefined) current.enabledAgents = settings.enabledAgents
      if (settings.agentTools !== undefined) current.agentTools = settings.agentTools
      if (settings.defaultThinking !== undefined) current.defaultThinking = settings.defaultThinking
      if (settings.temperature !== undefined) current.temperature = settings.temperature
      if (settings.maxHistoryRounds !== undefined)
        current.maxHistoryRounds = settings.maxHistoryRounds
      if (settings.customPrompt !== undefined) current.customPrompt = settings.customPrompt
      if (settings.ragEnabled !== undefined) current.ragEnabled = settings.ragEnabled
      if (settings.ragKnowledgeId !== undefined) current.ragKnowledgeId = settings.ragKnowledgeId
      if (settings.ragKnowledgeMode !== undefined)
        current.ragKnowledgeMode = settings.ragKnowledgeMode
      if (settings.ragTopK !== undefined) current.ragTopK = settings.ragTopK
      if (settings.ragMinScore !== undefined) current.ragMinScore = settings.ragMinScore
      if (settings.terminalPermission !== undefined)
        current.terminalPermission = settings.terminalPermission
    }

    function setSortOrder(order: SortOrder) {
      sortOrder.value = order
    }

    function setProxy(enabled: boolean, url: string, tools: string[] = []) {
      proxyEnabled.value = enabled
      proxyUrl.value = url
      proxyTools.value = tools
    }

    function setAgentKey(agentName: string, keyId: string) {
      agentKeys.value[agentName] = keyId
    }

    function setAgentKeys(keys: Record<string, string>) {
      agentKeys.value = { ...keys }
    }

    function setActiveApiKeyId(keyId: string) {
      activeApiKeyId.value = String(keyId || '').trim()
    }

    function setActiveModelForKey(keyId: string, model: string) {
      const normalizedKeyId = String(keyId || '').trim()
      const normalizedModel = String(model || '').trim()
      if (!normalizedKeyId) return
      if (!normalizedModel) {
        const next = { ...activeModelByKey.value }
        delete next[normalizedKeyId]
        activeModelByKey.value = next
        return
      }
      activeModelByKey.value = {
        ...activeModelByKey.value,
        [normalizedKeyId]: normalizedModel
      }
    }

    function pruneActiveModels(validKeyIds: string[]) {
      const valid = new Set(validKeyIds.map((item) => String(item || '').trim()).filter(Boolean))
      const next: Record<string, string> = {}
      for (const [keyId, model] of Object.entries(activeModelByKey.value)) {
        if (valid.has(keyId) && String(model || '').trim()) {
          next[keyId] = String(model).trim()
        }
      }
      activeModelByKey.value = next
    }

    function setShowLocalDebugPanel(visible: boolean) {
      showLocalDebugPanel.value = visible
    }

    function setExecutionMode(mode: AiExecutionMode) {
      executionMode.value = mode === 'chat' ? 'chat' : 'agent'
    }

    function setToolPermissionMode(mode: LegacyToolPermissionMode) {
      planMode.value = isPlanModeSelection(mode)
      toolPermissionMode.value = normalizeToolPermissionMode(mode)
    }

    function setTerminalPermissionRules(rules: Partial<TerminalPermissionRules>) {
      terminalPermissionRules.value = {
        mode: rules.mode || terminalPermissionRules.value.mode,
        allow: Array.isArray(rules.allow) ? rules.allow : terminalPermissionRules.value.allow,
        ask: Array.isArray(rules.ask) ? rules.ask : terminalPermissionRules.value.ask,
        deny: Array.isArray(rules.deny) ? rules.deny : terminalPermissionRules.value.deny
      }
    }

    function normalizeToolPermissionRules(rules: Partial<ToolPermissionRules>): ToolPermissionRules {
      const current = toolPermissionRules.value
      const mode = rules.mode === 'allow' || rules.mode === 'ask' || rules.mode === 'deny'
        ? rules.mode
        : current.mode
      return {
        ...(mode ? { mode } : {}),
        allow: Array.isArray(rules.allow) ? uniqueRules(rules.allow) : current.allow,
        ask: Array.isArray(rules.ask) ? uniqueRules(rules.ask) : current.ask,
        deny: Array.isArray(rules.deny) ? uniqueRules(rules.deny) : current.deny
      }
    }

    function setToolPermissionRules(rules: Partial<ToolPermissionRules>) {
      toolPermissionRules.value = normalizeToolPermissionRules(rules)
    }

    function addToolPermissionRule(decision: PermissionDecision, rule: string) {
      const value = normalizeRule(rule)
      if (!value) return
      const next = normalizeToolPermissionRules(toolPermissionRules.value)
      next[decision] = uniqueRules([...next[decision], value])
      toolPermissionRules.value = next
    }

    function removeToolPermissionRule(decision: PermissionDecision, rule: string) {
      const value = normalizeRule(rule)
      if (!value) return
      const next = normalizeToolPermissionRules(toolPermissionRules.value)
      next[decision] = next[decision].filter((item) => item !== value)
      toolPermissionRules.value = next
    }

    function normalizeReasoningEffort(level: ReasoningEffort): ActiveReasoningEffort {
      if (level === 'max' || level === 'xhigh') return 'max'
      if (level === 'low' || level === 'medium' || level === 'high') return level
      return 'high'
    }

    function setReasoningEffort(level: ReasoningEffort) {
      reasoningEffort.value = normalizeReasoningEffort(level)
    }

    function upsertAgentWorkspaceHistory(workspace: string) {
      const value = workspace.trim()
      if (!value) return
      const key = normalizeWorkspaceKey(value)
      const next = [
        value,
        ...agentWorkspaceHistory.value.filter((item) => normalizeWorkspaceKey(item) !== key)
      ]
      agentWorkspaceHistory.value = next.slice(0, 8)
    }

    function setAgentWorkspace(workspace: string) {
      const value = workspace.trim()
      agentWorkspace.value = value
    }

    function addAgentWorkspaceHistory(workspace: string) {
      const value = workspace.trim()
      if (!value) return
      const key = normalizeWorkspaceKey(value)
      const exists = agentWorkspaceHistory.value.some((item) => normalizeWorkspaceKey(item) === key)
      if (exists) return
      agentWorkspaceHistory.value = [value, ...agentWorkspaceHistory.value].slice(0, 8)
    }

    function pinAgentWorkspaceHistory(workspace: string) {
      upsertAgentWorkspaceHistory(workspace)
    }

    function removeAgentWorkspaceHistory(workspace: string) {
      const key = normalizeWorkspaceKey(workspace)
      if (!key) return
      agentWorkspaceHistory.value = agentWorkspaceHistory.value.filter(
        (item) => normalizeWorkspaceKey(item) !== key
      )
      if (normalizeWorkspaceKey(agentWorkspace.value) === key) {
        agentWorkspace.value = ''
      }
    }

    watch(
      toolPermissionMode,
      (mode) => {
        const normalized = normalizeToolPermissionMode(mode as LegacyToolPermissionMode)
        if (normalized !== mode) toolPermissionMode.value = normalized
        if (isPlanModeSelection(mode as LegacyToolPermissionMode)) planMode.value = true
      },
      { immediate: true }
    )

    watch(
      planMode,
      (enabled) => {
        if (!enabled && toolPermissionMode.value === 'off') return
        if (enabled && toolPermissionMode.value === 'off') {
          toolPermissionMode.value = 'ask'
        }
      },
      { immediate: true }
    )

    return {
      contexts,
      sortOrder,
      proxyEnabled,
      proxyUrl,
      proxyTools,
      agentKeys,
      activeApiKeyId,
      activeModelByKey,
      showLocalDebugPanel,
      executionMode,
      planMode,
      toolPermissionMode,
      terminalPermissionRules,
      toolPermissionRules,
      reasoningEffort,
      agentWorkspace,
      agentWorkspaceHistory,
      getContextSettings,
      updateContextSettings,
      setSortOrder,
      setProxy,
      setAgentKey,
      setAgentKeys,
      setActiveApiKeyId,
      setActiveModelForKey,
      pruneActiveModels,
      setShowLocalDebugPanel,
      setExecutionMode,
      setToolPermissionMode,
      setTerminalPermissionRules,
      setToolPermissionRules,
      addToolPermissionRule,
      removeToolPermissionRule,
      setReasoningEffort,
      setAgentWorkspace,
      addAgentWorkspaceHistory,
      pinAgentWorkspaceHistory,
      removeAgentWorkspaceHistory
    }
  },
  {
    persist: {
      key: 'aiSettings',
      storage: localStorage
    }
  }
)

function normalizeRule(rule: string): string {
  return String(rule || '').trim()
}

function uniqueRules(rules: string[]): string[] {
  return Array.from(new Set(rules.map(normalizeRule).filter(Boolean)))
}

function normalizeWorkspaceKey(workspace: string): string {
  return String(workspace || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/\/+$/, '')
    .toLowerCase()
}
