<template>
  <div
    v-if="toolbarConfig.isShowPdfToolBar"
    class="pdf-controls-container p-4 z-20 flex justify-center absolute top-0 left-0 right-0 bg-transparent pointer-events-none"
  >
    <div
      ref="scrollContainerRef"
      class="pdf-controls bg-[var(--default-box-color)] nuist-card-xs shadow-md p-1.5 flex justify-center items-center w-auto min-w-max pointer-events-auto"
      @wheel.prevent="handleWheel"
    >
      <div class="view-controls flex items-center space-x-2">
        <!-- 左侧：编辑工具（阅读模式下隐藏） -->
        <template v-if="!isReadMode">
          <el-tooltip content="菜单" placement="bottom" effect="light" :show-after="500">
            <ElDropdown trigger="click" placement="bottom-start" @command="handleMenuCommand">
              <NuistIconButton icon="ri:apps-line" />
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem command="export-annotated">
                    <div class="flex items-center gap-2">
                      <NuistSvgIcon icon="ri:file-pdf-2-line" />
                      <span>导出 PDF（含批注）</span>
                    </div>
                  </ElDropdownItem>
                  <ElDropdownItem divided command="download">
                    <div class="flex items-center gap-2">
                      <NuistSvgIcon icon="ri:download-2-line" />
                      <span>下载 PDF</span>
                    </div>
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </el-tooltip>

          <el-tooltip content="历史记录" placement="bottom" effect="light" :show-after="500">
            <ElDropdown trigger="click" placement="bottom-start" @command="handleMenuCommand">
              <NuistIconButton icon="ri:history-line" />
              <template #dropdown>
                <ElDropdownMenu>
                  <template v-if="historyRecords.length > 0">
                    <ElDropdownItem
                      v-for="item in historyRecords"
                      :key="item.url"
                      :command="'history:' + item.url"
                    >
                      <div class="flex items-center gap-2 max-w-56">
                        <NuistSvgIcon icon="ri:file-pdf-2-line" class="text-red-400 shrink-0" />
                        <span class="truncate text-xs">{{ item.title || '未命名文档' }}</span>
                        <span class="text-xs text-g-500 shrink-0 ml-auto">{{
                          formatTime(item.timestamp)
                        }}</span>
                      </div>
                    </ElDropdownItem>
                  </template>
                  <ElDropdownItem v-else disabled>
                    <span class="text-g-400 text-xs">暂无历史记录</span>
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </el-tooltip>

          <el-divider direction="vertical" class="mx-2 border-g-300" />

          <el-tooltip content="目录" placement="bottom" effect="light" :show-after="500">
            <NuistIconButton
              icon="ri:menu-3-line"
              @click="emit('toggleSidebarPanel')"
            ></NuistIconButton>
          </el-tooltip>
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
          <el-tooltip content="标注工具" placement="bottom" effect="light" :show-after="500">
            <NuistIconButton
              icon="ri:pencil-line"
              :class="props.annotationOpen ? 'is-active' : ''"
              @click="emit('toggleAnnotation')"
            />
          </el-tooltip>

          <!-- 撤销/重做 - 仅注释工具栏开启时显示 -->
          <template v-if="props.annotationOpen">
            <el-tooltip content="撤销" placement="bottom" effect="light" :show-after="500">
              <NuistIconButton
                icon="ri:arrow-go-back-line"
                :class="!props.canUndo ? 'is-disabled' : ''"
                @click="emit('undo')"
              />
            </el-tooltip>
            <el-tooltip content="重做" placement="bottom" effect="light" :show-after="500">
              <NuistIconButton
                icon="ri:arrow-go-forward-line"
                :class="!props.canRedo ? 'is-disabled' : ''"
                @click="emit('redo')"
              />
            </el-tooltip>
          </template>

          <el-divider direction="vertical" class="mx-2 border-g-300" />
        </template>

        <!-- 缩放控制（阅读模式也保留） -->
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

        <!-- 页码（阅读模式也保留） -->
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

        <el-divider direction="vertical" class="mx-2 border-g-300" />

        <!-- 右侧：阅读模式和设置（始终可见） -->
        <el-tooltip
          :content="isReadMode ? '编辑模式' : '阅读模式'"
          placement="bottom"
          effect="light"
          :show-after="500"
        >
          <NuistIconButton
            :icon="isReadMode ? 'ri:edit-line' : 'ri:eye-line'"
            @click="emit('toggleReadMode')"
          />
        </el-tooltip>

        <el-tooltip content="切换主题" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton
            :icon="isDark ? 'ri:sun-line' : 'ri:moon-line'"
            @click="toggleTheme($event)"
          />
        </el-tooltip>

        <el-tooltip content="AI 助手" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton icon="ri:ai-generate" @click="emit('toggleAiAssistant')" />
        </el-tooltip>

        <el-tooltip content="帮助" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton icon="ri:question-line" @click="emit('openHelp')" />
        </el-tooltip>

        <el-tooltip content="设置" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton icon="ri:settings-3-line" @click="emit('openSettings')" />
        </el-tooltip>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import type { ToolbarConfig } from '../types'
import { usePdfViewer } from '../composables/usePdfViewer'
import { usePdfControls } from '../composables/usePdfControls'
import { usePdfHistoryStore } from '@/store/modules/pdfHistory'
import type { PdfHistoryItem } from '@/store/modules/pdfHistory'
import { useSettingStore } from '@/store/modules/setting'
import { themeAnimation } from '@/utils/ui/animation'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'

interface Props {
  toolbarConfig: ToolbarConfig
  isReadMode?: boolean
  currentUrl?: string
  annotationOpen?: boolean
  canUndo?: boolean
  canRedo?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isReadMode: false,
  annotationOpen: false,
  canUndo: false,
  canRedo: false
})

const emit = defineEmits<{
  (e: 'toggleSidebarPanel'): void
  (e: 'toggleReadMode'): void
  (e: 'toggleAiAssistant'): void
  (e: 'openHelp'): void
  (e: 'openSettings'): void
  (e: 'menuCommand', cmd: string): void
  (e: 'historySelect', url: string): void
  (e: 'toggleAnnotation'): void
  (e: 'undo'): void
  (e: 'redo'): void
}>()

const settingStore = useSettingStore()
const { isDark } = storeToRefs(settingStore)

const toggleTheme = (e: MouseEvent) => {
  themeAnimation(e)
}

const scrollContainerRef = ref<HTMLElement | null>(null)

const handleWheel = (e: WheelEvent) => {
  if (scrollContainerRef.value) {
    scrollContainerRef.value.scrollLeft += e.deltaY
  }
}

const historyStore = usePdfHistoryStore()
const historyRecords = computed<PdfHistoryItem[]>(() =>
  historyStore.records.filter((r) => r.url !== props.currentUrl)
)

const formatTime = (ts: number) => {
  const d = new Date(ts)
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const handleMenuCommand = (cmd: string) => {
  if (cmd.startsWith('history:')) {
    emit('historySelect', cmd.slice(8))
  } else {
    emit('menuCommand', cmd)
  }
}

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
</script>

<style scoped lang="scss">
.pdf-controls-container {
  overflow-x: auto;
  -ms-overflow-style: none;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
}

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
