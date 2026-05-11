<template>
  <div v-show="!collapsed" class="annotation-toolbar" style="left: 20px; top: 120px" @contextmenu.prevent>
    <div class="bg-[var(--default-box-color)] nuist-card-xs shadow-md flex flex-col pointer-events-auto">
      <div class="toolbar-buttons flex-col">
        <ElDropdown trigger="click" placement="right-start" @visible-change="onPenDropdownVisibleChange">
          <NuistIconButton
            icon="ri:pencil-line"
            :class="drawingTool === 'pen' ? 'is-active' : ''"
            @click="handleToolClick('pen')"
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

        <ElDropdown trigger="click" placement="right-start" @visible-change="onPenDropdownVisibleChange">
          <NuistIconButton
            icon="ri:mark-pen-line"
            :class="drawingTool === 'highlighter' ? 'is-active' : ''"
            @click="handleToolClick('highlighter')"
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
                <div v-for="c in PEN_COLORS" :key="c" class="color-swatch" :class="{ active: c === penColor }" :style="{ backgroundColor: c }" @click.stop="onColorSelect(c)">
                  <NuistSvgIcon v-if="c === penColor" icon="ri:check-line" class="check-icon" />
                </div>
              </div>
            </div>
          </template>
        </ElDropdown>

        <ElDropdown trigger="click" placement="right-start" @command="handleShapeCommand">
          <NuistIconButton
            :icon="shapeIcon"
            :class="isShapeActive ? 'is-active' : ''"
            @click="handleShapeToggle"
          />
          <template #dropdown>
            <div class="shape-grid-panel" @click.stop>
              <div class="shape-grid">
                <div class="shape-grid-item" :class="{ active: currentShape === 'rectangle' }" @click="selectShape('rectangle')">
                  <NuistSvgIcon icon="ri:rectangle-line" />
                </div>
                <div class="shape-grid-item" :class="{ active: currentShape === 'ellipse' }" @click="selectShape('ellipse')">
                  <NuistSvgIcon icon="ri:checkbox-blank-circle-line" />
                </div>
                <div class="shape-grid-item" :class="{ active: currentShape === 'arrow' }" @click="selectShape('arrow')">
                  <NuistSvgIcon icon="ri:arrow-right-up-line" />
                </div>
                <div class="shape-grid-item" :class="{ active: currentShape === 'line' }" @click="selectShape('line')">
                  <NuistSvgIcon icon="ri:arrow-right-line" />
                </div>
                <div class="shape-grid-item" :class="{ active: currentShape === 'triangle' }" @click="selectShape('triangle')">
                  <NuistSvgIcon icon="ri:triangle-line" />
                </div>
                <div class="shape-grid-item" :class="{ active: currentShape === 'polygon' }" @click="selectShape('polygon')">
                  <NuistSvgIcon icon="ri:pentagon-line" />
                </div>
              </div>
              <div class="pen-setting-row">
                <span class="pen-setting-label">粗细</span>
                <div class="pen-width-preview">
                  <div class="pen-width-dot" :style="{ width: localShapeWidth + 'px', height: localShapeWidth + 'px', backgroundColor: penColor }" />
                </div>
              </div>
              <ElSlider v-model="localShapeWidth" :min="1" :max="12" :step="1" size="small" style="padding: 0 8px; margin-bottom: 8px;" />
              <div class="pen-setting-label">颜色</div>
              <div class="color-grid">
                <div v-for="c in PEN_COLORS" :key="c" class="color-swatch" :class="{ active: c === penColor }" :style="{ backgroundColor: c }" @click.stop="onColorSelect(c)">
                  <NuistSvgIcon v-if="c === penColor" icon="ri:check-line" class="check-icon" />
                </div>
              </div>
            </div>
          </template>
        </ElDropdown>

        <ElDropdown trigger="click" placement="right-start">
          <NuistIconButton
            icon="ri:eraser-line"
            :class="drawingTool === 'eraser' ? 'is-active' : ''"
            @click="handleToolClick('eraser')"
          />
          <template #dropdown>
            <div class="pen-settings-dropdown" @click.stop style="padding:4px;min-width:140px">
              <div class="eraser-mode-item" :class="{ active: props.eraserMode === 'slide' }" @click="selectEraserMode('slide')">
                <NuistSvgIcon icon="ri:drag-move-2-line" />
                <span>滑动擦除</span>
              </div>
              <div class="eraser-mode-item" :class="{ active: props.eraserMode === 'box' }" @click="selectEraserMode('box')">
                <NuistSvgIcon icon="ri:crop-line" />
                <span>框选擦除</span>
              </div>
            </div>
          </template>
        </ElDropdown>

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
    eraserMode?: 'slide' | 'box'
  }>(),
  { drawingTool: 'select', collapsed: true, penWidth: 3, penColor: '#ffeb3b', eraserMode: 'slide' }
)

