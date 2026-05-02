<template>
  <div class="pdf-viewer-container flex flex-col h-full w-full" :style="{ height: props.height }">
    <div class="pdf-main-content flex flex-1 overflow-hidden">
      <PdfSidebarPanel
        v-if="showSidebarPanel"
        :show-panel="showSidebarPanel"
        :default-tab="activeSidebarTab"
        @close="closeSidebarPanel"
      />

      <div class="flex-1 flex flex-col overflow-hidden relative">
        <Toolbar
          v-if="!isReadMode"
          :toolbar-config="toolbarConfig"
          :is-read-mode="isReadMode"
          :current-url="props.pdfFileUrl"
          @toggle-sidebar-panel="handleToggleSidebar"
          @toggle-read-mode="toggleReadMode"
          @toggle-ai-assistant="$emit('toggle-ai-assistant')"
          @open-help="handleOpenHelp"
          @open-settings="handleOpenSettings"
          @menu-command="handleMenuCommand"
          @history-select="handleHistorySelect"
        />

        <PdfRenderer
          ref="pdfRendererRef"
          :renderer-config="rendererConfig"
          @container-ready="handleContainerReady"
        />
      </div>
    </div>

    <TextSelectionMenu
      v-model:visible="menuState.visible"
      :x="menuState.x"
      :y="menuState.y"
      :selected-text="menuState.selectedText"
      @action="handleMenuActionWithHighlight"
    />
  </div>
</template>

<script setup lang="ts">
import 'pdfjs-dist/web/pdf_viewer.css'

import { ref, watch, nextTick } from 'vue'
import type { ToolbarConfig, RendererConfig } from './types'
import Toolbar from './modules/pdf-toolbar.vue'
import PdfSidebarPanel from './modules/pdf-sidebar-panel.vue'
import PdfRenderer from './modules/pdf-render-area.vue'
import TextSelectionMenu from './modules/text-selection-menu.vue'
import { usePdfHistoryStore } from '@/store/modules/pdfHistory'
import { usePdfViewer } from './composables/usePdfViewer'
import { usePdfRender } from './composables/usePdfRender'
import { usePdfControls } from './composables/usePdfControls'
import { usePdfListener } from './composables/usePdfListener'
import { usePdfHighlight } from './composables/usePdfHighlight'

export interface PdfViewerProps {
  toolbarConfig?: ToolbarConfig
  pdfFileUrl?: string
  rendererConfig?: RendererConfig
  src?: string | ArrayBuffer
  height?: string
  showToolbar?: boolean
  showSidebar?: boolean
  paperTitle?: string
}

const props = withDefaults(defineProps<PdfViewerProps>(), {
  toolbarConfig: () => ({}),
  rendererConfig: () => ({}),
  height: '100%',
  showToolbar: true,
  showSidebar: false
})

const emit = defineEmits<{
  (e: 'loaded', info: { totalPages: number; title?: string; author?: string }): void
  (e: 'error', err: Error): void
  (e: 'ready'): void
  (e: 'page-change', page: number): void
  (e: 'menu-command', cmd: string): void
  (e: 'history-select', url: string): void
  (e: 'toggle-ai-assistant'): void
}>()

const defaultToolbarConfig: ToolbarConfig = {
  isShowPdfToolBar: true,
  isShowFileUpload: true,
  isShowZoomControls: true,
  isShowTableOfContents: true,
  isShowThumbnails: true,
  isShowPageNavigation: true,
  isEnableTextSelection: true,
  isOnlyRenderFirstPage: false
}

const pdfHistoryStore = usePdfHistoryStore()

const { setPdfContainer, initCursorModeFromSettings } = usePdfViewer()
const { loadPdfFromUrl, loadPdfFromData } = usePdfRender()
const { setIsResizing } = usePdfControls()

const { menuState, handleMenuAction } = usePdfListener()

const {
  addHighlight,
  removeHighlight,
  clearAllHighlights,
  reRenderAllHighlights,
  saveHighlightsToStorage,
  loadHighlightsFromStorage
} = usePdfHighlight()

const handleMenuActionWithHighlight = (action: string, text: string) => {
  handleMenuAction(action, text)
}

