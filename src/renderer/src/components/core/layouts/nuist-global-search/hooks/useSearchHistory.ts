import { useUserStore } from '@/store/modules/user'

const HISTORY_MAX_LENGTH = 10

export function useSearchHistory() {
  const userStore = useUserStore()
  const { searchHistory: historyResult } = storeToRefs(userStore)
  const historyHIndex = ref(0)

  const addHistory = (item: any) => {
    const itemKey = item._type + ':' + (item.id || item.path || '')
    const idx = historyResult.value.findIndex((h: any) => {
      const hKey = h._type + ':' + (h.id || h.path || '')
      return hKey === itemKey
    })
    if (idx !== -1) historyResult.value.splice(idx, 1)
    else if (historyResult.value.length >= HISTORY_MAX_LENGTH) historyResult.value.pop()
    historyResult.value.unshift(item)
    userStore.setSearchHistory(historyResult.value)
  }

  const deleteHistory = (index: number) => {
    historyResult.value.splice(index, 1)
    userStore.setSearchHistory(historyResult.value)
  }

  const clearHistory = () => {
    historyResult.value = []
    userStore.setSearchHistory([])
  }

  return {
    historyResult,
    historyHIndex,
    addHistory,
    deleteHistory,
    clearHistory
  }
}
