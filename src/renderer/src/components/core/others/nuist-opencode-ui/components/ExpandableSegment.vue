<template>
  <div class="expandable-segment" :class="['is-' + type, { 'is-first': isFirst }]">
    <div class="segment-header" @click="expanded = !expanded">
      <span class="header-icon">
        <ElIcon v-if="!isStreaming" :size="14"><component :is="icon" /></ElIcon>
        <ElIcon v-else class="loading-spin" :size="14"><Loading /></ElIcon>
      </span>
      <span class="header-label">{{ label }}</span>
      <span v-if="duration" class="header-duration">{{ duration }}</span>
      <span class="header-arrow">
        <ElIcon :size="14"><ArrowRight v-if="!expanded" /><ArrowDown v-else /></ElIcon>
      </span>
    </div>
    <div v-if="expanded" class="segment-body">
      {{ text }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, type Component } from 'vue'
import { Loading, ArrowRight, ArrowDown } from '@element-plus/icons-vue'

interface Props {
  text: string
  isStreaming?: boolean
  label?: string
  duration?: string
  icon?: Component | null
  type?: 'thinking' | 'tool'
  isFirst?: boolean
}

withDefaults(defineProps<Props>(), {
  isStreaming: false,
  label: '',
  duration: '',
  icon: null,
  type: 'tool',
  isFirst: false
})
const expanded = ref(true)
</script>

<style scoped>
.expandable-segment {
  --segment-dot-top: 10px;
  position: relative;
  max-width: 100%;
  margin: 2px 0;
  padding-left: 16px;
}

.expandable-segment::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: -4px;
  left: 5px;
  width: 1px;
  background: var(--nuist-gray-200);
}

.expandable-segment::after {
  content: '';
  position: absolute;
  top: var(--segment-dot-top);
  left: 2px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--el-color-primary);
}

.expandable-segment.is-thinking::after {
  background: var(--el-color-warning);
}

.expandable-segment.is-first::before {
  top: calc(var(--segment-dot-top) + 3px);
}

.segment-header {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0;
  cursor: pointer;
  user-select: none;
  font-size: 12px;
  color: var(--nuist-gray-600);
}

.segment-header:hover {
  color: var(--el-color-primary);
}

.header-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-duration {
  flex-shrink: 0;
  color: var(--el-text-color-placeholder);
  font-variant-numeric: tabular-nums;
}

.header-icon,
.header-arrow {
  display: inline-flex;
  align-items: center;
}

.segment-body {
  padding: 5px;
  font-size: 11px;
  color: var(--nuist-gray-500);
  border: 1px solid var(--nuist-gray-200);
  border-radius: 6px;
  background: none;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.loading-spin {
  animation: spin 1s linear infinite;
}
</style>
