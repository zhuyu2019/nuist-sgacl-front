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
          :toolbar-config="toolbarConfig"
          :pdf-file-url="props.pdfFileUrl"
          @zoom-in="zoomIn"
          @zoom-out="zoomOut"
          @reset-scale="resetScale"
          @toggle-sidebar-panel="handleToggleSidebar"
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

import { ref, watch } from 'vue'
import type { ToolbarConfig, RendererConfig } from './types'
import Toolbar from './modules/pdf-toolbar.vue'
import PdfSidebarPanel from './modules/pdf-sidebar-panel.vue'
import PdfRenderer from './modules/pdf-render-area.vue'
import TextSelectionMenu from './modules/text-selection-menu.vue'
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

const { setPdfContainer } = usePdfViewer()
const { loadPdfFromUrl, loadPdfFromData } = usePdfRender()
const { zoomIn, zoomOut, resetScale, setIsResizing } = usePdfControls()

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
    emit('loaded', {
      totalPages: usePdfViewer().totalPages.value,
      title: info.Title as string | undefined,
      author: info.Author as string | undefined
    })
    emit('ready')
  } catch (error) {
    console.error('[PDF]', error)
    emit('error', error instanceof Error ? error : new Error(String(error)))
    emit('ready')
  }
}

let isMounted = false

const startLoad = () => {
  if (!isMounted) return
  if (props.pdfFileUrl) {
    loadPdfFromUrl(props.pdfFileUrl)
  } else if (props.src) {
    loadPdf()
  }
}

watch(() => props.pdfFileUrl, () => { startLoad() })
watch(() => props.src, () => { startLoad() })

onMounted(() => {
  isMounted = true
  startLoad()
})
</script>

<style lang="scss">
@use './styles/index.scss';
</style>
