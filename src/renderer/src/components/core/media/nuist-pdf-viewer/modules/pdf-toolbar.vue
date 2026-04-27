<template>
  <div
    v-if="toolbarConfig.isShowPdfToolBar"
    class="pdf-controls-container overflow-x-auto p-4 z-20 flex justify-center absolute top-0 left-0 right-0 bg-transparent pointer-events-none"
  >
    <div
      class="pdf-controls bg-[var(--default-box-color)] nuist-card-xs shadow-md p-1.5 flex justify-center items-center w-auto min-w-max pointer-events-auto"
    >
      <div class="view-controls flex items-center space-x-2">
        <el-tooltip content="拖拽模式" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton
            icon="ri:hand"
            :class="cursorMode === 'pan' ? 'is-active' : ''"
            @click="setPanMode"
          />
        </el-tooltip>
        <el-tooltip content="选择模式" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton
            icon="ri:cursor-line"
            :class="cursorMode === 'select' ? 'is-active' : ''"
            @click="setSelectMode"
          />
        </el-tooltip>

        <el-tooltip content="目录" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton icon="ri:menu-line" @click="toggleSidebarPanel"></NuistIconButton>
        </el-tooltip>

        <el-divider direction="vertical" class="mx-2 border-g-300" />

        <div v-if="toolbarConfig.isShowZoomControls" class="flex items-center space-x-2">
          <el-tooltip content="缩小" placement="bottom" effect="light" :show-after="500">
            <NuistIconButton
              icon="ri:zoom-out-line"
              :class="{ 'opacity-50 cursor-not-allowed': currentScale <= 0.5 }"
              :disabled="currentScale <= 0.5"
              @click="zoomOut"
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
              :class="{ 'opacity-50 cursor-not-allowed': currentScale >= 3 }"
              :disabled="currentScale >= 3"
              @click="zoomIn"
            >
            </NuistIconButton>
          </el-tooltip>
        </div>
        <el-divider direction="vertical" class="mx-2 border-g-300" />

        <div class="page-info flex items-center text-sm text-g-600">
          <ElInput
            v-if="totalPages > 0"
            v-model="jumpToPageValue"
            type="number"
            :min="1"
            :max="totalPages"
            size="small"
            class="w-16 page-input"
            @change="onPageJump"
          />
          <span v-if="totalPages > 0" class="page-total">/ {{ totalPages }}</span>
        </div>

        <el-tooltip v-if="toolbarConfig.isShowZoomControls" content="重置缩放" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton icon="ri:refresh-line" @click="resetScale"></NuistIconButton>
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
}

defineProps<Props>()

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

const scaleValue = computed({
  get: () => currentScale.value,
  set: (val) => setCurrentScale(val)
})

const jumpToPageValue = computed({
  get: () => String(jumpToPageRef.value || ''),
  set: (val) => {
    const num = parseInt(String(val), 10)
    if (!isNaN(num) && num >= 1) {
      setJumpToPage(num)
    }
  }
})

const onScaleChange = () => {
  handleScaleChange()
}

const onPageJump = () => {
  const page = jumpToPageRef.value
  if (page && page >= 1 && page <= totalPages.value) {
    jumpToPage()
  }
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

:deep(.is-active) {
  background-color: var(--el-color-primary-light-9) !important;
  border-radius: 8px !important;
  color: var(--el-color-primary) !important;
}

:deep(.is-active) .nuist-svg-icon {
  color: var(--el-color-primary) !important;
}

:global(.dark) :deep(.is-active) {
  background-color: transparent !important;
  box-shadow: inset 0 0 0 1px var(--nuist-gray-500) !important;
  color: #fff !important;
}

:global(.dark) :deep(.is-active) .nuist-svg-icon {
  color: #fff !important;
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

.page-input {
  :deep(.el-input__wrapper) {
    padding: 0 8px;
  }

  :deep(input::-webkit-outer-spin-button),
  :deep(input::-webkit-inner-spin-button) {
    -webkit-appearance: none;
    margin: 0;
  }

  :deep(input[type='number']) {
    -moz-appearance: textfield;
    text-align: center;
  }
}

.page-total {
  display: inline-flex;
  align-items: center;
  margin-left: 4px;
  white-space: nowrap;
}
</style>
