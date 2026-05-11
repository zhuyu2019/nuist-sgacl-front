<template>
  <div class="quick-actions">
    <div v-show="showActions" class="actions-scroll">
      <AiActionButton
        v-for="action in actions"
        :key="action.key"
        :icon="action.icon"
        :text="action.label"
        :type="action.type"
        :bordered="true"
        :size="26"
        :icon-size="12"
        shape="rounded"
        :radius="12"
        @click="$emit('action', action.key)"
      />
    </div>
    <div class="actions-end">
      <AiActionButton
        :icon="showActions ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
        :bordered="true"
        :size="22"
        :icon-size="14"
        shape="rounded"
        :radius="6"
        class="toggle-btn"
        @click="showActions = !showActions"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import AiActionButton from '@/components/core/ai/ai-action-button.vue'

defineOptions({ name: 'QuickActions' })

const showActions = ref(true)

interface ActionItem {
  key: string
  label: string
  icon: string
  type: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'
}

withDefaults(
  defineProps<{
    actions?: ActionItem[]
  }>(),
  {
    actions: () => [
      { key: 'explain', label: '解释', icon: 'ri:lightbulb-line', type: 'primary' },
      { key: 'translate', label: '翻译', icon: 'ri:translate-2', type: 'success' },
      { key: 'summarize', label: '总结', icon: 'ri:file-list-3-line', type: 'warning' },
      { key: 'keywords', label: '关键词', icon: 'ri:key-2-line', type: 'info' }
    ]
  }
)

defineEmits<{
  action: [key: string]
}>()
</script>

<style scoped lang="scss">
.quick-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;

  .actions-scroll {
    display: flex;
    align-items: center;
    gap: 6px;
    padding-left: 8px;
    flex: 1;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .actions-end {
    display: flex;
    align-items: center;
    padding-right: 8px;
    margin-left: auto;
    flex-shrink: 0;
  }

  .toggle-btn {
    transition: opacity 0.2s;
  }
}
</style>
