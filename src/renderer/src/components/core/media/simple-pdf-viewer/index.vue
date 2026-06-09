<template>
  <div class="simple-pdf-viewer">
    <div v-if="showToolbar" class="spv-toolbar">
      <div class="spv-toolbar-center">
        <ElSlider
          v-if="showZoom"
          v-model="scale"
          :min="0.5"
          :max="3"
          :step="0.05"
          class="spv-slider"
          @update:modelValue="quickScale"
          @change="fullRender"
        />
        <span v-if="showZoom" class="spv-scale-label">{{ Math.round(scale * 100) }}%</span>
        <span class="spv-page-label">{{ currentPage }} / {{ totalPages || '-' }}</span>
        <NuistIconButton v-if="showReset" icon="ri:refresh-line" @click="resetScale" />
        <NuistIconButton v-if="showDownload" icon="ri:download-2-line" @click="handleDownload" />
      </div>
    </div>
    <div ref="bodyRef" class="spv-body" @scroll="handleScroll">
      <div v-if="loading" class="spv-loading">加载中...</div>
      <div ref="containerRef" class="spv-pages" />
    </div>
  </div>
</template>

<script setup lang="ts">
import '@/utils/pdfjs-compat'
import * as pdfjs from 'pdfjs-dist'
import { ElMessage } from 'element-plus'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'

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
}

const props = withDefaults(defineProps<Props>(), {
  showZoom: true,
  showReset: true,
  showDownload: true,
  initialPage: 1
})

const emit = defineEmits<{
  'page-change': [page: number]
}>()

const showToolbar = computed(() => props.showZoom || props.showReset || props.showDownload)

const bodyRef = ref<HTMLElement>()
const containerRef = ref<HTMLElement>()
const loading = ref(false)

const scale = ref(1)
const currentPage = ref(1)
const totalPages = ref(0)
let pdfDoc: any = null
let renderTasks: Map<number, any> = new Map()
let scrollEmitTimer: number | null = null

const resetScale = () => {
  scale.value = 1
  fullRender()
}

const quickScale = () => {
  if (!containerRef.value) return
  const placeholders = containerRef.value.querySelectorAll('.spv-placeholder')
  placeholders.forEach((el) => {
    const ph = el as HTMLElement
    ph.style.width = `${Math.round(810 * scale.value)}px`
    ph.style.height = `${Math.round(1144 * scale.value)}px`
  })
  const canvases = containerRef.value.querySelectorAll('canvas')
  canvases.forEach((cv) => {
    const origW = parseInt(cv.dataset.origW || '0')
    const origH = parseInt(cv.dataset.origH || '0')
    if (origW && origH) {
      cv.style.width = `${Math.round(origW * scale.value)}px`
      cv.style.height = `${Math.round(origH * scale.value)}px`
    }
  })
}

const fullRender = async () => {
  if (!containerRef.value || !pdfDoc) return
  renderTasks.forEach((t) => t?.cancel?.())
  renderTasks.clear()

  const canvases = containerRef.value.querySelectorAll('canvas')
  for (let i = 0; i < canvases.length; i++) {
    const pageNum = i + 1
    const page = await pdfDoc.getPage(pageNum)
    const canvas = canvases[i] as HTMLCanvasElement
    await renderCanvas(canvas, page)
  }
}

