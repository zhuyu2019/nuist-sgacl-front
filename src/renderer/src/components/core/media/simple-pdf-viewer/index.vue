<template>
  <div class="simple-pdf-viewer">
    <div class="spv-toolbar">
      <ElSlider
        v-model="scale"
        :min="0.5"
        :max="3"
        :step="0.05"
        class="spv-slider"
        @update:modelValue="quickScale"
        @change="fullRender"
      />
      <span class="spv-scale-label">{{ Math.round(scale * 100) }}%</span>
      <ElButton size="small" text @click="resetScale">重置</ElButton>
    </div>
    <div class="spv-body">
      <div v-if="loading" class="spv-loading">加载中...</div>
      <div ref="containerRef" class="spv-pages" />
    </div>
  </div>
</template>

<script setup lang="ts">
import * as pdfjs from 'pdfjs-dist'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).href

const props = defineProps<{ src: string }>()

const containerRef = ref<HTMLElement>()
const loading = ref(false)

const scale = ref(1)
let pdfDoc: any = null
let renderTasks: Map<number, any> = new Map()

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
  try {
    pdfDoc = await pdfjs.getDocument({ url: props.src, verbosity: 1 }).promise
    containerRef.value.innerHTML = ''
    const pages: Promise<void>[] = []
    for (let n = 1; n <= pdfDoc.numPages; n++) {
      pages.push(addPage(n))
    }
    await Promise.all(pages)
  } catch (e) {
    console.error('PDF load error:', e)
  } finally {
    loading.value = false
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

watch(
  () => props.src,
  () => {
    loadPdf()
  }
)
onMounted(() => {
  loadPdf()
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
  gap: 8px;
  padding: 6px 12px;
  background: #fff;
  border-bottom: 1px solid var(--el-border-color-light);
  flex-shrink: 0;

  .spv-slider {
    width: 180px;
  }
}

.spv-scale-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
  min-width: 36px;
  text-align: center;
}

.spv-body {
  flex: 1;
  overflow: auto;
  padding: 12px;
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
  transition: scrollbar-color 0.3s ease;

  &::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 4px;
    transition: background 0.3s ease;
  }

  &:hover {
    scrollbar-color: var(--nuist-gray-400) transparent;

    &::-webkit-scrollbar-thumb {
      background: var(--nuist-gray-400);

      &:hover {
        background: var(--nuist-gray-500);
      }
    }
  }
}

.spv-loading {
  text-align: center;
  padding: 60px 0;
  color: #999;
  font-size: 14px;
}

.spv-pages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.spv-page-wrap {
  line-height: 0;

  .spv-canvas {
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    background: #fff;
  }
}

.spv-placeholder {
  background: #f0f0f0;
  margin: 0 auto;
}
</style>
