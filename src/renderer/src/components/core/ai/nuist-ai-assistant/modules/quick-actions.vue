<template>
  <div class="quick-actions">
    <div class="actions-scroll">
      <button
        v-for="action in actions"
        :key="action.key"
        class="action-btn"
        @click="$emit('action', action.key)"
      >
        <NuistSvgIcon :icon="action.icon" :size="14" />
        <span>{{ action.label }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'QuickActions' })

interface ActionItem {
  key: string
  label: string
  icon: string
}

withDefaults(defineProps<{
  actions?: ActionItem[]
}>(), {
  actions: () => [
    { key: 'explain', label: '解释', icon: 'ri:lightbulb-line' },
    { key: 'translate', label: '翻译', icon: 'ri:translate-2' },
    { key: 'summarize', label: '总结', icon: 'ri:file-list-3-line' },
    { key: 'keywords', label: '关键词', icon: 'ri:key-2-line' }
  ]
})

defineEmits<{
  action: [key: string]
}>()
</script>

<style scoped lang="scss">
.quick-actions {
  padding: 6px 12px;
  border-bottom: 1px solid var(--el-border-color-light);

  .actions-scroll {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .action-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 6px 10px;
    font-size: 12px;
    color: var(--el-text-color-regular);
    background: transparent;
    border: none;
    border-radius: 6px;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.2s;

    &:hover {
      color: var(--el-color-primary);
      background: var(--el-fill-color-light);
    }

    &:active {
      background: var(--el-fill-color);
    }
  }
}
</style>
