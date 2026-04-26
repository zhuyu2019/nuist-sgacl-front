<template>
  <div
    v-if="toolbarConfig.isShowPdfToolBar"
    class="pdf-controls-container overflow-x-auto p-4 z-20 flex justify-center absolute top-0 left-0 right-0 bg-transparent pointer-events-none"
  >
    <div
      class="pdf-controls bg-white nuist-card-xs shadow-md p-1.5 flex justify-center items-center w-auto min-w-max pointer-events-auto"
    >
      <div class="view-controls flex items-center space-x-2">
        <el-tooltip content="拖拽模式" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton
            icon="ri:hand"
            :class="{ 'bg-blue-50 text-blue-600': cursorMode === 'pan' }"
            @click="setPanMode"
          />
        </el-tooltip>
        <el-tooltip content="选择模式" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton
            icon="ri:cursor-line"
            :class="{ 'bg-blue-50 text-blue-600': cursorMode === 'select' }"
            @click="setSelectMode"
          />
        </el-tooltip>
        <el-divider direction="vertical" class="mx-2" />

        <div v-if="toolbarConfig.isShowZoomControls" class="flex items-center space-x-2">
          <el-tooltip content="缩小" placement="bottom" effect="light" :show-after="500">
            <NuistIconButton
              icon="ri:zoom-out-line"
              @click="zoomOut"
              :class="{ 'opacity-50 cursor-not-allowed': currentScale <= 0.5 }"
              :disabled="currentScale <= 0.5"
            >
            </NuistIconButton>
          </el-tooltip>
          <el-input-number
            v-model="scaleValue"
            :min="0.5"
            :max="3"
            :step="0.1"
            :precision="1"
            size="small"
            class="w-24"
            @change="onScaleChange"
          />
          <el-tooltip content="放大" placement="bottom" effect="light" :show-after="500">
            <NuistIconButton
              icon="ri:zoom-in-line"
              @click="zoomIn"
              :class="{ 'opacity-50 cursor-not-allowed': currentScale >= 3 }"
              :disabled="currentScale >= 3"
            >
            </NuistIconButton>
          </el-tooltip>
          <el-tooltip content="重置缩放" placement="bottom" effect="light" :show-after="500">
            <NuistIconButton icon="ri:refresh-line" @click="resetScale"></NuistIconButton>
          </el-tooltip>
        </div>
        <el-divider direction="vertical" class="mx-2" />

        <el-tooltip content="目录" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton icon="ri:menu-line" @click="toggleSidebarPanel"></NuistIconButton>
        </el-tooltip>

        <div class="page-info flex items-center text-sm text-gray-600 ml-4">
          <el-input-number
            v-if="totalPages > 0"
            v-model="jumpToPageValue"
            :min="1"
            :max="totalPages"
            :step="1"
            size="small"
            class="w-20 mr-2"
            @change="onPageJump"
          />
          <span v-if="totalPages > 0">/ {{ totalPages }}</span>
        </div>

        <el-divider direction="vertical" class="mx-2" />

        <el-tooltip content="下载 PDF" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton icon="ri:download-line" @click="downloadPdf"></NuistIconButton>
        </el-tooltip>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ToolbarConfig } from '../types'
import { usePdfViewer } from '../composables/usePdfViewer'
import { usePdfControls } from '../composables/usePdfControls'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import { onMounted, onUnmounted } from 'vue'

interface Props {
  toolbarConfig: ToolbarConfig
  pdfFileUrl?: string
}

const props = defineProps<Props>()

const {
  currentScale,
  totalPages,
  jumpToPage: jumpToPageRef,
  cursorMode,
  setCurrentScale,
  setJumpToPage
} = usePdfViewer()

const { handleScaleChange, jumpToPage, zoomIn, zoomOut, resetScale, setPanMode, setSelectMode } =
  usePdfControls()

const downloadPdf = () => {
  if (!props.pdfFileUrl) {
    ElMessage.warning('PDF 文件未加载')
    return
  }

  const link = document.createElement('a')
  link.href = props.pdfFileUrl
  link.download = `document-${Date.now()}.pdf`
  link.target = '_blank'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  ElMessage.success('PDF 下载已开始')
}

const scaleValue = computed({
  get: () => currentScale.value,
  set: (val) => setCurrentScale(val)
})

const jumpToPageValue = computed({
  get: () => jumpToPageRef.value,
  set: (val) => setJumpToPage(val)
})

const onScaleChange = () => {
  handleScaleChange()
}

const onPageJump = () => {
  jumpToPage()
}

const emit = defineEmits<{
  (e: 'toggleSidebarPanel'): void
}>()
const toggleSidebarPanel = () => {
  emit('toggleSidebarPanel')
}

const handleKeyDown = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
    return
  }

  if (e.key === 'Tab') {
    e.preventDefault()
    if (e.shiftKey) {
      if (cursorMode.value === 'select') {
        setPanMode()
      } else {
        setSelectMode()
      }
    } else {
      if (cursorMode.value === 'pan') {
        setSelectMode()
      } else {
        setPanMode()
      }
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown)
})
</script>

<style scoped lang="scss">
:deep(.nuist-icon-button) {
  margin: 0 2px;
}

:deep(.pdf-viewer-wrapper),
:deep(.pdf-viewer-wrapper:focus),
:deep(.pdf-viewer-wrapper:focus-visible) {
  outline: none !important;
}

:deep(.pdf-page),
:deep(canvas),
:deep(.textLayer) {
  outline: none !important;
}
</style>
