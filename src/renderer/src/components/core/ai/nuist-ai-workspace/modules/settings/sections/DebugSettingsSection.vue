<template>
  <section class="settings-section debug-section">
    <div class="section-title-row">
      <div>
        <h3>调试面板</h3>
        <p>显示事件流、工具调用、终端结果和可复制的运行上下文。</p>
      </div>
      <ElSwitch :model-value="modelValue" @update:model-value="emitValue" />
    </div>
  </section>
</template>

<script setup lang="ts">
defineOptions({ name: 'DebugSettingsSection' })

defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

function emitValue(value: string | number | boolean) {
  emit('update:modelValue', Boolean(value))
}
</script>

<style scoped lang="scss">
.settings-section {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.section-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 0;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }
}
</style>
