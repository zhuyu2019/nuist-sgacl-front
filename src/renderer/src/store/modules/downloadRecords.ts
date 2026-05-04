import { defineStore } from 'pinia'
import { ref } from 'vue'

const MAX_RECORDS = 50

export interface DownloadRecord {
  id: string
  url: string
  name: string
  ext?: string
  timestamp: number
  status: 'downloading' | 'completed' | 'failed'
  progress: number
  filePath: string
  totalBytes?: number
  receivedBytes?: number
}

export const useDownloadRecordsStore = defineStore(
  'downloadRecords',
  () => {
    const records = ref<DownloadRecord[]>([])

    function addRecord(record: Omit<DownloadRecord, 'id' | 'timestamp' | 'ext'> & { id?: string }) {
      const ext = record.name.split('.').pop()?.toLowerCase() || ''
      records.value.unshift({
        ...record,
        id: record.id || `dl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        ext,
        timestamp: Date.now()
      })
      if (records.value.length > MAX_RECORDS) {
        records.value = records.value.slice(0, MAX_RECORDS)
      }
    }

    function updateProgress(
      id: string,
      progress: number,
      receivedBytes?: number,
      totalBytes?: number
    ) {
      const record = records.value.find((r) => r.id === id)
      if (record) {
        record.progress = progress
        if (receivedBytes !== undefined) record.receivedBytes = receivedBytes
        if (totalBytes !== undefined) record.totalBytes = totalBytes
      }
    }

    function updateStatus(id: string, status: DownloadRecord['status'], filePath?: string) {
      const record = records.value.find((r) => r.id === id)
      if (record) {
        record.status = status
        if (filePath !== undefined) record.filePath = filePath
        if (status === 'completed' || status === 'failed') {
          record.progress = status === 'completed' ? 100 : record.progress
        }
      }
    }

    function removeRecord(id: string) {
      records.value = records.value.filter((r) => r.id !== id)
    }

    function clearRecords() {
      records.value = []
    }

    return { records, addRecord, updateProgress, updateStatus, removeRecord, clearRecords }
  },
  {
    persist: {
      key: 'downloadRecords',
      storage: localStorage
    }
  }
)
