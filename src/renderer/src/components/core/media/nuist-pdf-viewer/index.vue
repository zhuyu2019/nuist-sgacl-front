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
          :eraser-mode="eraserMode"
          @tool-change="handleDrawingToolChange"
          @update:pen-width="drawing.setPenWidth($event)"
          @update:pen-color="drawing.setColor($event)"
          @update:eraser-mode="handleEraserModeChange"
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
import request from '@/utils/http'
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
  cursorMode,
  drawingTool,
  setDrawingTool,
  setPanMode,
  setSelectMode
} = usePdfViewer()
const { loadPdfFromUrl, loadPdfFromData, cleanupVirtualScroll } = usePdfRender()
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
const eraserMode = ref<'slide' | 'box'>('slide')

watch(annotationCollapsed, (val) => {
  if (!val && usePdfViewer().pdfDocument.value) {
    const { setPanMode } = usePdfControls()
    setPanMode()
  }
})

const annotationDialogVisible = ref(false)
const selectedAnnotation = ref<Annotation | null>(null)

events.on('text:highlight', ({ text: _text, pageNumber }) => {
  const type =
    drawingTool.value === 'underline' || drawingTool.value === 'squiggly'
      ? drawingTool.value
      : 'highlight'
  const ann = highlight.addHighlight(pageNumber, currentColor.value, type)
  if (ann && props.paperId) {
    annotationApi.addAnnotation({
      id: ann.id,
      pageNumber: ann.pageNumber,
      type: ann.type,
      color: ann.color,
      opacity: 0.4,
      data: { rects: ann.rects },
      text: ann.text,
      createdAt: new Date().toISOString()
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
  const isDrawingTool = tool !== 'select'
  drawing.setPointerEvents(isDrawingTool)
  if (isDrawingTool) {
    setPanMode()
  }
}

const handleEraserModeChange = (mode: 'slide' | 'box') => {
  eraserMode.value = mode
  drawing.setEraserMode(mode)
}

const handleAnnotationDelete = (id: string) => {
  highlight.removeHighlight(id)
  // 查找批注对象（removeAnnotation 现在需要完整对象）
  const ann = drawing.annotations.value.find(a => a.id === id)
  if (ann) {
    drawing.removeAnnotation(ann)
  } else {
    // 降级：直接用 ID 构造最小对象
    drawing.removeAnnotation({ id } as Annotation)
  }
  // 本地删除，保存时统一提交
  annotationDialogVisible.value = false
}

const handleAnnotationUpdate = (id: string, data: Partial<Annotation>) => {
  // 本地更新，保存时统一提交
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

  if (cmd === 'export-annotated') {
    if (!props.paperId) return
    const title = (props.paperTitle || 'document').replace(/\s+/g, '-')
    request.get<{ url: string; name: string }>({
      url: `/api/paper/${props.paperId}/annotations/export-annotated-pdf`
    }).then((res) => {
      const data = (res as any)?.data ?? res
      const baseUrl = import.meta.env.VITE_API_PROXY_URL || window.location.origin
      window.api?.openDownloadWindow(`${baseUrl}${data.url}`, data.name || `${title}-annotated.pdf`)
    }).catch(() => {
      console.error('导出PDF失败')
    })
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

const isEditableTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('input, textarea, [contenteditable="true"]'))
}

const handleKeyDown = (e: KeyboardEvent) => {
  if (isEditableTarget(e.target)) return

  // Ctrl+S 保存批注（传入 drawing.annotations 作为数据源）
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    annotationApi.saveAll(drawing.annotations.value)
    return
  }

  if (e.ctrlKey || e.metaKey || e.altKey) return

  if (e.key === 'Tab') {
    e.preventDefault()
    if (cursorMode.value === 'pan') {
      setSelectMode()
    } else {
      setPanMode()
    }
  }
}

const handleBeforeUnload = () => {
  // 关闭窗口前保存（传入 drawing.annotations + highlight 合并数据）
  const allAnnotations = [...drawing.annotations.value]
  annotationApi.saveAll(allAnnotations)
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
      highlight.loadHighlights(annotationApi.annotations.value)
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
        highlight.loadHighlights(annotationApi.annotations.value)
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
  highlight.initZoomListener()

  window.addEventListener('beforeunload', handleBeforeUnload)
})

onUnmounted(() => {
  handleBeforeUnload()
  cleanupVirtualScroll()
  document.removeEventListener('keydown', handleKeyDown, true)
  window.removeEventListener('beforeunload', handleBeforeUnload)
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
