import { defineStore } from 'pinia'
import { ref } from 'vue'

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

export type SortOrder = 'time-desc' | 'time-asc' | 'title'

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
      if (settings.ragKnowledgeMode !== undefined) current.ragKnowledgeMode = settings.ragKnowledgeMode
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

    return {
      contexts,
      sortOrder,
      proxyEnabled,
      proxyUrl,
      proxyTools,
      agentKeys,
      getContextSettings,
      updateContextSettings,
      setSortOrder,
      setProxy,
      setAgentKey,
      setAgentKeys
    }
  },
  {
    persist: {
      key: 'aiSettings',
      storage: localStorage
    }
  }
)
