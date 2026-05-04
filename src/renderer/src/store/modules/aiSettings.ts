import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface AiContextSettings {
  avatar: string
  name: string
}

export type SortOrder = 'time-desc' | 'time-asc' | 'title'

export const useAiSettingsStore = defineStore(
  'aiSettings',
  () => {
    const contexts = ref<Record<string, AiContextSettings>>({
      'ai-chat': { avatar: '', name: 'AI 助手' },
      'pdf-assistant': { avatar: '', name: 'AI 助手' },
      'note-assistant': { avatar: '', name: 'AI 助手' }
    })

    const sortOrder = ref<SortOrder>('time-desc')

    function getContextSettings(contextType: string): AiContextSettings {
      if (!contexts.value[contextType]) {
        contexts.value[contextType] = { avatar: '', name: 'AI 助手' }
      }
      return contexts.value[contextType]
    }

    function updateContextSettings(contextType: string, settings: Partial<AiContextSettings>) {
      const current = getContextSettings(contextType)
      if (settings.avatar !== undefined) current.avatar = settings.avatar
      if (settings.name !== undefined) current.name = settings.name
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
