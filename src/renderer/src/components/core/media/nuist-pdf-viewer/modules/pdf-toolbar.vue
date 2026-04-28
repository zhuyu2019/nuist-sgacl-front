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

        <div v-if="toolbarConfig.isShowZoomControls" class="flex items-center gap-2">
          <ElSlider
            v-model="scaleValue"
            :min="0.5"
            :max="3"
            :step="0.05"
            class="zoom-slider"
            @update:modelValue="onDragZoom"
            @change="onScaleChange"
          />
          <ElSelect
            v-model="scaleValue"
            size="small"
            style="width: 86px; text-align: center"
            @change="onScaleChange"
          >
            <ElOption
              v-for="opt in displayOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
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

        <el-tooltip
          v-if="toolbarConfig.isShowZoomControls"
          content="重置缩放"
          placement="bottom"
          effect="light"
          :show-after="500"
        >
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

const { handleScaleChange, quickScaleUpdate, jumpToPage, resetScale, setPanMode, setSelectMode } =
  usePdfControls()

const zoomOptions = [
  { label: '50%', value: 0.5 },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1 },
  { label: '125%', value: 1.25 },
  { label: '150%', value: 1.5 },
  { label: '200%', value: 2 },
  { label: '300%', value: 3 }
]

const displayOptions = computed(() => {
  const exists = zoomOptions.some((o) => o.value === currentScale.value)
  if (exists) return zoomOptions
  return [
    ...zoomOptions,
    { label: `${Math.round(currentScale.value * 100)}%`, value: currentScale.value }
  ]
})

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

const onDragZoom = () => {
  quickScaleUpdate()
}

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

.zoom-slider {
  width: 100px;
  margin: 0 4px;

  :deep(.el-slider__runway) {
    height: 4px;
  }

  :deep(.el-slider__bar) {
    height: 4px;
  }

  :deep(.el-slider__button) {
    width: 14px;
    height: 14px;
  }
}
</style>
