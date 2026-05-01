<template>
  <div class="pdf-reader-page">
    <div class="pdf-reader-header">
      <div class="header-left">
        <NuistLogo :size="32" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <span class="title" :title="docTitle">{{ docTitle || 'PDF 阅读器' }}</span>
      <div class="header-right">
        <NuistIconButton
          icon="ri-subtract-line"
          class="window-control-btn"
          @click="handleMinimize"
        />
        <NuistIconButton
          :icon="isMaximized ? 'ri:fullscreen-exit-line' : 'ri:fullscreen-fill'"
          class="window-control-btn"
          @click="handleMaximize"
        />
        <NuistIconButton
          icon="ri-close-line"
          class="window-control-btn close-btn"
          @click="handleClose"
        />
      </div>
    </div>
    <div v-loading="loading" element-loading-text="正在加载 PDF..." class="pdf-reader-body">
      <NuistPdfViewer
        v-if="viewerUrl"
        :pdf-file-url="viewerUrl"
        height="100%"
        :show-toolbar="true"
        :show-sidebar="false"
        :paper-title="docTitle"
        @loaded="handleLoaded"
        @ready="handleReady"
        @error="handleError"
        @menu-command="handleMenuCommand"
        @history-select="handleHistorySelect"
      />
      <div v-else class="pdf-empty">
        <ElEmpty :description="emptyText" />
      </div>
    </div>
    <PdfHelpDialog v-model:visible="showHelpDialog" />
    <PdfSettingsDialog v-model:visible="showSettingsDialog" />
  </div>
</template>

<script setup lang="ts">
import NuistPdfViewer from '@/components/core/media/nuist-pdf-viewer/index.vue'
import PdfHelpDialog from './modules/PdfHelpDialog.vue'
import PdfSettingsDialog from './modules/PdfSettingsDialog.vue'
import { useWindowSettingsStore } from '@/store/modules/windowSettings'
import { useStudyTimer } from '@/hooks/useStudyTimer'

defineOptions({ name: 'PdfReader' })

const windowSettings = useWindowSettingsStore()

const route = useRoute()

const paperId = ref<string | null>(null)
let studyTimer: ReturnType<typeof useStudyTimer> | null = null

const relativeUrl = computed(() => {
  const url = route.query.url as string
  return url ? decodeURIComponent(url) : ''
})

const fullUrl = computed(() => {
  if (!relativeUrl.value) return ''
  const baseUrl = import.meta.env.VITE_API_PROXY_URL || window.location.origin
  return relativeUrl.value.startsWith('http') ? relativeUrl.value : baseUrl + relativeUrl.value
})

const viewerUrl = ref('')
const docTitle = ref('')
const loading = ref(true)
const emptyText = ref('无法加载 PDF')
const isMaximized = ref(false)

onMounted(() => {
  viewerUrl.value = fullUrl.value
  const title = route.query.title as string
  if (title) {
    docTitle.value = decodeURIComponent(title)
  }
  
  const id = route.query.paperId as string
  if (id) {
    paperId.value = id
    studyTimer = useStudyTimer('paper', id)
  }
})

const handleLoaded = (info: { totalPages: number; title?: string; author?: string }) => {
  docTitle.value = info.title || docTitle.value
}

const handleReady = () => {
  loading.value = false
  studyTimer?.startSession()
}

const handleError = (err: Error) => {
  console.error('PDF 渲染失败:', err)
  ElMessage.error('PDF 渲染失败')
  loading.value = false
}

const showHelpDialog = ref(false)
const showSettingsDialog = ref(false)

const handleMenuCommand = (command: string) => {
  switch (command) {
    case 'export':
      ElMessage.info('该功能正在开发')
      break
    case 'help':
      showHelpDialog.value = true
      break
    case 'settings':
      showSettingsDialog.value = true
      break
  }
}

const handleHistorySelect = (url: string) => {
  if (windowSettings.pdfReaderMaxInstances === 1) {
    viewerUrl.value = url
    loading.value = true
    docTitle.value = ''
  } else {
    window.api?.openPdfReader(url)
  }
}

const handleMinimize = () => {
  window.api?.minimizeWindow()
}

const handleMaximize = () => {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}

const handleClose = () => {
  studyTimer?.endSession()
  window.api?.closeWindow()
}

onUnmounted(() => {
  studyTimer?.endSession()
})
</script>

<style lang="scss" scoped>
.pdf-reader-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--default-bg-color);
}

.pdf-reader-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 52px;
  background: var(--default-box-color);
  border-bottom: 1px solid var(--nuist-gray-300);
  -webkit-app-region: drag;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.title {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  max-width: 500px;
  font-size: 15px;
  font-weight: 500;
  color: var(--nuist-gray-900);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
}

.header-left {
  position: absolute;
  left: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 100%;
  -webkit-app-region: no-drag;
  z-index: 1;
}

.app-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--nuist-gray-900);
  white-space: nowrap;
}

.header-right {
  display: flex;
  align-items: center;
  -webkit-app-region: no-drag;
}

.pdf-reader-body {
  flex: 1;
  overflow: hidden;
  position: relative;
}

.pdf-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  background: var(--default-bg-color);
}

.window-control-btn {
  margin-left: 2px;

  &:hover :deep(.nuist-svg-icon) {
    color: var(--el-color-primary);
  }
}

.close-btn {
  margin-right: 20px;

  &:hover {
    background-color: var(--el-color-danger) !important;

    :deep(.nuist-svg-icon) {
      color: #fff !important;
    }
  }
}
</style>
