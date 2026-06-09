<template>
  <div class="download-page">
    <div class="download-header">
      <div class="header-left">
        <NuistLogo :size="28" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <span class="title">下载管理</span>
      <div class="header-right">
        <NuistIconButton
          icon="ri:settings-3-line"
          class="window-control-btn"
          @click="showSettings = true"
        />
        <NuistIconButton
          :icon="isPinned ? 'ri:pushpin-2-fill' : 'ri:pushpin-2-line'"
          class="window-control-btn"
          :class="{ 'is-pinned': isPinned }"
          @click="togglePin"
        />
        <NuistIconButton
          icon="ri-subtract-line"
          class="window-control-btn"
          @click="handleMinimize"
        />
        <NuistIconButton
          icon="ri-close-line"
          class="window-control-btn close-btn"
          @click="handleClose"
        />
      </div>
    </div>
    <div class="download-body">
      <div class="toolbar">
        <span class="text-sm text-g-600">{{ records.length }} 个下载记录</span>
        <ElButton v-if="records.length > 0" size="small" text @click="clearAll">清空记录</ElButton>
      </div>
      <ElScrollbar class="download-scroll">
        <div class="download-scroll-inner">
          <div v-if="records.length === 0" class="empty">
            <ElEmpty description="暂无下载记录" />
          </div>
          <div v-else class="record-list">
            <div v-for="item in records" :key="item.id" class="record-item">
              <div class="record-left">
                <NuistSvgIcon
                  :icon="getFileIcon(item.ext).icon"
                  :class="['text-xl shrink-0', getFileIcon(item.ext).color]"
                />
                <div class="record-text">
                  <span class="record-name truncate">{{ item.name }}</span>
                  <span class="record-time">{{ formatTime(item.timestamp) }}</span>
                </div>
              </div>
              <div class="record-right">
                <div v-if="item.status === 'downloading'" class="download-progress">
                  <ElProgress :percentage="item.progress" :stroke-width="4" :show-text="false" />
                  <span class="progress-text">{{ item.progress }}%</span>
                </div>
                <div v-else class="record-actions">
                  <span v-if="item.status === 'completed'" class="status-badge status-done"
                    >已完成</span
                  >
                  <span v-else class="status-badge status-fail">失败</span>
                  <ElButton
                    v-if="item.filePath"
                    size="small"
                    text
                    class="action-btn"
                    @click="openFolder(item.filePath)"
                  >
                    <NuistSvgIcon icon="ri:folder-open-line" class="mr-1" />目录
                  </ElButton>
                  <ElButton
                    v-if="item.status === 'completed' && item.filePath"
                    size="small"
                    text
                    class="action-btn delete-btn"
                    @click="deleteFile(item)"
                  >
                    <NuistSvgIcon icon="ri:delete-bin-line" class="mr-1" />删除
                  </ElButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ElScrollbar>
    </div>

    <ElDialog v-model="showSettings" title="下载设置" width="480px" :close-on-click-modal="false">
      <div class="settings-form">
        <label class="settings-label">默认下载目录</label>
        <div class="path-row">
          <ElInput v-model="downloadPath" readonly placeholder="选择下载目录" />
          <ElButton @click="selectPath">浏览</ElButton>
        </div>
        <div class="storage-row">
          <span class="settings-label">已用存储空间</span>
          <span class="storage-size">{{ storageText }}</span>
          <ElButton size="small" :loading="calcLoading" @click="calcStorage">统计</ElButton>
        </div>
      </div>
      <template #footer>
        <ElButton @click="showSettings = false">取消</ElButton>
        <ElButton type="primary" @click="saveSettings">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useDownloadRecordsStore } from '@/store/modules/downloadRecords'
import type { DownloadRecord } from '@/store/modules/downloadRecords'

