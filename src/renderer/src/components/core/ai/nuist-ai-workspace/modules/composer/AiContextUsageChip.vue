<template>
  <ElTooltip :content="tooltipText" placement="top" :show-after="260">
    <div
      class="context-usage-chip"
      :class="[`is-${usageTone}`, { 'is-empty': !hasUsage, 'is-compact': compact }]"
      :aria-label="tooltipText"
    >
      <span class="context-usage-ring" :style="ringStyle">
        <span />
      </span>
      <span class="context-usage-percent">{{ percentText }}</span>
      <span class="context-usage-level">{{ levelText }}</span>
    </div>
  </ElTooltip>
</template>

<script setup lang="ts">
import type { ChatControllerDebugState } from '../../composables/infra/chat-controller-types'

defineOptions({ name: 'AiContextUsageChip' })

const props = defineProps<{
  debug?: Partial<ChatControllerDebugState>
  compact?: boolean
}>()

const usedTokens = computed(
  () => Number(props.debug?.contextUsedTokens || props.debug?.estimatedContextTokens) || 0
)

const windowTokens = computed(() => Number(props.debug?.contextWindowTokens) || 0)

const usageRatio = computed(() => {
  const ratio =
    windowTokens.value > 0
      ? usedTokens.value / windowTokens.value
      : Number(props.debug?.contextRatio) || 0
  return Math.max(0, Math.min(1, ratio))
})

const usagePercent = computed(() => Math.round(usageRatio.value * 1000) / 10)
const hasUsage = computed(() => usedTokens.value > 0 || usagePercent.value > 0)

const usageTone = computed(() => {
  if (!hasUsage.value) return 'empty'
  if (usagePercent.value >= 85) return 'danger'
  if (usagePercent.value >= 65) return 'warning'
  return 'safe'
})

const levelText = computed(() => {
  if (!hasUsage.value) return '--'
  if (usagePercent.value >= 85) return '超高'
  if (usagePercent.value >= 65) return '偏高'
  return '正常'
})

const percentText = computed(() => {
  if (!hasUsage.value) return '--'
  const value = usagePercent.value
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)}%`
})

const ringStyle = computed(() => ({
  '--context-usage-percent': `${usagePercent.value}%`
}))

const tooltipText = computed(() => {
  const source = sourceText.value
  if (usedTokens.value && windowTokens.value) {
    return `模型上下文：${formatNumber(usedTokens.value)} / ${formatNumber(windowTokens.value)} tokens（${percentText.value}，${source}）`
  }
  if (usedTokens.value) {
    return `模型上下文：${formatNumber(usedTokens.value)} tokens（${source}）`
  }
  return '模型上下文：暂无使用数据'
})

const sourceText = computed(() => {
  if (props.debug?.contextSource === 'usage') return '模型实测'
  if (props.debug?.contextSnapshotStatus === 'pending') return '本轮预估'
  if (props.debug?.contextSnapshotStatus === 'previous') return '上一快照'
  if (props.debug?.contextSource === 'estimate') return '字符估算'
  return '未统计'
})

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('zh-CN')
}
</script>

<style scoped lang="scss">
.context-usage-chip {
  --context-usage-color: var(--el-color-success);
  --context-usage-track: color-mix(in srgb, var(--el-border-color) 72%, transparent);

  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 5px;
  min-width: 0;
  height: 26px;
  padding: 0 7px 0 6px;
  color: var(--el-text-color-regular);
  cursor: default;
  line-height: 1;
  vertical-align: middle;
  user-select: none;
  background: color-mix(in srgb, var(--el-bg-color) 90%, var(--el-fill-color) 10%);
  border: 1px solid color-mix(in srgb, var(--el-border-color) 88%, transparent);
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);

  &.is-warning {
    --context-usage-color: var(--el-color-warning);
  }

  &.is-danger {
    --context-usage-color: var(--el-color-danger);
  }

  &.is-empty {
    --context-usage-color: var(--el-text-color-placeholder);
    color: var(--el-text-color-secondary);
  }
}

.context-usage-ring {
  position: relative;
  display: inline-flex;
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: conic-gradient(
    var(--context-usage-color) var(--context-usage-percent),
    var(--context-usage-track) 0
  );

  span {
    width: 8px;
    height: 8px;
    border-radius: inherit;
    background: var(--el-bg-color);
  }
}

.context-usage-percent,
.context-usage-level {
  overflow: hidden;
  font-size: 12px;
  font-weight: 650;
  line-height: 16px;
  white-space: nowrap;
}

.context-usage-level {
  color: var(--context-usage-color);
}

.context-usage-chip.is-compact {
  padding-right: 6px;

  .context-usage-level {
    display: none;
  }
}
</style>
