import { defineStore } from 'pinia'
import { ref } from 'vue'

const MAX_HISTORY = 10

export interface PdfHistoryItem {
  url: string
  title: string
  timestamp: number
}

export const usePdfHistoryStore = defineStore(
  'pdfHistory',
  () => {
    const records = ref<PdfHistoryItem[]>([])

    function addRecord(url: string, title: string) {
      records.value = records.value.filter((r) => r.url !== url)
      records.value.unshift({ url, title, timestamp: Date.now() })
      if (records.value.length > MAX_HISTORY) {
        records.value = records.value.slice(0, MAX_HISTORY)
      }
    }

    function removeRecord(url: string) {
      records.value = records.value.filter((r) => r.url !== url)
    }

    function clearRecords() {
      records.value = []
    }

    return { records, addRecord, removeRecord, clearRecords }
  },
  {
    persist: {
      key: 'pdfHistory',
      storage: localStorage
    }
  }
)
