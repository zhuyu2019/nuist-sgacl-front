<template>
  <div class="simple-pdf-viewer" :data-text-layer-enabled="String(props.textLayer)">
    <div v-if="showToolbar" class="spv-toolbar">
      <div class="spv-toolbar-center">
        <ElSlider
          v-if="showZoom"
          v-model="scale"
          :min="0.5"
          :max="3"
          :step="0.05"
          class="spv-slider"
          @update:modelValue="handleSliderUpdate"
          @change="handleSliderChange"
        />
        <span v-if="showZoom" class="spv-scale-label">{{ Math.round(scale * 100) }}%</span>
        <span class="spv-page-label">{{ currentPage }} / {{ totalPages || '-' }}</span>
        <NuistIconButton v-if="showReset" icon="ri:refresh-line" @click="resetScale" />
        <NuistIconButton v-if="showDownload" icon="ri:download-2-line" @click="handleDownload" />
      </div>
    </div>
    <div
      class="spv-body"
    >
      <div v-if="loading" class="spv-loading">加载中...</div>
      <div
        ref="containerRef"
        class="spv-viewer-container"
        :class="{ 'is-right-dragging': isRightDragging }"
        @scroll="handleScroll"
        @wheel="handleWheel"
        @mousedown="startRightDrag"
        @contextmenu.prevent
      >
        <div ref="viewerRef" class="pdfViewer spv-pdf-viewer" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import '@/utils/pdfjs-compat'
import 'pdfjs-dist/web/pdf_viewer.css'
import * as pdfjs from 'pdfjs-dist'
import { EventBus, PDFLinkService, PDFViewer } from 'pdfjs-dist/web/pdf_viewer.mjs'
import { ElMessage } from 'element-plus'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import { getPdfjsAssetBaseUrl, resolveBackendUrl } from '@/utils/backend-url'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).href

interface Props {
  src: string
  showZoom?: boolean
  showReset?: boolean
  showDownload?: boolean
  initialPage?: number
  fontRenderMode?: 'font-face' | 'path'
  sourceMode?: 'url' | 'data'
  textLayer?: boolean
  detailCanvas?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showZoom: true,
  showReset: true,
  showDownload: true,
  initialPage: 1,
  fontRenderMode: 'font-face',
  sourceMode: 'url',
  textLayer: true,
  detailCanvas: true
})

const emit = defineEmits<{
  'page-change': [page: number]
}>()

const showToolbar = computed(() => props.showZoom || props.showReset || props.showDownload)

const containerRef = ref<HTMLDivElement>()
const viewerRef = ref<HTMLDivElement>()
const loading = ref(false)

const scale = ref(1)
const currentPage = ref(1)
const totalPages = ref(0)
let pdfDoc: pdfjs.PDFDocumentProxy | null = null
let pdfLoadingTask: pdfjs.PDFDocumentLoadingTask | null = null
let pdfViewer: PDFViewer | null = null
let loadGeneration = 0
const isRightDragging = ref(false)
let dragStartX = 0
let dragStartY = 0
let dragScrollLeft = 0
let dragScrollTop = 0
let textLayerObserver: MutationObserver | null = null

const SCALE_MIN = 0.5
const SCALE_MAX = 3
const PDFJS_ASSET_BASE_URL = getPdfjsAssetBaseUrl()

type PdfDocumentInitParameters = Parameters<typeof pdfjs.getDocument>[0] & {
  enableWebGPU?: boolean
}

const withCacheBuster = (url: string) => {
  if (/^(?:blob:|data:)/i.test(url)) return url
  const nextUrl = new URL(url, window.location.href)
  nextUrl.searchParams.set('_pdf_preview_t', String(Date.now()))
  return nextUrl.href
}

const fetchPdfData = async (src: string) => {
  const response = await fetch(withCacheBuster(resolveBackendUrl(src)), {
    cache: 'no-store',
    headers: {
      Accept: 'application/pdf,*/*'
    }
  })
  if (!response.ok) {
    throw new Error(`PDF 请求失败：HTTP ${response.status}`)
  }
  return new Uint8Array(await response.arrayBuffer())
}