const FILE_ICONS: Record<string, { icon: string; color: string }> = {
  pdf: { icon: 'ri:file-pdf-2-line', color: 'text-red-400' },
  zip: { icon: 'ri:file-zip-line', color: 'text-yellow-500' },
  rar: { icon: 'ri:file-zip-line', color: 'text-yellow-500' },
  '7z': { icon: 'ri:file-zip-line', color: 'text-yellow-500' },
  md: { icon: 'ri:file-text-line', color: 'text-blue-400' },
  txt: { icon: 'ri:file-text-line', color: 'text-gray-400' },
  json: { icon: 'ri:file-json-line', color: 'text-yellow-400' },
  jpg: { icon: 'ri:file-image-line', color: 'text-green-400' },
  jpeg: { icon: 'ri:file-image-line', color: 'text-green-400' },
  png: { icon: 'ri:file-image-line', color: 'text-green-400' },
  gif: { icon: 'ri:file-image-line', color: 'text-green-400' },
  webp: { icon: 'ri:file-image-line', color: 'text-green-400' },
  svg: { icon: 'ri:file-image-line', color: 'text-green-400' },
  mp4: { icon: 'ri:file-video-line', color: 'text-purple-400' },
  avi: { icon: 'ri:file-video-line', color: 'text-purple-400' },
  mov: { icon: 'ri:file-video-line', color: 'text-purple-400' },
  mkv: { icon: 'ri:file-video-line', color: 'text-purple-400' },
  mp3: { icon: 'ri:file-music-line', color: 'text-pink-400' },
  wav: { icon: 'ri:file-music-line', color: 'text-pink-400' },
  flac: { icon: 'ri:file-music-line', color: 'text-pink-400' },
  doc: { icon: 'ri:file-word-line', color: 'text-blue-600' },
  docx: { icon: 'ri:file-word-line', color: 'text-blue-600' },
  xls: { icon: 'ri:file-excel-line', color: 'text-green-600' },
  xlsx: { icon: 'ri:file-excel-line', color: 'text-green-600' },
  ppt: { icon: 'ri:file-ppt-line', color: 'text-orange-500' },
  pptx: { icon: 'ri:file-ppt-line', color: 'text-orange-500' }
}

const DEFAULT_ICON = { icon: 'ri:file-line', color: 'text-gray-400' }

function getFileIcon(ext?: string) {
  return (ext && FILE_ICONS[ext]) || DEFAULT_ICON
}

const store = useDownloadRecordsStore()
const records = computed(() => store.records)

const showSettings = ref(false)
const downloadPath = ref('')
const storageText = ref('点击统计查看')
const calcLoading = ref(false)

