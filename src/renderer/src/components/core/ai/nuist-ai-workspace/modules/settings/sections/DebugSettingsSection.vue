<template>
  <section class="settings-section debug-section">
    <div class="section-title-row">
      <div>
        <h3>调试窗口</h3>
        <p>在独立窗口查看事件流、工具调用、终端结果和上下文资源。</p>
      </div>
      <ElButton size="small" type="primary" plain @click="emit('open')">打开</ElButton>
    </div>
  </section>
</template>

<script setup lang="ts">
defineOptions({ name: 'DebugSettingsSection' })

const emit = defineEmits<{
  open: []
}>()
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