const stopTextLayerGuard = () => {
  textLayerObserver?.disconnect()
  textLayerObserver = null
}

const removeTextLayers = () => {
  if (props.textLayer || !viewerRef.value) return 0
  const textLayers = viewerRef.value.querySelectorAll('.textLayer')
  textLayers.forEach((layer) => layer.remove())
  return textLayers.length
}

const startTextLayerGuard = () => {
  stopTextLayerGuard()
  if (props.textLayer || !viewerRef.value) return

  removeTextLayers()
  textLayerObserver = new MutationObserver(() => {
    removeTextLayers()
  })
  textLayerObserver.observe(viewerRef.value, {
    childList: true,
    subtree: true
  })
}

const cleanupPdfJs = () => {
  loadGeneration++
  stopTextLayerGuard()
  ;(pdfViewer as { setDocument: (document: pdfjs.PDFDocumentProxy | null) => void } | null)?.setDocument(
    null
  )
  pdfViewer = null
  if (pdfDoc) {
    const cleanupPromise = pdfDoc.cleanup?.()
    if (cleanupPromise?.catch) {
      cleanupPromise.catch(() => {})
    }
    pdfDoc = null
  }
  if (pdfLoadingTask) {
    const destroyPromise = pdfLoadingTask.destroy?.()
    if (destroyPromise?.catch) {
      destroyPromise.catch(() => {})
    }
    pdfLoadingTask = null
  }
  if (viewerRef.value) {
    viewerRef.value.innerHTML = ''
  }
  totalPages.value = 0
  currentPage.value = 1
}

interface ZoomAnchor {
  offsetX: number
  offsetY: number
  ratioX: number
  ratioY: number
}

const getZoomAnchor = (clientX?: number, clientY?: number): ZoomAnchor | null => {
  if (!containerRef.value) return null

  const rect = containerRef.value.getBoundingClientRect()
  const anchorX = clientX ?? rect.left + rect.width / 2
  const anchorY = clientY ?? rect.top + rect.height / 2
  const offsetX = anchorX - rect.left
  const offsetY = anchorY - rect.top

  return {
    offsetX,
    offsetY,
    ratioX: (containerRef.value.scrollLeft + offsetX) / scale.value,
    ratioY: (containerRef.value.scrollTop + offsetY) / scale.value
  }
}

const restoreZoomAnchor = (anchor: ZoomAnchor | null) => {
  if (!anchor || !containerRef.value) return

  containerRef.value.scrollLeft = Math.max(0, anchor.ratioX * scale.value - anchor.offsetX)
  containerRef.value.scrollTop = Math.max(0, anchor.ratioY * scale.value - anchor.offsetY)
}

const resetScale = () => {
  scale.value = 1
  updateViewerScale(getZoomAnchor())
}

const handleSliderUpdate = () => {
  updateViewerScale(getZoomAnchor())
}

const handleSliderChange = () => {
  updateViewerScale(getZoomAnchor())
}

const updateViewerScale = (anchor: ZoomAnchor | null = null) => {
  if (!pdfViewer || !pdfDoc) return
  pdfViewer.currentScale = scale.value
  pdfViewer.update()
  restoreZoomAnchor(anchor)
}

const resetScroll = () => {
  if (containerRef.value) {
    containerRef.value.scrollTop = 0
    containerRef.value.scrollLeft = 0
  }
}

