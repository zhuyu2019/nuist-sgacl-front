<template>
  <div class="thinking-block">
    <TimelineHeader
      icon="ri:atom-line"
      :title="title"
      :status="status"
      :expanded="expanded"
      :active="current"
      @click="$emit('toggle')"
    >
      <template #meta>
        <span v-if="current" class="thinking-live-indicator">
          <NuistSvgIcon icon="ri:loader-4-line" :size="12" class="loading-icon" />
        </span>
      </template>
    </TimelineHeader>
    <div v-if="expanded" class="thinking-body">
      <ElScrollbar class="thinking-scroll" max-height="220px">
        <pre>{{ content }}</pre>
      </ElScrollbar>
    </div>
  </div>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import TimelineHeader from './TimelineHeader.vue'

defineOptions({ name: 'MessageThinkingSegment' })

defineProps<{
  title: string
  status: string
  expanded: boolean
  current: boolean
  content?: string
}>()

defineEmits<{
  toggle: []
}>()
</script>

<style scoped lang="scss">
.thinking-block {
  width: 100%;
  margin-bottom: 0;
}

.thinking-live-indicator {
  display: inline-flex;
  align-items: center;
  color: var(--el-color-primary);

  .loading-icon {
    animation: spin 1s linear infinite;
  }
}

.thinking-body {
  margin-top: 6px;
  overflow: hidden;
  border: 1px solid rgba(96, 165, 250, 0.16);
  border-radius: 8px;
  background: color-mix(in srgb, var(--el-fill-color-extra-light) 76%, transparent);
}

.thinking-scroll {
  padding: 10px 12px;
}

pre {
  margin: 0;
  color: color-mix(in srgb, var(--el-text-color-secondary) 92%, #475569);
  font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;
  font-size: 12px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