const formatTime = (ts: number) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 0 ? 2 : 0)} ${units[i]}`
}

const clearAll = () => store.clearRecords()

const isPinned = ref(false)

const togglePin = async () => {
  const result = await window.api?.pinWindow()
  if (result !== null && result !== undefined) {
    isPinned.value = result
  }
}

const handleMinimize = () => window.api?.minimizeWindow()
const handleClose = () => window.api?.closeWindow()

const selectPath = async () => {
  const path = await window.api?.selectDownloadPath()
  if (path) {
    downloadPath.value = path
    storageText.value = '点击统计查看'
  }
}

const saveSettings = async () => {
  if (downloadPath.value) {
    await window.api?.setDownloadPath(downloadPath.value)
  }
  showSettings.value = false
}

const calcStorage = async () => {
  calcLoading.value = true
  try {
    const bytes = (await window.api?.getDirectorySize(downloadPath.value)) || 0
    storageText.value = formatBytes(bytes)
  } catch {
    storageText.value = '统计失败'
  }
  calcLoading.value = false
}

const openFolder = (filePath: string) => {
  window.api?.openDownloadFolder(filePath)
}

const deleteFile = async (item: DownloadRecord) => {
  if (item.filePath) {
    const ok = await window.api?.deleteDownloadFile(item.filePath)
    if (ok) {
      store.removeRecord(item.id)
    }
  }
}

const startDownloadTask = (url: string, name?: string) => {
  if (!name) {
    const urlPath = url.split('?')[0]
    name = urlPath.split('/').pop() || `document_${Date.now()}.pdf`
  }
  name = name
    .replace(/[<>:"/\\|?*\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  const recordId = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  store.addRecord({ id: recordId, url, name, status: 'downloading', progress: 0, filePath: '' })
  window.api?.startDownload(url, name, recordId)
}

const handleProgress = (data: {
  recordId: string
  progress: number
  receivedBytes: number
  totalBytes: number
}) => {
  store.updateProgress(data.recordId, data.progress, data.receivedBytes, data.totalBytes)
}

const handleStarted = (data: { recordId: string; name: string; url?: string }) => {
  if (records.value.some((item) => item.id === data.recordId)) return
  store.addRecord({
    id: data.recordId,
    url: data.url || '',
    name: data.name,
    status: 'downloading',
    progress: 0,
    filePath: ''
  })
}

const handleComplete = (data: { recordId: string; filePath: string }) => {
  store.updateStatus(data.recordId, 'completed', data.filePath)
}

const handleError = (data: { recordId: string; error: string }) => {
  console.error('下载失败:', data.error)
  store.updateStatus(data.recordId, 'failed')
}

onMounted(async () => {
  const path = await window.api?.getDownloadPath()
  if (path) {
    downloadPath.value = path
  }
  window.api?.onDownloadStarted(handleStarted)
  window.api?.onDownloadProgress(handleProgress)
  window.api?.onDownloadComplete(handleComplete)
  window.api?.onDownloadError(handleError)

  const url = await window.api?.getPendingDownloadUrl()
  const name = url ? await window.api?.getPendingDownloadName() : null
  if (url) {
    startDownloadTask(url, name || undefined)
  }

  window.api?.onNewDownloadUrl((newUrl: string) => {
    window.api?.getPendingDownloadName().then((newName) => {
      startDownloadTask(newUrl, newName || undefined)
    })
  })
})

onUnmounted(() => {
  window.api?.removeDownloadListeners()
})
</script>

<style scoped lang="scss">
.download-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--default-bg-color);
}

.download-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 52px;
  padding: 0 16px;
  background: var(--default-box-color);
  border-bottom: 1px solid var(--nuist-gray-300);
  -webkit-app-region: drag;

  .header-left {
    position: absolute;
    left: 16px;
    display: flex;
    align-items: center;
    gap: 8px;
    -webkit-app-region: no-drag;
    z-index: 1;
  }

  .app-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--nuist-gray-900);
  }

  .title {
    font-size: 15px;
    font-weight: 600;
    color: var(--nuist-gray-900);
  }

  .header-right {
    position: absolute;
    right: 16px;
    display: flex;
    align-items: center;
    -webkit-app-region: no-drag;
    gap: 2px;
  }
}

.download-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .download-scroll {
    flex: 1;

    :deep(.el-scrollbar__view) {
      padding: 0;
    }
  }

  .download-scroll-inner {
    padding: 20px;
  }
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 16px 20px 0 24px;
}

.empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.record-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.record-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  background: var(--default-box-color);
  border-radius: calc(var(--custom-radius) / 2 + 2px);
  border: 1px solid var(--nuist-gray-300);
}

.record-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1;
}

.record-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.record-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--nuist-gray-900);
  max-width: 80%;
}

.record-time {
  font-size: 11px;
  color: var(--nuist-gray-500);
  margin-top: 2px;
}

.record-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.download-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 160px;

  :deep(.el-progress) {
    flex: 1;
  }
}

.progress-text {
  font-size: 12px;
  color: var(--el-color-primary);
  white-space: nowrap;
  min-width: 36px;
  text-align: right;
}

.record-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.action-btn {
  font-size: 12px;
  padding: 2px 6px;

  :deep(.nuist-svg-icon) {
    font-size: 14px;
  }
}

.delete-btn {
  color: var(--el-color-danger) !important;
  margin-left: 0 !important;
}

.status-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
}

.status-done {
  background: var(--el-color-success-light-9);
  color: var(--el-color-success);
}

.status-fail {
  background: var(--el-color-danger-light-9);
  color: var(--el-color-danger);
}

.window-control-btn {
  margin-left: 2px;
}

.close-btn {
  &:hover {
    background: var(--el-color-danger);
    color: #fff;
    :deep(.nuist-svg-icon) {
      color: #fff;
    }
  }
}

.is-pinned {
  color: var(--el-color-primary) !important;
}

.settings-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.settings-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--nuist-gray-700);
}

.path-row {
  display: flex;
  gap: 8px;

  :deep(.el-input) {
    flex: 1;
  }
}

.storage-row {
  display: flex;
  align-items: center;
  gap: 12px;

  .storage-size {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-color-primary);
    min-width: 80px;
  }
}
</style>