const loadPdf = async () => {
  if (!props.src || !containerRef.value || !viewerRef.value) return
  cleanupPdfJs()
  const generation = loadGeneration
  loading.value = true
  currentPage.value = 1
  resetScroll()
  try {
    const documentParams: PdfDocumentInitParameters = {
      verbosity: 1,
      disableFontFace: props.fontRenderMode === 'path',
      useSystemFonts: props.fontRenderMode === 'path' ? false : undefined,
      enableXfa: true,
      cMapPacked: true,
      cMapUrl: `${PDFJS_ASSET_BASE_URL}cmaps/`,
      iccUrl: `${PDFJS_ASSET_BASE_URL}iccs/`,
      standardFontDataUrl: `${PDFJS_ASSET_BASE_URL}standard_fonts/`,
      wasmUrl: `${PDFJS_ASSET_BASE_URL}wasm/`,
      useWorkerFetch: false
    }
    if (props.sourceMode === 'data') {
      documentParams.data = await fetchPdfData(props.src)
      if (generation !== loadGeneration) return
    } else {
      documentParams.url = resolveBackendUrl(props.src)
    }
    const task = pdfjs.getDocument(documentParams)
    pdfLoadingTask = task
    const doc = await task.promise
    if (generation !== loadGeneration) {
      const destroyPromise = task.destroy?.()
      if (destroyPromise?.catch) {
        destroyPromise.catch(() => {})
      }
      return
    }
    pdfDoc = doc
    totalPages.value = pdfDoc.numPages
    viewerRef.value.innerHTML = ''
    resetScroll()
    startTextLayerGuard()

    const nextEventBus = new EventBus()
    const linkService = new PDFLinkService({
      eventBus: nextEventBus
    })
    const nextViewer = new PDFViewer({
      container: containerRef.value,
      viewer: viewerRef.value,
      eventBus: nextEventBus,
      linkService,
      textLayerMode: props.textLayer ? 1 : 0,
      enableDetailCanvas: props.detailCanvas,
      enableOptimizedPartialRendering: false,
      removePageBorders: true
    })
    linkService.setViewer(nextViewer)
    linkService.setDocument(doc)
    pdfViewer = nextViewer

    nextEventBus.on('pagesinit', () => {
      if (generation !== loadGeneration || pdfViewer !== nextViewer) return
      removeTextLayers()
      nextViewer.currentScale = scale.value
      if (props.initialPage > 1) {
        scrollToPage(props.initialPage)
      } else {
        currentPage.value = 1
        emit('page-change', 1)
      }
      nextTick(() => resetScroll())
    })

    nextEventBus.on('pagechanging', (event: { pageNumber?: number }) => {
      if (generation !== loadGeneration) return
      const nextPage = Math.max(1, event.pageNumber || 1)
      if (nextPage === currentPage.value) return
      currentPage.value = nextPage
      emit('page-change', nextPage)
    })

    nextEventBus.on('pagesloaded', (event: { pagesCount?: number }) => {
      if (generation !== loadGeneration) return
      totalPages.value = event.pagesCount || doc.numPages
      removeTextLayers()
    })

    nextEventBus.on('pagerendered', () => {
      if (generation !== loadGeneration) return
      removeTextLayers()
    })

    nextEventBus.on('textlayerrendered', () => {
      if (generation !== loadGeneration) return
      removeTextLayers()
    })

    nextViewer.setDocument(doc)
    await nextTick()
    if (generation !== loadGeneration) return
  } catch (e) {
    if (generation === loadGeneration) {
      console.error('PDF load error:', e)
    }
  } finally {
    if (generation === loadGeneration) {
      loading.value = false
    }
  }
}

function scrollToPage(page: number) {
  if (!pdfViewer || !totalPages.value) return
  const safePage = Math.min(Math.max(1, page || 1), totalPages.value)
  pdfViewer.currentPageNumber = safePage
  currentPage.value = safePage
  emit('page-change', safePage)
}

function handleScroll() {
  pdfViewer?.update()
}

function handleWheel(e: WheelEvent) {
  if (!e.ctrlKey) return

  e.preventDefault()
  const delta = Math.abs(e.deltaY)
  const scaleFactor = delta > 100 ? 0.2 : delta > 50 ? 0.1 : 0.05
  const nextScale =
    e.deltaY < 0
      ? Math.min(scale.value + scaleFactor, SCALE_MAX)
      : Math.max(scale.value - scaleFactor, SCALE_MIN)

  if (nextScale === scale.value) return

  window.getSelection()?.removeAllRanges()
  const anchor = getZoomAnchor(e.clientX, e.clientY)
  scale.value = Number(nextScale.toFixed(3))
  updateViewerScale(anchor)
}

function startRightDrag(e: MouseEvent) {
  if (e.button !== 2 || !containerRef.value) return

  e.preventDefault()
  window.getSelection()?.removeAllRanges()
  isRightDragging.value = true
  dragStartX = e.clientX
  dragStartY = e.clientY
  dragScrollLeft = containerRef.value.scrollLeft
  dragScrollTop = containerRef.value.scrollTop
  document.addEventListener('mousemove', handleRightDragMove)
  document.addEventListener('mouseup', stopRightDrag)
}

