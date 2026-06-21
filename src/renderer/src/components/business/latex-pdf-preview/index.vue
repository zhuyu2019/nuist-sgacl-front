<template>
  <div class="latex-pdf-preview">
    <!-- 工具栏（仅当 PDF 加载后显示） -->
    <div v-if="compileStatus === 'success' && totalPages > 0" class="pdf-toolbar">
      <div class="toolbar-left">
        <el-select
          v-model="currentScale"
          size="small"
          style="width: 90px"
          @change="handleScaleChange"
        >
          <el-option
            v-for="z in ZOOM_LEVELS"
            :key="z"
            :label="Math.round(z * 100) + '%'"
            :value="z"
          />
        </el-select>
      </div>
      <div class="toolbar-right">
        <el-button size="small" :disabled="currentPage <= 1" @click="prevPage">
          <el-icon><ArrowLeft /></el-icon>
        </el-button>
        <div class="page-input-wrapper">
          <el-input-number
            v-model="currentPage"
            :min="1"
            :max="totalPages"
            size="small"
            controls-position="right"
          />
          <span class="page-separator">/</span>
          <span class="page-total">{{ totalPages }}</span>
        </div>
        <el-button size="small" :disabled="currentPage >= totalPages" @click="nextPage">
          <el-icon><ArrowRight /></el-icon>
        </el-button>
      </div>
    </div>

    <!-- 内容区域 -->
    <div class="pdf-content">
      <!-- 空闲状态 -->
      <div v-if="compileStatus === 'idle'" class="state-placeholder">
        <svg
          class="placeholder-icon"
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
        <p class="placeholder-text">编译后可预览PDF</p>
      </div>

      <!-- 编译中 -->
      <div v-else-if="compileStatus === 'compiling'" class="state-compiling">
        <el-icon class="loading-spinner" :size="40"><Loading /></el-icon>
        <p class="compiling-text">正在编译…</p>
      </div>

      <!-- 编译错误 -->
      <div v-else-if="compileStatus === 'error'" class="state-error">
        <div class="error-header">
          <el-icon :size="18" color="#f56c6c"><WarningFilled /></el-icon>
          <span>编译出错</span>
        </div>
        <pre class="error-log">{{ compileLog || '未知错误' }}</pre>
      </div>

      <!-- 编译成功 -->
      <div v-else-if="compileStatus === 'success'" class="state-success">
        <canvas v-show="!isLoadingPdf" ref="pdfCanvasRef" class="pdf-canvas" />
        <div v-if="isLoadingPdf" class="loading-overlay">
          <el-icon class="loading-spinner" :size="32"><Loading /></el-icon>
        </div>
        <div v-if="!pdfDocument && !isLoadingPdf" class="state-placeholder">
          <p class="placeholder-text">无可用的PDF数据</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import '@/utils/pdfjs-compat'
import '@/assets/styles/pdf-latex-fonts.scss'
import { ref, watch, nextTick, onUnmounted } from 'vue'
import { ArrowLeft, ArrowRight, Loading, WarningFilled } from '@element-plus/icons-vue'
import axios from 'axios'
import * as pdfjsLib from 'pdfjs-dist'

// 设置 PDF.js Worker 路径
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).href

// ── Props ──
const props = defineProps<{
  pdfBlob?: Blob | null
  pdfUrl?: string | null
  compileStatus: 'idle' | 'compiling' | 'success' | 'error'
  compileLog: string | null
}>()

// ── 常量 ──
const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5]

// API 基础 URL（用于拼接 PDF 相对路径）

// ── 状态 ──
const pdfCanvasRef = ref<HTMLCanvasElement | null>(null)
const currentPage = ref(1)
const totalPages = ref(0)
const currentScale = ref(1)
const isLoadingPdf = ref(false)

let pdfDocument: pdfjsLib.PDFDocumentProxy | null = null
let pdfLoadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null
let currentRenderTask: pdfjsLib.RenderTask | null = null
let loadGeneration = 0
let renderGeneration = 0

// ── PDF 加载 ──
async function loadPdf(blob: Blob): Promise<void> {
  const generation = ++loadGeneration
  isLoadingPdf.value = true
  cleanup(false)

  try {
    const arrayBuffer = await blob.arrayBuffer()
    if (generation !== loadGeneration) return
    const uint8Array = new Uint8Array(arrayBuffer)

    const task = pdfjsLib.getDocument({
      data: uint8Array,
      disableFontFace: true,
      useSystemFonts: false
    })
    pdfLoadingTask = task
    const doc = await task.promise
    if (generation !== loadGeneration) {
      task.destroy().catch(() => {})
      return
    }
    pdfDocument = doc
    totalPages.value = doc.numPages
    currentPage.value = 1

    await nextTick()
    if (generation !== loadGeneration) return
    await renderPage(currentPage.value)
  } catch (err) {
    if (generation === loadGeneration) {
      console.error('[LatexPdfPreview] Failed to load PDF:', err)
    }
  } finally {
    if (generation === loadGeneration) {
      isLoadingPdf.value = false
    }
  }
}

