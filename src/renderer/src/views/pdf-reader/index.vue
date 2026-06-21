<template>
  <div class="pdf-reader-page" :class="{ 'is-eye-care': windowSettings.pdfEyeCareMode }">
    <div class="pdf-reader-header">
      <div class="header-left">
        <NuistLogo :size="32" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <span class="title" :title="docTitle">{{ docTitle || 'PDF 阅读器' }}</span>
      <div class="header-right">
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
        :paper-id="paperId || undefined"
        class="pdf-viewer-area"
        :style="{ width: showAiPanel ? 100 - aiPanelWidth + '%' : '100%' }"
        @loaded="handleLoaded"
        @ready="handleReady"
        @error="handleError"
        @menu-command="handleMenuCommand"
        @history-select="handleHistorySelect"
        @toggle-ai-assistant="showAiPanel = !showAiPanel"
      />
      <div v-else class="pdf-empty">
        <ElEmpty :description="emptyText" />
      </div>

      <NuistAiWorkspace
        v-if="showAiPanel && pdfAssistantContextId"
        class="pdf-ai-panel"
        :style="{ width: aiPanelWidth + '%' }"
        mode="panel"
        context-type="pdf"
        :context-id="pdfAssistantContextId"
        :context-title="docTitle"
        :runtime-policy="pdfAssistantRuntimePolicy"
        :initial-conv-id="convIdParam"
        :initial-message-id="messageIdParam"
        @close="showAiPanel = false"
        @resize="handleAiPanelResize"
      />
    </div>
    <PdfHelpDialog v-model:visible="showHelpDialog" />
    <PdfSettingsDialog v-model:visible="showSettingsDialog" />
  </div>
</template>

<script setup lang="ts">
import NuistPdfViewer from '@/components/core/media/nuist-pdf-viewer/index.vue'
import { NuistAiWorkspace, type AiRuntimePolicy } from '@/components/core/ai'
import PdfHelpDialog from './modules/PdfHelpDialog.vue'
import PdfSettingsDialog from './modules/PdfSettingsDialog.vue'
import {
  setTextSelectionListener,
  removeTextSelectionListener
} from '@/components/core/media/nuist-pdf-viewer/composables/useTextSelection'
import mittBus from '@/utils/sys/mittBus'
import { useWindowSettingsStore } from '@/store/modules/windowSettings'
import { useStudyTimer } from '@/hooks/useStudyTimer'
import { resolveBackendUrl } from '@/utils/backend-url'

defineOptions({ name: 'PdfReader' })

const windowSettings = useWindowSettingsStore()

const route = useRoute()

const paperId = ref<string | null>(null)
const convIdParam = computed(() => (route.query.convId as string) || '')
const messageIdParam = computed(() => (route.query.messageId as string) || '')
let studyTimer: ReturnType<typeof useStudyTimer> | null = null
let disposeTextSelectionListener: (() => void) | null = null
let lastAiSelectionEvent: { key: string; time: number } | null = null

const relativeUrl = computed(() => {
  const url = route.query.url as string
  return url ? decodeURIComponent(url) : ''
})

const fullUrl = computed(() => {
  if (!relativeUrl.value) return ''
  return resolveBackendUrl(relativeUrl.value)
})

const pdfAssistantMetadata = computed(() => ({
  paperId: paperId.value,
  paperTitle: docTitle.value,
  sourceUrl: fullUrl.value
}))

const pdfAssistantRuntimePolicy = computed<AiRuntimePolicy>(() => ({
  assistantMode: 'embedded',
  toolPolicy: 'contextual',
  skillPolicy: 'contextual',
  skillOnly: true,
  allowedSkills: ['nuist-pdf-assistant', 'nuist-notebook'],
  allowedToolScopes: ['pdf', 'note', 'backend', 'agent', 'ask'],
  deniedToolScopes: ['terminal', 'filesystem', 'project', 'task'],
  requireUserConfirm: true,
  metadata: pdfAssistantMetadata.value
}))

const pdfAssistantContextId = computed(() => {
  if (paperId.value) return paperId.value
  const source = fullUrl.value || docTitle.value
  return source ? `pdf:${source}` : ''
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

  if (route.query.convId) {
    showAiPanel.value = true
  }

  disposeTextSelectionListener?.()
  disposeTextSelectionListener = setTextSelectionListener((event) => {
    if (event.type === 'translate' || event.type === 'explain') {
      const eventKey = `${event.type}:${event.text}`
      const now = Date.now()
      if (lastAiSelectionEvent?.key === eventKey && now - lastAiSelectionEvent.time < 500) {
        return
      }
      lastAiSelectionEvent = { key: eventKey, time: now }
      showAiPanel.value = true
      nextTick(() => {
        mittBus.emit('pdf-ai-action', { action: event.type, text: event.text })
      })
    }
  })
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
const showAiPanel = ref(false)
const aiPanelWidth = ref(50)

const handleAiPanelResize = (delta: number) => {
  aiPanelWidth.value = Math.max(20, Math.min(50, aiPanelWidth.value + delta))
}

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

const isPinned = ref(false)

const togglePin = async () => {
  const result = await window.api?.pinWindow()
  if (result !== null && result !== undefined) {
    isPinned.value = result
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
  disposeTextSelectionListener?.()
  disposeTextSelectionListener = null
  removeTextSelectionListener()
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
  gap: 4px;
  padding-right: 12px;
  -webkit-app-region: no-drag;
}

.pdf-reader-body {
  flex: 1;
  overflow: hidden;
  position: relative;
}

.pdf-viewer-area {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
}

.pdf-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  background: var(--default-bg-color);
}

.pdf-ai-panel {
  position: absolute;
  top: 0;
  right: 0;
  height: 100%;
  border-left: 1px solid var(--el-border-color-light);
  background: var(--el-bg-color);
  z-index: 100;
  box-shadow: -4px 0 12px rgba(0, 0, 0, 0.08);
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

.is-eye-care {
  background: #edf3df;

  :deep(.pdf-viewer-wrapper) {
    background: #dfe9cf !important;
  }

  :deep(.pdf-container .page) {
    background: #f7f4df !important;
    box-shadow: 0 8px 24px rgba(78, 96, 52, 0.18) !important;
  }

  :deep(.pdf-container canvas) {
    filter: sepia(0.18) saturate(0.88) brightness(0.96) contrast(0.94);
  }

  :deep(.pdf-container .textLayer) {
    mix-blend-mode: multiply;
  }
}
</style>
