import { defineStore } from 'pinia'
import { ref } from 'vue'

const MAX_HISTORY = 10

export interface NotebookHistoryItem {
  notebookId: string
  name: string
  timestamp: number
}

export const useNotebookHistoryStore = defineStore(
  'notebookHistory',
  () => {
    const records = ref<NotebookHistoryItem[]>([])

    function addRecord(notebookId: string, name: string) {
      records.value = records.value.filter((r) => r.notebookId !== notebookId)
      records.value.unshift({ notebookId, name, timestamp: Date.now() })
      if (records.value.length > MAX_HISTORY) {
        records.value = records.value.slice(0, MAX_HISTORY)
      }
    }

    function removeRecord(notebookId: string) {
      records.value = records.value.filter((r) => r.notebookId !== notebookId)
    }

    function clearRecords() {
      records.value = []
    }

    return { records, addRecord, removeRecord, clearRecords }
  },
  {
    persist: {
      key: 'notebookHistory',
      storage: localStorage
    }
  }
)