const renderCanvas = async (canvas: HTMLCanvasElement, page: any) => {
  const context = canvas.getContext('2d')
  if (!context) return

  const viewport = page.getViewport({ scale: scale.value })
  const w = Math.round(viewport.width)
  const h = Math.round(viewport.height)
  canvas.width = w
  canvas.height = h
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`
  canvas.dataset.origW = String(w)
  canvas.dataset.origH = String(h)
  viewport.width = w
  viewport.height = h

  const task = page.render({ canvasContext: context, viewport })
  renderTasks.set(page.pageNumber, task)
  await task.promise
  renderTasks.delete(page.pageNumber)
}

const loadPdf = async () => {
  if (!props.src || !containerRef.value) return
  loading.value = true
  currentPage.value = 1
  if (bodyRef.value) {
    bodyRef.value.scrollTop = 0
    bodyRef.value.scrollLeft = 0
  }
  try {
    pdfDoc = await pdfjs.getDocument({ url: props.src, verbosity: 1 }).promise
    totalPages.value = pdfDoc.numPages
    containerRef.value.innerHTML = ''
    if (bodyRef.value) {
      bodyRef.value.scrollTop = 0
      bodyRef.value.scrollLeft = 0
    }
    const pages: Promise<void>[] = []
    for (let n = 1; n <= pdfDoc.numPages; n++) {
      pages.push(addPage(n))
    }
    await Promise.all(pages)
    await nextTick()
    if (props.initialPage > 1) {
      scrollToPage(props.initialPage)
    } else {
      currentPage.value = 1
      emit('page-change', 1)
    }
  } catch (e) {
    console.error('PDF load error:', e)
  } finally {
    loading.value = false
  }
}

function scrollToPage(page: number) {
  if (!bodyRef.value || !containerRef.value || !totalPages.value) return
  const safePage = Math.min(Math.max(1, page || 1), totalPages.value)
  const target = containerRef.value.querySelector(`[data-page="${safePage}"]`) as HTMLElement | null
  if (!target) return
  bodyRef.value.scrollTop = target.offsetTop - 12
  currentPage.value = safePage
  emit('page-change', safePage)
}

function handleScroll() {
  if (!bodyRef.value || !containerRef.value) return
  const wrappers = Array.from(containerRef.value.querySelectorAll('.spv-page-wrap')) as HTMLElement[]
  if (!wrappers.length) return

  const scrollTop = bodyRef.value.scrollTop
  let nearestPage = currentPage.value
  let nearestDistance = Number.POSITIVE_INFINITY
  for (const wrapper of wrappers) {
    const page = Number(wrapper.dataset.page || 1)
    const distance = Math.abs(wrapper.offsetTop - scrollTop - 12)
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestPage = page
    }
  }

  if (nearestPage !== currentPage.value) {
    currentPage.value = nearestPage
    if (scrollEmitTimer) window.clearTimeout(scrollEmitTimer)
    scrollEmitTimer = window.setTimeout(() => {
      emit('page-change', nearestPage)
    }, 120)
  }
}

const addPage = async (pageNum: number) => {
  if (!containerRef.value || !pdfDoc) return
  const page = await pdfDoc.getPage(pageNum)
  const viewport = page.getViewport({ scale: scale.value })
  const pw = Math.round(viewport.width)
  const ph = Math.round(viewport.height)

  const wrapper = document.createElement('div')
  wrapper.className = 'spv-page-wrap'
  wrapper.setAttribute('data-page', String(pageNum))

  const placeholder = document.createElement('div')
  placeholder.className = 'spv-placeholder'
  placeholder.style.width = `${pw}px`
  placeholder.style.height = `${ph}px`
  wrapper.appendChild(placeholder)
  containerRef.value.appendChild(wrapper)

  const canvas = document.createElement('canvas')
  canvas.className = 'spv-canvas'
  canvas.style.width = `${pw}px`
  canvas.style.height = `${ph}px`
  wrapper.replaceChild(canvas, placeholder)
  await renderCanvas(canvas, page)
}

/** 下载 PDF（优先走 Electron 下载窗口） */
const handleDownload = async () => {
  try {
    const fileName = props.src.split('/').pop()?.split('?')[0] || 'document.pdf'

    // Electron 环境：走下载窗口
    if (window.api?.openDownloadWindow) {
      // 构建完整 URL（src 可能是相对路径）
      const baseUrl = import.meta.env.VITE_API_PROXY_URL || import.meta.env.VITE_API_URL || 'http://localhost:8090'
      const fullUrl = props.src.startsWith('http') ? props.src : `${baseUrl}${props.src}`
      window.api.openDownloadWindow(fullUrl, fileName)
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
  () => props.src,
  () => {
    loadPdf()
  }
)
onMounted(() => {
  loadPdf()
})

onBeforeUnmount(() => {
  renderTasks.forEach((t) => t?.cancel?.())
  renderTasks.clear()
  if (scrollEmitTimer) window.clearTimeout(scrollEmitTimer)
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
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.spv-pages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 100%;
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

.spv-page-wrap {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  border-radius: 4px;
  overflow: hidden;
}

.spv-canvas {
  display: block;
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

/* 滚动条样式 */
.spv-body {
  scrollbar-width: thin;
  scrollbar-color: rgba(144, 147, 153, 0.25) transparent;
}

.spv-body::-webkit-scrollbar {
  width: 5px;
  height: 5px;
}

.spv-body::-webkit-scrollbar-thumb {
  background: rgba(144, 147, 153, 0.25);
  border-radius: 3px;
}

.spv-body::-webkit-scrollbar-thumb:hover {
  background: rgba(144, 147, 153, 0.45);
}

.spv-body::-webkit-scrollbar-track {
  background: transparent;
}
</style>