const emit = defineEmits<{
  (e: 'toolChange', tool: DrawingTool): void
  (e: 'update:penWidth', width: number): void
  (e: 'update:penColor', color: string): void
  (e: 'update:shapeWidth', width: number): void
  (e: 'update:shapeColor', color: string): void
  (e: 'update:eraserMode', mode: 'slide' | 'box'): void
}>()

const shapeTools: DrawingTool[] = ['rectangle', 'ellipse', 'arrow', 'line', 'triangle', 'polygon']

const PEN_COLORS = [
  '#ff0000', '#ff5722', '#ff8c00', '#ffeb3b',
  '#8bc34a', '#00c853', '#26a69a', '#00bcd4',
  '#2196f3', '#42a5f5', '#5c6bc0', '#7c4dff',
  '#ab47bc', '#e040fb', '#ff5252', '#ff6f00',
  '#69f0ae', '#448aff', '#fdd835', '#000000',
  '#424242', '#9e9e9e', '#f5f5f5', '#ffffff',
]

const selectEraserMode = (mode: 'slide' | 'box') => {
  emit('update:eraserMode', mode)
}

const currentShape = ref<DrawingTool>('rectangle')

const isShapeActive = computed(() => shapeTools.includes(props.drawingTool))

const shapeIcon = computed(() => {
  switch (currentShape.value) {
    case 'ellipse':
      return 'ri:checkbox-blank-circle-line'
    case 'arrow':
      return 'ri:arrow-right-up-line'
    case 'line':
      return 'ri:arrow-right-line'
    case 'triangle':
      return 'ri:triangle-line'
    case 'polygon':
      return 'ri:pentagon-line'
    default:
      return 'ri:rectangle-line'
  }
})

const handleToolClick = (toolId: DrawingTool) => {
  emit('toolChange', props.drawingTool === toolId ? 'select' : toolId)
}

const handleShapeToggle = () => {
  emit('toolChange', props.drawingTool === currentShape.value ? 'select' : currentShape.value)
}

const selectShape = (shape: string) => {
  currentShape.value = shape as DrawingTool
  emit('toolChange', shape as DrawingTool)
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

const localShapeWidth = ref(2)

watch(() => props.penWidth, (v) => {
  localShapeWidth.value = v
})

watch(localShapeWidth, (v) => {
  emit('update:shapeWidth', v)
})

const onPenDropdownVisibleChange = (visible: boolean) => {
  if (visible) {
    localPenWidth.value = props.penWidth
  }
}

const onColorSelect = (color: string) => {
  emit('update:penColor', color)
  emit('update:shapeColor', color)
}
</script>

<style scoped lang="scss">
.annotation-toolbar {
  position: absolute;
  z-index: 50;
  user-select: none;
  font-family: inherit;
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

.eraser-mode-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  border-radius: 6px;
  font-size: 13px;
  transition: all 0.15s;

  &:hover {
    background-color: var(--el-color-primary-light-9);
  }

  &.active {
    background-color: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
  }

  .nuist-svg-icon-stub {
    font-size: 16px;
  }
}

.shape-grid-panel {
  padding: 8px;
  background: var(--default-box-color);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

.shape-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  margin-bottom: 8px;
}

.shape-grid-item {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  cursor: pointer;
  font-size: 18px;
  transition: all 0.15s ease;

  &:hover {
    background-color: var(--el-color-primary-light-9);
  }

  &.active {
    background-color: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
  }
}
</style>