const handleMenuCommand = (cmd: string) => {
  if (cmd === 'download') {
    const downloadUrl = props.pdfFileUrl || (typeof props.src === 'string' ? props.src : '')
    if (downloadUrl) {
      const now = new Date()
      const ts = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`
      const title = (props.paperTitle || 'document').replace(/\s+/g, '-')
      const name = `${title}-${ts}.pdf`
      window.api?.openDownloadWindow(downloadUrl, name)
    }
    return
  }

  emit('menu-command', cmd)
}

const handleHistorySelect = (url: string) => {
  emit('history-select', url)
}

const isReadMode = ref(false)

const toggleReadMode = () => {
  isReadMode.value = !isReadMode.value
  if (isReadMode.value) {
    closeSidebarPanel()
  }
}

const handleOpenHelp = () => {
  emit('menu-command', 'help')
}

const handleOpenSettings = () => {
  emit('menu-command', 'settings')
}

const handleKeyDown = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
}

onMounted(() => {
  document.addEventListener('keydown', handleKeyDown, true)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown, true)
})

defineExpose({
  addHighlight,
  removeHighlight,
  clearAllHighlights,
  reRenderAllHighlights,
  saveHighlightsToStorage,
  loadHighlightsFromStorage,
  setIsResizing
})

const toolbarConfig = ref<ToolbarConfig>({ ...defaultToolbarConfig, ...props.toolbarConfig })

const rendererConfig = ref(props.rendererConfig || {})

const handleContainerReady = (container: HTMLElement) => {
  setPdfContainer(container)
  nextTick(() => {
    const { updateViewerCursor } = usePdfControls()
    updateViewerCursor()
  })
}

const showSidebarPanel = ref(false)
const activeSidebarTab = ref<'toc' | 'thumbnails'>('toc')

const handleToggleSidebar = () => {
  if (showSidebarPanel.value) {
    closeSidebarPanel()
  } else {
    openSidebarPanel('toc')
  }
}

const openSidebarPanel = (tab: 'toc' | 'thumbnails') => {
  activeSidebarTab.value = tab
  showSidebarPanel.value = true
}

const closeSidebarPanel = () => {
  showSidebarPanel.value = false
}

const loadPdf = async () => {
  if (!props.src) {
    emit('ready')
    return
  }
  try {
    if (typeof props.src === 'string') {
      await loadPdfFromUrl(props.src)
    } else {
      await loadPdfFromData(props.src)
    }
    const metadata = await usePdfViewer().pdfDocument.value?.getMetadata()
    const info = (metadata?.info as Record<string, unknown>) || {}
    const loadedTitle = (info.Title as string | undefined) || ''
    emit('loaded', {
      totalPages: usePdfViewer().totalPages.value,
      title: loadedTitle,
      author: info.Author as string | undefined
    })

    const historyUrl = props.pdfFileUrl || (typeof props.src === 'string' ? props.src : '')
    if (historyUrl) {
      pdfHistoryStore.addRecord(historyUrl, loadedTitle)
    }
    emit('ready')
  } catch (error) {
    console.error('[PDF]', error)
    emit('error', error instanceof Error ? error : new Error(String(error)))
    emit('ready')
  }
}

let isMounted = false

const cleanupPdfContainer = () => {
  const container = usePdfViewer().pdfContainer.value
  if (container) {
    container.innerHTML = ''
  }
  usePdfViewer().renderedPages.clear()
}

const startLoad = async () => {
  if (!isMounted) return
  if (props.pdfFileUrl) {
    try {
      cleanupPdfContainer()
      await loadPdfFromUrl(props.pdfFileUrl)
      const metadata = await usePdfViewer().pdfDocument.value?.getMetadata()
      const info = (metadata?.info as Record<string, unknown>) || {}
      const loadedTitle = (info.Title as string | undefined) || ''
      emit('loaded', {
        totalPages: usePdfViewer().totalPages.value,
        title: loadedTitle,
        author: info.Author as string | undefined
      })
      pdfHistoryStore.addRecord(props.pdfFileUrl, loadedTitle)
      emit('ready')
    } catch (error) {
      console.error('[PDF]', error)
      emit('error', error instanceof Error ? error : new Error(String(error)))
    }
  } else if (props.src) {
    loadPdf()
  }
}

watch(
  () => props.pdfFileUrl,
  () => {
    startLoad()
  }
)
watch(
  () => props.src,
  () => {
    startLoad()
  }
)

onMounted(() => {
  isMounted = true
  initCursorModeFromSettings()
  startLoad()
})
</script>

<style lang="scss">
@use './styles/index.scss';
</style>
