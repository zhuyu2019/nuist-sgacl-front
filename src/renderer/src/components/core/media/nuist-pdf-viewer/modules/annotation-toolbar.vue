<template>
  <div v-show="!collapsed" ref="toolbarRef" class="annotation-toolbar" :style="positionStyle">
    <div
      class="bg-[var(--default-box-color)] nuist-card-xs shadow-md flex pointer-events-auto"
      :class="layout === 'vertical' ? 'flex-col' : 'flex-row items-center'"
    >
      <div
        class="toolbar-drag-area cursor-grab select-none"
        :class="
          layout === 'vertical'
            ? 'h-6 self-stretch border-b border-g-200'
            : 'w-6 self-stretch border-r border-g-200'
        "
        @pointerdown.stop="onDragStart"
      />

      <div class="toolbar-buttons" :class="layout === 'vertical' ? 'flex-col' : 'flex-row'">
        <ElDropdown trigger="hover" placement="bottom-start" @visible-change="onPenDropdownVisibleChange">
          <NuistIconButton
            icon="ri:pencil-line"
            :class="drawingTool === 'pen' ? 'is-active' : ''"
            @click.stop="handleToolClick('pen')"
          />
          <template #dropdown>
            <div class="pen-settings-dropdown" @click.stop>
              <div class="pen-setting-row">
                <span class="pen-setting-label">粗细</span>
                <div class="pen-width-preview">
                  <div class="pen-width-dot" :style="{ width: localPenWidth + 'px', height: localPenWidth + 'px', backgroundColor: penColor }" />
                </div>
              </div>
              <ElSlider v-model="localPenWidth" :min="1" :max="10" :step="1" size="small" style="padding: 0 8px; margin-bottom: 8px;" />

              <div class="pen-setting-label">颜色</div>
              <div class="color-grid">
                <div
                  v-for="c in PEN_COLORS"
                  :key="c"
                  class="color-swatch"
                  :class="{ active: c === penColor }"
                  :style="{ backgroundColor: c }"
                  @click.stop="onColorSelect(c)"
                >
                  <NuistSvgIcon v-if="c === penColor" icon="ri:check-line" class="check-icon" />
                </div>
              </div>
            </div>
          </template>
        </ElDropdown>

        <ElDropdown trigger="hover" placement="bottom-start" @command="handleShapeCommand">
          <NuistIconButton
            :icon="shapeIcon"
            :class="isShapeActive ? 'is-active' : ''"
            @click.stop="handleShapeToggle"
          />
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem command="rectangle">
                <div class="flex items-center gap-2">
                  <NuistSvgIcon icon="ri:rectangle-line" />
                  <span>矩形</span>
                </div>
              </ElDropdownItem>
              <ElDropdownItem command="ellipse">
                <div class="flex items-center gap-2">
                  <NuistSvgIcon icon="ri:checkbox-blank-circle-line" />
                  <span>椭圆</span>
                </div>
              </ElDropdownItem>
              <ElDropdownItem command="arrow">
                <div class="flex items-center gap-2">
                  <NuistSvgIcon icon="ri:arrow-right-up-line" />
                  <span>箭头</span>
                </div>
              </ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>

        <el-tooltip content="橡皮擦" placement="bottom" effect="light" :show-after="500">
          <NuistIconButton
            icon="ri:eraser-line"
            :class="drawingTool === 'eraser' ? 'is-active' : ''"
            @click="handleToolClick('eraser')"
          />
        </el-tooltip>

        <el-tooltip
          :content="layout === 'vertical' ? '横向布局' : '竖直布局'"
          placement="bottom"
          effect="light"
          :show-after="500"
        >
          <NuistIconButton
            :icon="layout === 'vertical' ? 'ri:layout-column-line' : 'ri:layout-row-line'"
            @click="toggleLayout"
          />
        </el-tooltip>


      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { DrawingTool } from '../types'

const props = withDefaults(
  defineProps<{
    drawingTool?: DrawingTool
    collapsed?: boolean
    penWidth?: number
    penColor?: string
  }>(),
  { drawingTool: 'select', collapsed: true, penWidth: 3, penColor: '#ffeb3b' }
)

const emit = defineEmits<{
  (e: 'toolChange', tool: DrawingTool): void
  (e: 'update:penWidth', width: number): void
  (e: 'update:penColor', color: string): void
}>()

const layout = ref<'vertical' | 'horizontal'>('vertical')
const position = ref({ x: 20, y: 120 })
const toolbarRef = ref<HTMLElement | null>(null)
let isDragging = false
let dragOffset = { x: 0, y: 0 }

const shapeTools: DrawingTool[] = ['rectangle', 'ellipse', 'arrow']

