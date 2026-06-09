<template>
  <div class="timeline-node-header" @click="$emit('click')">
    <NuistSvgIcon :icon="icon" :size="16" />
    <span class="timeline-node-title" :title="title">{{ title }}</span>
    <slot name="meta" />
    <span v-if="duration" class="timeline-node-duration">{{ duration }}</span>
    <span v-if="status" :class="['timeline-node-status', statusClass]">{{ status }}</span>
    <slot name="actions" />
    <NuistSvgIcon
      :icon="expanded ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
      :size="16"
      class="timeline-node-arrow"
    />
  </div>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'

defineOptions({ name: 'TimelineHeader' })

defineProps<{
  icon: string
  title: string
  status?: string
  statusClass?: string
  duration?: string
  expanded?: boolean
}>()

defineEmits<{
  click: []
}>()
</script>

<style scoped lang="scss">
.timeline-node-header {
  display: flex;
  align-items: center;
  gap: 8px;
  position: relative;
  width: 100%;
  max-width: 100%;
  min-height: 32px;
  padding: 4px 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 4px;
  background: color-mix(in srgb, var(--el-bg-color) 72%, transparent);
  color: color-mix(in srgb, var(--el-text-color-secondary) 90%, #667085);
  font-size: 13px;
  font-weight: 500;
  line-height: 22px;
  cursor: pointer;
  user-select: none;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;

  &:hover {
    border-color: rgba(64, 158, 255, 0.35);
    background: color-mix(in srgb, var(--el-fill-color-extra-light) 90%, transparent);
    color: color-mix(in srgb, var(--el-text-color-secondary) 92%, #475467);
  }
}

.timeline-node-header > :deep(svg:first-child) {
  flex: 0 0 auto;
  color: color-mix(in srgb, var(--el-text-color-secondary) 86%, #667085);
}

.timeline-node-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: color-mix(in srgb, var(--el-text-color-secondary) 90%, #667085);
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.timeline-node-duration,
.timeline-node-status {
  flex: 0 0 auto;
  flex-shrink: 0;
  color: var(--el-text-color-placeholder);
  font-size: 11px;
  font-weight: 400;
  white-space: nowrap;
}

.timeline-node-status {
  &.success {
    color: #12b76a;
  }

  &.warning {
    color: #dc6803;
  }

  &.error {
    color: #d92d20;
  }
}

.timeline-node-arrow {
  flex-shrink: 0;
  color: color-mix(in srgb, var(--el-text-color-secondary) 86%, #667085);
}

:deep(.token-item) {
  flex-shrink: 0;
  font-size: 11px;
  white-space: nowrap;
}

:deep(.token-prompt) {
  color: var(--el-color-primary);
}

:deep(.token-reasoning) {
  color: #b37feb;
}

:deep(.token-completion) {
  color: var(--el-color-success);
}

:deep(.token-total) {
  color: var(--el-text-color-primary);
  font-weight: 500;
}
</style>
