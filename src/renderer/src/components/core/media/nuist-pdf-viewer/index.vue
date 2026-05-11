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
          :is-read-mode="isReadMode"
          :current-url="props.pdfFileUrl"
          :annotation-open="!annotationCollapsed"
          :can-undo="drawing.canUndo.value"
          :can-redo="drawing.canRedo.value"
          @toggle-sidebar-panel="handleToggleSidebar"
          @toggle-read-mode="toggleReadMode"
          @toggle-ai-assistant="$emit('toggle-ai-assistant')"
          @open-help="handleOpenHelp"
          @open-settings="handleOpenSettings"
          @menu-command="handleMenuCommand"
          @history-select="handleHistorySelect"
          @toggle-annotation="annotationCollapsed = !annotationCollapsed"
          @undo="drawing.undo()"
          @redo="drawing.redo()"
        />

        <AnnotationToolbar
          :drawing-tool="drawingTool"
          :collapsed="annotationCollapsed"
          :pen-width="drawing.currentPenWidth.value"
          :pen-color="drawing.currentColor.value"
          @tool-change="handleDrawingToolChange"
          @update:pen-width="drawing.setPenWidth($event)"
          @update:pen-color="drawing.setColor($event)"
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
      :drawing-tool="drawingTool"
      @action="handleMenuActionWithHighlight"
    />

    <AnnotationDialog
      v-model:visible="annotationDialogVisible"
      :annotation="selectedAnnotation"
      @delete="handleAnnotationDelete"
      @update="handleAnnotationUpdate"
    />
  </div>
</template>

<script setup lang="ts">
import 'pdfjs-dist/web/pdf_viewer.css'

import { ref, watch, nextTick } from 'vue'
import type { ToolbarConfig, RendererConfig, Annotation, DrawingTool } from './types'
import Toolbar from './modules/pdf-toolbar.vue'
import AnnotationToolbar from './modules/annotation-toolbar.vue'
import PdfSidebarPanel from './modules/pdf-sidebar-panel.vue'
import PdfRenderer from './modules/pdf-render-area.vue'
import TextSelectionMenu from './modules/text-selection-menu.vue'
import AnnotationDialog from './modules/annotation-dialog.vue'
import { usePdfHistoryStore } from '@/store/modules/pdfHistory'
import { usePdfViewer } from './composables/usePdfViewer'
import { usePdfRender } from './composables/usePdfRender'
import { usePdfControls } from './composables/usePdfControls'
import { usePdfHighlight } from './composables/usePdfHighlight'
import { usePdfDrawing } from './composables/features/usePdfDrawing'
import { usePdfAnnotationApi } from './composables/features/usePdfAnnotationApi'
import { useTextSelection } from './composables/useTextSelection'
import { usePdfEvents } from './composables/usePdfEvents'

