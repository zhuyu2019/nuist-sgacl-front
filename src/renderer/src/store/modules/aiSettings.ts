import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface AiContextSettings {
  avatar: string
  name: string
  toolsEnabled: boolean
  allowedTools: string[]
}

export type SortOrder = 'time-desc' | 'time-asc' | 'title'

const defaultSettings = (): AiContextSettings => ({
  avatar: '',
  name: 'AI 助手',
  toolsEnabled: false,
  allowedTools: []
})

export const useAiSettingsStore = defineStore(
  'aiSettings',
  () => {
    const contexts = ref<Record<string, AiContextSettings>>({
      'ai-chat': defaultSettings(),
      'pdf-assistant': defaultSettings(),
      'note-assistant': defaultSettings()
    })

    const sortOrder = ref<SortOrder>('time-desc')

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
    }

    function setSortOrder(order: SortOrder) {
      sortOrder.value = order
    }

    return { contexts, sortOrder, getContextSettings, updateContextSettings, setSortOrder }
  },
  {
    persist: {
      key: 'aiSettings',
      storage: localStorage
    }
  }
)