// ── 页面渲染 ──
async function renderPage(pageNum: number): Promise<void> {
  if (!pdfDocument || !pdfCanvasRef.value) return
  const generation = loadGeneration
  const renderRun = ++renderGeneration

  // 取消进行中的渲染任务
  if (currentRenderTask) {
    try {
      currentRenderTask.cancel()
    } catch {
      // 忽略取消错误
    }
    currentRenderTask = null
  }

  const page = await pdfDocument.getPage(pageNum)
  if (generation !== loadGeneration || renderRun !== renderGeneration) return
  const viewport = page.getViewport({ scale: currentScale.value })

  const nextCanvas = document.createElement('canvas')
  nextCanvas.className = pdfCanvasRef.value.className
  pdfCanvasRef.value.replaceWith(nextCanvas)
  pdfCanvasRef.value = nextCanvas

  const canvas = nextCanvas
  const cssW = Math.round(viewport.width)
  const cssH = Math.round(viewport.height)
  const outputScale = Math.max(1, window.devicePixelRatio || 1)
  canvas.width = Math.round(cssW * outputScale)
  canvas.height = Math.round(cssH * outputScale)
  canvas.style.width = `${cssW}px`
  canvas.style.height = `${cssH}px`

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const renderTask = page.render({
    canvas,
    canvasContext: ctx,
    viewport,
    transform: outputScale === 1 ? undefined : [outputScale, 0, 0, outputScale, 0, 0]
  })
  currentRenderTask = renderTask

  try {
    await renderTask.promise
    if (generation !== loadGeneration || renderRun !== renderGeneration) return
  } catch (err: any) {
    if (err?.name === 'RenderingCancelledException') return
    throw err
  } finally {
    if (currentRenderTask === renderTask) {
      currentRenderTask = null
    }
  }
}

// ── 清理 ──
function cleanup(invalidateLoad = true): void {
  if (invalidateLoad) {
    loadGeneration++
  }
  renderGeneration++
  if (currentRenderTask) {
    try {
      currentRenderTask.cancel()
    } catch {
      // 忽略取消错误
    }
    currentRenderTask = null
  }
  if (pdfLoadingTask) {
    pdfLoadingTask.destroy().catch(() => {})
    pdfLoadingTask = null
  } else if (pdfDocument) {
    pdfDocument.cleanup().catch(() => {})
  }
  if (pdfDocument) {
    pdfDocument = null
  }
  totalPages.value = 0
  currentPage.value = 1
}

// ── 页面导航 ──
function prevPage(): void {
  if (currentPage.value > 1) {
    currentPage.value--
  }
}

function nextPage(): void {
  if (currentPage.value < totalPages.value) {
    currentPage.value++
  }
}

function handleScaleChange(val: number): void {
  currentScale.value = val
}

// ── 监听器 ──
watch(
  () => [props.pdfBlob, props.pdfUrl, props.compileStatus] as const,
  async ([blob, url, status]) => {
    if (status === 'success' && blob) {
      await nextTick()
      await loadPdf(blob)
    } else if (status === 'success' && url) {
      await nextTick()
      try {
        // 使用 axios 请求 PDF（走 Vite 代理 / 统一 baseURL），避免 Electron 中 fetch 相对路径问题
        const resp = await axios.get<Blob>(url, { responseType: 'blob' })
        await loadPdf(resp.data)
      } catch (err) {
        console.error('[LatexPdfPreview] Failed to fetch PDF:', err)
      }
    } else if (status !== 'success') {
      cleanup()
    }
  },
  { immediate: true }
)

// 当前页或缩放比例变化时重新渲染
watch([currentPage, currentScale], () => {
  if (pdfDocument) {
    nextTick().then(() => renderPage(currentPage.value))
  }
})

// ── 生命周期 ──
onUnmounted(() => {
  cleanup()
})
</script>

<style scoped>
.latex-pdf-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--el-bg-color-page, #f5f7fa);
  border-left: 1px solid var(--el-border-color-lighter, #e4e7ed);
}

/* ── 工具栏 ── */
.pdf-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  border-bottom: 1px solid var(--el-border-color-lighter, #e4e7ed);
  background-color: var(--el-bg-color, #fff);
  flex-shrink: 0;
  gap: 8px;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.page-input-wrapper {
  display: flex;
  align-items: center;
  gap: 4px;
}

.page-input-wrapper :deep(.el-input-number--small) {
  width: 72px;
}

.page-input-wrapper :deep(.el-input-number--small .el-input__inner) {
  text-align: center;
}

.page-separator {
  color: var(--el-text-color-secondary, #909399);
  font-size: 13px;
}

.page-total {
  color: var(--el-text-color-secondary, #909399);
  font-size: 13px;
  white-space: nowrap;
}

/* ── 内容区域 ── */
.pdf-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
  position: relative;
}

/* ── 空闲/占位状态 ── */
.state-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--el-text-color-placeholder, #c0c4cc);
  user-select: none;
}

.placeholder-icon {
  opacity: 0.4;
}

.placeholder-text {
  margin: 0;
  font-size: 14px;
}

/* ── 编译中 ── */
.state-compiling {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  color: var(--el-text-color-secondary, #909399);
}

.compiling-text {
  margin: 0;
  font-size: 14px;
}

/* ── 加载动画 ── */
.loading-spinner {
  animation: rotating 1.4s linear infinite;
}

@keyframes rotating {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

/* ── 错误状态 ── */
.state-error {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 16px;
  box-sizing: border-box;
  overflow: hidden;
}

.error-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-color-danger, #f56c6c);
  margin-bottom: 8px;
  flex-shrink: 0;
}

.error-log {
  flex: 1;
  margin: 0;
  padding: 12px;
  background-color: var(--el-color-danger-light-9, #fef0f0);
  border: 1px solid var(--el-color-danger-light-7, #fbc4c4);
  border-radius: 4px;
  font-size: 12px;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  line-height: 1.6;
  color: var(--el-text-color-primary, #303133);
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
}

/* ── 成功状态 ── */
.state-success {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.pdf-canvas {
  display: block;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  background-color: #fff;
}

.loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--el-bg-color-page, #f5f7fa);
  color: var(--el-text-color-secondary, #909399);
}
</style>