export interface PdfViewerProps {
  toolbarConfig?: ToolbarConfig
  pdfFileUrl?: string
  rendererConfig?: RendererConfig
  src?: string | ArrayBuffer
  height?: string
  showToolbar?: boolean
  showSidebar?: boolean
  paperTitle?: string
  paperId?: string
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

const {
  setPdfContainer,
  initCursorModeFromSettings,
  bindAllListeners,
  unbindAllListeners,
  drawingTool,
  setDrawingTool
} = usePdfViewer()
const { loadPdfFromUrl, loadPdfFromData } = usePdfRender()
const { setIsResizing } = usePdfControls()

const {
  menuState,
  handleMenuAction,
  bindListeners: bindTextSelectionListeners,
  unbindListeners: unbindTextSelectionListeners
} = useTextSelection()

const drawing = usePdfDrawing()
const highlight = usePdfHighlight()
const annotationApi = usePdfAnnotationApi()
const events = usePdfEvents()

const currentColor = ref('#ffeb3b')
const annotationCollapsed = ref(true)

const annotationDialogVisible = ref(false)
const selectedAnnotation = ref<Annotation | null>(null)

events.on('text:highlight', ({ text: _text, pageNumber }) => {
  const type =
    drawingTool.value === 'underline' || drawingTool.value === 'squiggly'
      ? drawingTool.value
      : 'highlight'
  const ann = highlight.addHighlight(pageNumber, currentColor.value, type)
  if (ann && props.paperId) {
    annotationApi.createAnnotation({
      pageNumber: ann.pageNumber,
      type: ann.type,
      color: ann.color,
      opacity: 0.4,
      data: { rects: ann.rects },
      text: ann.text
    })
  }
})

events.on('text:note', ({ text: _text }) => {
  // note annotation handled by dialog
})

const handleMenuActionWithHighlight = (action: string, text: string) => {
  handleMenuAction(action, text)
}

const handleDrawingToolChange = (tool: DrawingTool) => {
  setDrawingTool(tool)
  drawing.setPointerEvents(
    tool === 'select' ||
      tool === 'pen' ||
      tool === 'rectangle' ||
      tool === 'ellipse' ||
      tool === 'arrow' ||
      tool === 'eraser'
  )
}

const handleAnnotationDelete = (id: string) => {
  highlight.removeHighlight(id)
  drawing.removeAnnotation(id)
  annotationApi.removeAnnotation(id)
  annotationDialogVisible.value = false
}

const handleAnnotationUpdate = (id: string, data: Partial<Annotation>) => {
  annotationApi.updateAnnotation(id, data)
  annotationDialogVisible.value = false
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
    handleDrawingToolChange('select')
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

const bindDrawingEvents = (wrapper: HTMLElement) => {
  wrapper.addEventListener('pointerdown', drawing.onPointerDown)
  wrapper.addEventListener('pointermove', drawing.onPointerMove)
  wrapper.addEventListener('pointerup', drawing.onPointerUp)
}

const unbindDrawingEvents = (wrapper: HTMLElement) => {
  wrapper.removeEventListener('pointerdown', drawing.onPointerDown)
  wrapper.removeEventListener('pointermove', drawing.onPointerMove)
  wrapper.removeEventListener('pointerup', drawing.onPointerUp)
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

    if (props.paperId) {
      await annotationApi.loadAnnotations(props.paperId)
      highlight.loadHighlightsFromStorage(props.paperId)
      drawing.loadAnnotations(annotationApi.annotations.value)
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

      if (props.paperId) {
        await annotationApi.loadAnnotations(props.paperId)
        highlight.loadHighlightsFromStorage(props.paperId)
        drawing.loadAnnotations(annotationApi.annotations.value)
      }

      emit('ready')
    } catch (error) {
      console.error('[PDF]', error)
      emit('error', error instanceof Error ? error : new Error(String(error)))
    }
  } else if (props.src) {
    loadPdf()
  }
}

let viewerWrapperRef: HTMLElement | null = null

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

  const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
  if (viewerWrapper) {
    viewerWrapperRef = viewerWrapper
    bindAllListeners(viewerWrapper)
    bindTextSelectionListeners(viewerWrapper)
    bindDrawingEvents(viewerWrapper)
  }

  startLoad()
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown, true)
  unbindAllListeners()
  unbindTextSelectionListeners()
  if (viewerWrapperRef) {
    unbindDrawingEvents(viewerWrapperRef)
  }
})

onMounted(() => {
  document.addEventListener('keydown', handleKeyDown, true)
})

defineExpose({
  addHighlight: highlight.addHighlight,
  removeHighlight: highlight.removeHighlight,
  clearAllHighlights: highlight.clearAllHighlights,
  reRenderAllHighlights: highlight.reRenderAllHighlights,
  removeAnnotation: drawing.removeAnnotation,
  clearAllAnnotations: drawing.clearAllAnnotations,
  loadAnnotations: drawing.loadAnnotations,
  setIsResizing
})

const toolbarConfig = ref<ToolbarConfig>({ ...defaultToolbarConfig, ...props.toolbarConfig })

const rendererConfig = ref(props.rendererConfig || {})
</script>

<style lang="scss">
@use './styles/index.scss';
</style>
