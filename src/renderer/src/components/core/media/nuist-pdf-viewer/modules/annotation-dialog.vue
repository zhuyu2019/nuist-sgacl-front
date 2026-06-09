<template>
  <ElDialog
    :model-value="visible"
    :title="dialogTitle"
    width="420px"
    @update:model-value="$emit('update:visible', $event)"
  >
    <div v-if="annotation" class="annotation-dialog">
      <div v-if="annotation.text" class="mb-4">
        <div class="text-sm text-g-500 mb-1">选中文本</div>
        <div class="p-3 bg-g-50 rounded-lg text-sm text-g-700 max-h-24 overflow-y-auto">
          {{ annotation.text }}
        </div>
      </div>

      <div class="mb-4">
        <div class="text-sm text-g-500 mb-2">标注类型</div>
        <div class="flex items-center gap-2">
          <div class="w-4 h-4 rounded-full" :style="{ backgroundColor: annotation.color }" />
          <span class="text-sm">{{ typeLabels[annotation.type] }}</span>
        </div>
      </div>

      <div class="mb-4">
        <div class="text-sm text-g-500 mb-2">颜色</div>
        <div class="flex gap-2">
          <button
            v-for="color in colorOptions"
            :key="color"
            class="w-6 h-6 rounded-full border-2 transition-all"
            :class="editColor === color ? 'border-g-600 scale-110' : 'border-transparent'"
            :style="{ backgroundColor: color }"
            @click="editColor = color"
          />
        </div>
      </div>

      <div class="mb-4">
        <div class="text-sm text-g-500 mb-2">透明度</div>
        <ElSlider v-model="editOpacity" :min="0.1" :max="1" :step="0.05" />
      </div>

      <div class="mb-4">
        <div class="text-sm text-g-500 mb-2">笔记</div>
        <ElInput v-model="editNote" type="textarea" :rows="3" placeholder="添加笔记..." />
      </div>
    </div>

    <template #footer>
      <div class="flex justify-between">
        <ElButton type="danger" text @click="handleDelete">
          <ElIcon class="mr-1"><Delete /></ElIcon>
          删除
        </ElButton>
        <div class="flex gap-2">
          <ElButton @click="$emit('update:visible', false)">取消</ElButton>
          <ElButton type="primary" @click="handleSave">保存</ElButton>
        </div>
      </div>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { Delete } from '@element-plus/icons-vue'
import type { Annotation, AnnotationType } from '../types'

const props = defineProps<{
  visible: boolean
  annotation: Annotation | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'delete', id: string): void
  (e: 'update', id: string, data: Partial<Annotation>): void
}>()

const typeLabels: Record<AnnotationType, string> = {
  highlight: '高亮',
  underline: '下划线',
  squiggly: '波浪线',
  pen: '画笔',
  highlighter: '荧光笔',
  rectangle: '矩形',
  ellipse: '椭圆',
  arrow: '箭头',
  line: '直线',
  triangle: '三角形',
  polygon: '多边形',
  note: '笔记'
}

const colorOptions = [
  '#ffeb3b',
  '#ff9800',
  '#f44336',
  '#e91e63',
  '#9c27b0',
  '#2196f3',
  '#4caf50',
  '#00bcd4'
]

const editColor = ref('#ffeb3b')
const editOpacity = ref(0.4)
const editNote = ref('')

const dialogTitle = ref('标注详情')

watch(
  () => props.annotation,
  (ann) => {
    if (ann) {
      editColor.value = ann.color
      editOpacity.value = ann.opacity
      editNote.value = ann.noteContent || ''
      dialogTitle.value = typeLabels[ann.type] || '标注详情'
    }
  },
  { immediate: true }
)

const handleDelete = () => {
  if (props.annotation) {
    emit('delete', props.annotation.id)
  }
}

const handleSave = () => {
  if (props.annotation) {
    emit('update', props.annotation.id, {
      color: editColor.value,
      opacity: editOpacity.value,
      noteContent: editNote.value || undefined
    })
  }
}
</script>

<style scoped lang="scss">
.annotation-dialog {
  .el-slider {
    margin-top: 4px;
  }
}
</style>
