<template>
  <ElDialog
    :model-value="modelValue"
    :title="title"
    width="400px"
    :close-on-click-modal="false"
    :show-close="false"
    class="export-dialog"
  >
    <div class="export-progress-body">
      <ElProgress
        :percentage="progress"
        :status="progress >= 100 ? 'success' : error ? 'exception' : undefined"
        :stroke-width="10"
        :duration="0.3"
      />
      <div class="progress-footer">
        <span class="export-message">{{ message }}</span>
        <span class="progress-pct">{{ progress }}%</span>
      </div>
    </div>
  </ElDialog>
</template>

<script setup lang="ts">
import { watch } from 'vue'
defineOptions({ name: 'NuistProgressDialog' })

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    progress: number
    message: string
    error?: boolean
  }>(),
  {
    title: '正在导出...'
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

watch([() => props.progress, () => props.error], ([pct, hasError]) => {
  if (pct >= 100 || hasError) {
    setTimeout(() => emit('update:modelValue', false), 2000)
  }
})
</script>

<style lang="scss">
.export-dialog .el-dialog__header {
  padding-bottom: 0;
}
.export-dialog .export-progress-body {
  padding: 8px 0;
}
.export-dialog .el-progress {
  display: flex;
  flex-direction: column;
  align-items: stretch;
}
.export-dialog .el-progress-bar {
  width: 100%;
}
.export-dialog .el-progress__text {
  display: none !important;
}
.export-dialog .progress-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  padding: 0 5px;
  font-size: 13px;
}
.export-dialog .progress-pct {
  color: var(--el-color-primary);
  font-weight: 500;
  transition: color 0.3s;
}
.export-dialog .el-progress.is-success + .progress-footer .progress-pct {
  color: var(--el-color-success);
}
.export-dialog .el-progress.is-exception + .progress-footer .progress-pct {
  color: var(--el-color-danger);
}
.export-dialog .export-message {
  color: var(--el-text-color-secondary);
  text-align: right;
}
</style>