const PEN_COLORS = [
  '#ff0000', '#ff5722', '#ff8c00', '#ffeb3b',
  '#8bc34a', '#00c853', '#26a69a', '#00bcd4',
  '#2196f3', '#42a5f5', '#5c6bc0', '#7c4dff',
  '#ab47bc', '#e040fb', '#ff5252', '#ff6f00',
  '#69f0ae', '#448aff', '#fdd835', '#000000',
  '#424242', '#9e9e9e', '#f5f5f5', '#ffffff',
]

const currentShape = ref<DrawingTool>('rectangle')

const isShapeActive = computed(() => shapeTools.includes(props.drawingTool))

const shapeIcon = computed(() => {
  switch (currentShape.value) {
    case 'ellipse':
      return 'ri:checkbox-blank-circle-line'
    case 'arrow':
      return 'ri:arrow-right-up-line'
    default:
      return 'ri:rectangle-line'
  }
})

const positionStyle = computed(() => ({
  left: `${position.value.x}px`,
  top: `${position.value.y}px`
}))

const handleToolClick = (toolId: DrawingTool) => {
  emit('toolChange', props.drawingTool === toolId ? 'select' : toolId)
}

const handleShapeToggle = () => {
  emit('toolChange', props.drawingTool === currentShape.value ? 'select' : currentShape.value)
}

const handleShapeCommand = (command: string) => {
  currentShape.value = command as DrawingTool
  emit('toolChange', command as DrawingTool)
}

const localPenWidth = ref(props.penWidth)

watch(() => props.penWidth, (v) => {
  localPenWidth.value = v
})

watch(localPenWidth, (v) => {
  emit('update:penWidth', v)
})

const onPenDropdownVisibleChange = (visible: boolean) => {
  if (visible) {
    localPenWidth.value = props.penWidth
  }
}

const onColorSelect = (color: string) => {
  emit('update:penColor', color)
}

const toggleLayout = () => {
  layout.value = layout.value === 'vertical' ? 'horizontal' : 'vertical'
}

const onDragStart = (e: PointerEvent) => {
  if (!toolbarRef.value) return
  const container = document.querySelector('.pdf-viewer-container') as HTMLElement
  if (!container) return

  dragOffset.x = e.clientX - toolbarRef.value.getBoundingClientRect().left
  dragOffset.y = e.clientY - toolbarRef.value.getBoundingClientRect().top

  isDragging = true

  const onMove = (e: PointerEvent) => {
    if (!isDragging) return
    const rect = container.getBoundingClientRect()
    position.value.x = Math.max(0, Math.min(e.clientX - dragOffset.x - rect.left, rect.width - 60))
    position.value.y = Math.max(0, Math.min(e.clientY - dragOffset.y - rect.top, rect.height - 60))
  }

  const onUp = () => {
    isDragging = false
    document.removeEventListener('pointermove', onMove)
    document.removeEventListener('pointerup', onUp)
  }

  document.addEventListener('pointermove', onMove)
  document.addEventListener('pointerup', onUp)
}
</script>

<style scoped lang="scss">
.annotation-toolbar {
  position: absolute;
  z-index: 50;
  user-select: none;
  font-family: inherit;
}

.toolbar-drag-area {
  background: var(--nuist-gray-300, #d1d5db);

  &:active {
    cursor: grabbing;
  }
}

.toolbar-buttons {
  display: flex;
  padding: 4px;

  &.flex-row {
    gap: 2px;
  }

  &.flex-col {
    gap: 2px;
  }
}

:deep(.nuist-icon-button) {
  margin: 0;
}

:deep(.is-disabled) {
  opacity: 0.3 !important;
  pointer-events: none !important;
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

// 笔工具下拉面板
.pen-settings-dropdown {
  padding: 8px 12px;
  min-width: 200px;
  background: var(--default-box-color);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

.pen-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.pen-setting-label {
  font-size: 12px;
  color: var(--text-secondary, #666);
  line-height: 24px;
}

.pen-width-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
}

.pen-width-dot {
  border-radius: 50%;
  transition: all 0.2s;
}

// 颜色网格
.color-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  margin-top: 4px;
  padding-bottom: 4px;
}

.color-swatch {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  cursor: pointer;
  border: 2px solid transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
  box-sizing: border-box;

  &:hover {
    transform: scale(1.15);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
  }

  &.active {
    border-color: var(--el-color-primary, #409eff);
    box-shadow: 0 0 0 2px var(--el-color-primary-light-5, #a0cfff);
  }

  .check-icon {
    font-size: 14px;
    color: #fff;
    filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.5));
  }
}
</style>