function handleRightDragMove(e: MouseEvent) {
  if (!isRightDragging.value || !containerRef.value) return

  e.preventDefault()
  const walkX = (e.clientX - dragStartX) * 2
  const walkY = (e.clientY - dragStartY) * 2
  containerRef.value.scrollLeft = dragScrollLeft - walkX
  containerRef.value.scrollTop = dragScrollTop - walkY
}

function stopRightDrag() {
  if (!isRightDragging.value) return

  isRightDragging.value = false
  document.removeEventListener('mousemove', handleRightDragMove)
  document.removeEventListener('mouseup', stopRightDrag)
}

/** 下载 PDF（优先走 Electron 下载窗口） */
const handleDownload = async () => {
  try {
    const fileName = props.src.split('/').pop()?.split('?')[0] || 'document.pdf'

    // Electron 环境：走下载窗口
    if (window.api?.openDownloadWindow) {
      // 构建完整 URL（src 可能是相对路径）
      window.api.openDownloadWindow(resolveBackendUrl(props.src), fileName)
      return
    }

    // 浏览器回退：直接下载
    const response = await fetch(props.src)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  } catch {
    ElMessage.error('下载失败')
  }
}

watch(
  () => [props.src, props.fontRenderMode, props.sourceMode, props.textLayer],
  () => {
    loadPdf()
  }
)

onMounted(() => {
  loadPdf()
})

onBeforeUnmount(() => {
  stopRightDrag()
  cleanupPdfJs()
})
</script>

<style scoped lang="scss">
.simple-pdf-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #e8e8e8;
  border-radius: 6px;
  overflow: hidden;
}

.spv-toolbar {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 12px;
  background: #fff;
  border-bottom: 1px solid var(--el-border-color-light);
  flex-shrink: 0;
}

.spv-toolbar-center {
  display: flex;
  align-items: center;
  gap: 8px;
}

.spv-slider {
  width: 180px;
}

.spv-body {
  flex: 1;
  position: relative;
  overflow: hidden;
}

.spv-viewer-container {
  --page-margin: 0 auto 12px;
  --page-border: none;
  --pdfViewer-padding-bottom: 16px;
  --viewer-container-height: 100%;
  --spreadHorizontalWrapped-margin-LR: 0;
  --loading-icon-delay: 400ms;

  position: absolute;
  inset: 0;
  padding: 16px;
  box-sizing: border-box;
  overflow: auto;
  cursor: grab;

  &.is-right-dragging {
    cursor: grabbing;
    user-select: none;
  }
}

.spv-pdf-viewer {
  min-width: 100%;
}

:deep(.spv-pdf-viewer .page) {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

:deep(.spv-pdf-viewer .textLayer :is(span, br)) {
  color: transparent !important;
  -webkit-text-fill-color: transparent !important;
  text-shadow: none !important;
}

.spv-scale-label {
  font-size: 12px;
  color: var(--nuist-gray-500);
  white-space: nowrap;
  min-width: 36px;
  text-align: center;
}

.spv-page-label {
  min-width: 56px;
  font-size: 12px;
  color: var(--nuist-gray-500);
  text-align: center;
  white-space: nowrap;
}

.spv-loading {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(232, 232, 232, 0.88);
  color: var(--el-text-color-secondary);
  font-size: 14px;
}

.spv-viewer-container {
  scrollbar-width: thin;
  scrollbar-color: rgba(144, 147, 153, 0.25) transparent;
}

.spv-viewer-container::-webkit-scrollbar {
  width: 5px;
  height: 5px;
}

.spv-viewer-container::-webkit-scrollbar-thumb {
  background: rgba(144, 147, 153, 0.25);
  border-radius: 3px;
}

.spv-viewer-container::-webkit-scrollbar-thumb:hover {
  background: rgba(144, 147, 153, 0.45);
}

.spv-viewer-container::-webkit-scrollbar-track {
  background: transparent;
}
</style>
