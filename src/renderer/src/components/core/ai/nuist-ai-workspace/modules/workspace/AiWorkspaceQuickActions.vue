<template>
  <div class="quick-actions">
    <div v-show="showActions" class="actions-scroll">
      <NuistActionButton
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
      <NuistActionButton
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
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import {
  DEFAULT_AI_QUICK_ACTIONS,
  type AiQuickActionItem
} from '../../constants/quick-actions'

defineOptions({ name: 'AiWorkspaceQuickActions' })

const showActions = ref(true)

withDefaults(
  defineProps<{
    actions?: AiQuickActionItem[]
  }>(),
  {
    actions: () => DEFAULT_AI_QUICK_ACTIONS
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
