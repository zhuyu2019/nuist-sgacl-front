<template>
  <aside class="context-usage-panel">
    <button class="context-usage-header" type="button" @click="collapsed = !collapsed">
      <div>
        <strong>上下文快照与资源</strong>
        <span>{{ contextSummaryText }}</span>
      </div>
      <div class="context-header-actions">
        <ElTag class="context-status-tag" size="small" effect="light" :type="contextTagType">
          {{ contextLevelText }}
        </ElTag>
        <NuistSvgIcon
          :icon="collapsed ? 'ri:arrow-down-s-line' : 'ri:arrow-up-s-line'"
          :size="16"
        />
      </div>
    </button>

    <div v-show="!collapsed" class="context-panel-body">
      <div class="context-overview">
        <div class="context-ring" :class="contextLevelClass" :style="contextRingStyle">
          <div class="context-ring-inner">
            <strong>{{ contextPercentText }}</strong>
            <span>上下文</span>
          </div>
        </div>
        <div class="context-overview-meta">
          <div>
            <span>快照水位</span>
            <strong>{{ formatNumber(contextUsedTokens) }}</strong>
          </div>
          <div>
            <span>窗口上限</span>
            <strong>{{ formatNumber(safeDebug.contextWindowTokens) }}</strong>
          </div>
          <div>
            <span>统计来源</span>
            <strong>{{ contextSourceText }}</strong>
          </div>
        </div>
      </div>

      <div class="usage-token-grid">
        <div
          v-for="item in tokenItems"
          :key="item.label"
          :class="['usage-token-item', `is-${item.tone}`]"
        >
          <span>{{ item.label }}</span>
          <strong>{{ formatNumber(item.value) }}</strong>
        </div>
      </div>

      <div class="usage-meta-list">
        <div>
          <span>历史消息</span>
          <strong>{{ formatNumber(safeDebug.historyMessages) }} 条</strong>
        </div>
        <div>
          <span>历史字符</span>
          <strong>{{ formatNumber(safeDebug.historyChars) }}</strong>
        </div>
        <div>
          <span>上下文轮数</span>
          <strong>{{ safeDebug.historyRounds || '-' }}</strong>
        </div>
        <div>
          <span>推理强度</span>
          <strong>{{ safeDebug.reasoningEffort || '-' }}</strong>
        </div>
        <div>
          <span>本轮耗时</span>
          <strong>{{ durationText }}</strong>
        </div>
      </div>

      <div class="usage-cost-slot">
        <slot name="cost">
          <div class="usage-cost-card">
            <div>
              <span>费用粗估</span>
              <strong>{{ estimatedCostText }}</strong>
            </div>
            <small>按 DeepSeek V4 Flash 公开价格估算，实际扣费以供应商账单为准。</small>
          </div>
        </slot>
      </div>

      <div class="usage-wallet-slot">
        <slot name="wallet">
          <div class="usage-wallet-placeholder">
            <NuistSvgIcon icon="ri:wallet-3-line" :size="14" />
            <span>余额查询未接入</span>
          </div>
        </slot>
      </div>
    </div>

    <slot v-if="!collapsed" name="extra" />
  </aside>
</template>

<script setup lang="ts">
import { getMessageTokenUsage } from '../../composables/infra/message-usage'

type ContextUsageDebug = {
  promptTokens?: number
  completionTokens?: number
  reasoningTokens?: number
  totalTokens?: number
  cacheHitTokens?: number
  cacheMissTokens?: number
  cacheWriteTokens?: number
  contextUsedTokens?: number
  contextWindowTokens?: number
  contextSource?: string
  contextSnapshotStatus?: string
  estimatedContextTokens?: number
  contextRatio?: number
  runDurationMs?: number
  reasoningEffort?: string
  historyMessages?: number
  historyChars?: number
  historyRounds?: number
}

defineOptions({ name: 'ContextUsagePanel' })

const props = defineProps<{
  debug?: ContextUsageDebug
  messages?: any[]
}>()

const collapsed = ref(false)
const safeDebug = computed<Required<ContextUsageDebug>>(() => ({
  promptTokens: Number(props.debug?.promptTokens) || 0,
  completionTokens: Number(props.debug?.completionTokens) || 0,
  reasoningTokens: Number(props.debug?.reasoningTokens) || 0,
  totalTokens: Number(props.debug?.totalTokens) || 0,
  cacheHitTokens: Number(props.debug?.cacheHitTokens) || 0,
  cacheMissTokens: Number(props.debug?.cacheMissTokens) || 0,
  cacheWriteTokens: Number(props.debug?.cacheWriteTokens) || 0,
  contextUsedTokens: Number(props.debug?.contextUsedTokens) || 0,
  contextWindowTokens: Number(props.debug?.contextWindowTokens) || 0,
  contextSource: String(props.debug?.contextSource || ''),
  contextSnapshotStatus: String(props.debug?.contextSnapshotStatus || ''),
  estimatedContextTokens: Number(props.debug?.estimatedContextTokens) || 0,
  contextRatio: Number(props.debug?.contextRatio) || 0,
  runDurationMs: Number(props.debug?.runDurationMs) || 0,
  reasoningEffort: String(props.debug?.reasoningEffort || ''),
  historyMessages: Number(props.debug?.historyMessages) || 0,
  historyChars: Number(props.debug?.historyChars) || 0,
  historyRounds: Number(props.debug?.historyRounds) || 0
}))

const contextUsedTokens = computed(
  () => safeDebug.value.contextUsedTokens || safeDebug.value.estimatedContextTokens
)

const contextPercent = computed(() => {
  const ratio =
    safeDebug.value.contextWindowTokens > 0
      ? contextUsedTokens.value / safeDebug.value.contextWindowTokens
      : safeDebug.value.contextRatio
  return Math.max(0, Math.min(100, Math.round(ratio * 1000) / 10))
})

const contextPercentText = computed(() => `${contextPercent.value.toFixed(1)}%`)
const contextSummaryText = computed(() => {
  const used = contextUsedTokens.value
  const window = safeDebug.value.contextWindowTokens
  const label = safeDebug.value.contextSnapshotStatus === 'previous' ? '上一请求上下文' : '本轮上下文'
  if (used && window) return `${label} ${formatNumber(used)} / ${formatNumber(window)}`
  if (used) return `${label} ${formatNumber(used)} tokens`
  return '暂无上下文快照'
})
const contextSourceText = computed(() => {
  if (safeDebug.value.contextSource === 'usage') return '模型实测'
  if (safeDebug.value.contextSnapshotStatus === 'pending') return '本轮预估'
  if (safeDebug.value.contextSnapshotStatus === 'previous') return '上一快照'
  if (safeDebug.value.contextSource === 'estimate') return '字符估算'
  return '-'
})
const contextRingStyle = computed(() => ({
  '--context-percent': `${contextPercent.value}%`,
  '--context-color': contextColor.value
}))
const contextLevelClass = computed(() => {
  if (contextPercent.value >= 85) return 'is-danger'
  if (contextPercent.value >= 65) return 'is-warning'
  return 'is-safe'
})
const contextLevelText = computed(() => {
  if (contextPercent.value >= 85) return '偏高'
  if (contextPercent.value >= 65) return '注意'
  return '健康'
})
const contextTagType = computed<'success' | 'warning' | 'danger'>(() => {
  if (contextPercent.value >= 85) return 'danger'
  if (contextPercent.value >= 65) return 'warning'
  return 'success'
})
const contextColor = computed(() => {
  if (contextPercent.value >= 85) return 'var(--el-color-danger)'
  if (contextPercent.value >= 65) return 'var(--el-color-warning)'
  return 'var(--el-color-success)'
})

const tokenItems = computed(() => [
  { label: '会话输入', value: displayUsage.value.promptTokens, tone: 'prompt' },
  { label: '会话输出', value: displayUsage.value.completionTokens, tone: 'completion' },
  { label: '会话思考', value: displayUsage.value.reasoningTokens, tone: 'reasoning' },
  { label: '会话总计', value: displayUsage.value.totalTokens, tone: 'total' }
])

const usageTotal = computed(() => {
  const total = createEmptyUsage()
  for (const message of props.messages || []) {
    const usage = getMessageUsage(message)
    total.promptTokens += usage.promptTokens
    total.completionTokens += usage.completionTokens
    total.reasoningTokens += usage.reasoningTokens
    total.totalTokens += usage.totalTokens
    total.cacheHitTokens += usage.cacheHitTokens || 0
    total.cacheMissTokens += usage.cacheMissTokens || 0
    total.cacheWriteTokens += usage.cacheWriteTokens || 0
  }
  return total
})

const displayUsage = computed(() => {
  if (usageTotal.value.totalTokens > 0) return usageTotal.value
  return {
    promptTokens: safeDebug.value.promptTokens,
    completionTokens: safeDebug.value.completionTokens,
    reasoningTokens: safeDebug.value.reasoningTokens,
    totalTokens: safeDebug.value.totalTokens,
    cacheHitTokens: safeDebug.value.cacheHitTokens,
    cacheMissTokens: safeDebug.value.cacheMissTokens || safeDebug.value.promptTokens,
    cacheWriteTokens: safeDebug.value.cacheWriteTokens
  }
})

const estimatedCost = computed(() => {
  const usage = displayUsage.value
  const promptTokens = usage.promptTokens || 0
  const cacheHitTokens = usage.cacheHitTokens || 0
  const cacheWriteTokens = usage.cacheWriteTokens || 0
  const cacheMissTokens =
    usage.cacheMissTokens || Math.max(0, promptTokens - cacheHitTokens - cacheWriteTokens)
  const inputHitCost = (cacheHitTokens / 1_000_000) * 0.0028
  const inputMissCost = ((cacheMissTokens + cacheWriteTokens) / 1_000_000) * 0.14
  const outputCost = ((usage.completionTokens || 0) / 1_000_000) * 0.28
  return inputHitCost + inputMissCost + outputCost
})

const estimatedCostText = computed(() => {
  if (!displayUsage.value.totalTokens) return '-'
  const cost = estimatedCost.value
  if (cost > 0 && cost < 0.0001) return '< USD 0.0001'
  return `≈ USD ${cost.toFixed(4)}`
})

const durationText = computed(() => {
  const duration = safeDebug.value.runDurationMs
  if (!duration) return '-'
  if (duration < 1000) return `${duration}ms`
  return `${(duration / 1000).toFixed(1)}s`
})

const formatNumber = (value?: number) => {
  const num = Number(value) || 0
  return num ? num.toLocaleString('zh-CN') : '-'
}

const createEmptyUsage = () => ({
  promptTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
  totalTokens: 0,
  cacheHitTokens: 0,
  cacheMissTokens: 0,
  cacheWriteTokens: 0
})

const getMessageUsage = (message: any) => getMessageTokenUsage(message)
</script>

<style scoped lang="scss">
.context-usage-panel {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 62%, transparent);
  border-radius: 10px;
  background: rgb(255 255 255 / 50%);
  box-shadow: 0 0 30px rgb(0 0 0 / 10%);
  -webkit-backdrop-filter: blur(30px);
  backdrop-filter: blur(30px);
}

:global(.dark) .context-usage-panel {
  background: rgb(0 0 0 / 50%);
}

.context-usage-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 12px 14px 6px;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;

  :deep(.el-tag) {
    height: 20px;
    padding: 0 7px;
    border-radius: 4px;
    font-size: 10px;
    font-weight: 500;
  }

  strong {
    display: block;
    color: var(--el-text-color-primary);
    font-size: 13px;
    font-weight: 720;
    letter-spacing: 0.01em;
    line-height: 18px;
  }

  span {
    display: block;
    margin-top: 2px;
    color: var(--el-text-color-secondary);
    font-size: 10px;
    line-height: 15px;
  }
}

.context-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--el-text-color-placeholder);
}

.context-status-tag {
  height: 20px;
  padding: 0 7px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
  line-height: 18px;
}

.context-overview {
  display: grid;
  grid-template-columns: 74px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  padding: 10px 14px 12px;
}

.context-ring {
  display: grid;
  place-items: center;
  width: 70px;
  height: 70px;
  border-radius: 50%;
  background:
    radial-gradient(circle, var(--el-bg-color) 57%, transparent 58%),
    conic-gradient(
      var(--context-color) 0 var(--context-percent),
      var(--el-fill-color-light) var(--context-percent) 100%
    );
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--el-border-color) 34%, transparent),
    0 6px 14px color-mix(in srgb, var(--context-color) 12%, transparent);
}

.context-ring-inner {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--el-bg-color) 94%, transparent);
  text-align: center;

  strong {
    color: var(--el-text-color-primary);
    font-size: 14px;
    font-weight: 760;
    line-height: 17px;
  }

  span {
    color: var(--el-text-color-placeholder);
    font-size: 9px;
    font-weight: 500;
    line-height: 12px;
  }
}

.context-overview-meta {
  display: grid;
  gap: 8px;
  min-width: 0;

  div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 7px 9px;
    border: 1px solid color-mix(in srgb, var(--el-border-color-extra-light) 62%, transparent);
    border-radius: 7px;
    background: color-mix(in srgb, var(--el-fill-color-extra-light) 42%, var(--el-bg-color));
  }

  span {
    color: var(--el-text-color-placeholder);
    font-size: 10px;
    font-weight: 500;
    line-height: 14px;
  }

  strong {
    overflow: hidden;
    color: var(--el-text-color-primary);
    font-size: 11px;
    font-weight: 720;
    font-variant-numeric: tabular-nums;
    line-height: 15px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.usage-token-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 5px;
  padding: 10px 14px 11px;
}

.usage-token-item {
  min-width: 0;
  padding: 7px 5px 6px;
  border: 1px solid var(--token-border);
  border-radius: 7px;
  background: var(--token-bg);
  text-align: center;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42);

  span,
  strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    color: var(--token-label);
    font-size: 10px;
    font-weight: 560;
    line-height: 14px;
  }

  strong {
    margin-top: 2px;
    color: var(--token-value);
    font-size: 11.5px;
    font-weight: 760;
    font-variant-numeric: tabular-nums;
    line-height: 15px;
  }

  &.is-prompt {
    --token-bg: color-mix(in srgb, var(--el-color-primary-light-9) 74%, var(--el-bg-color));
    --token-border: color-mix(in srgb, var(--el-color-primary-light-7) 72%, transparent);
    --token-label: color-mix(in srgb, var(--el-color-primary) 58%, var(--el-text-color-secondary));
    --token-value: color-mix(in srgb, var(--el-color-primary) 72%, var(--el-text-color-primary));
  }

  &.is-completion {
    --token-bg: color-mix(in srgb, var(--el-color-success-light-9) 76%, var(--el-bg-color));
    --token-border: color-mix(in srgb, var(--el-color-success-light-7) 72%, transparent);
    --token-label: color-mix(in srgb, var(--el-color-success) 58%, var(--el-text-color-secondary));
    --token-value: color-mix(in srgb, var(--el-color-success) 72%, var(--el-text-color-primary));
  }

  &.is-reasoning {
    --token-bg: color-mix(in srgb, var(--el-color-warning-light-9) 76%, var(--el-bg-color));
    --token-border: color-mix(in srgb, var(--el-color-warning-light-7) 72%, transparent);
    --token-label: color-mix(in srgb, var(--el-color-warning) 62%, var(--el-text-color-secondary));
    --token-value: color-mix(in srgb, var(--el-color-warning) 76%, var(--el-text-color-primary));
  }

  &.is-total {
    --token-bg: color-mix(in srgb, var(--el-color-primary-light-8) 36%, var(--el-bg-color));
    --token-border: color-mix(in srgb, var(--el-color-primary-light-6) 56%, transparent);
    --token-label: color-mix(in srgb, var(--el-color-primary) 48%, var(--el-text-color-secondary));
    --token-value: color-mix(in srgb, var(--el-color-primary) 86%, var(--el-text-color-primary));
  }
}

.usage-meta-list {
  display: grid;
  gap: 4px;
  padding: 0 14px 11px;

  div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
    color: var(--el-text-color-secondary);
    font-size: 10px;
    line-height: 15px;
  }

  strong {
    overflow: hidden;
    max-width: 150px;
    color: var(--el-text-color-primary);
    font-size: 10px;
    font-weight: 640;
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.usage-wallet-slot {
  padding: 10px 14px 12px;
  border-top: 1px solid var(--el-border-color-extra-light);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--el-fill-color-extra-light) 20%, transparent),
    transparent
  );
}

.usage-cost-slot {
  padding: 0 14px 11px;
}

.usage-cost-card {
  padding: 8px 9px;
  border: 1px solid color-mix(in srgb, var(--el-color-warning-light-7) 52%, transparent);
  border-radius: 7px;
  background: color-mix(in srgb, var(--el-color-warning-light-9) 54%, var(--el-bg-color));

  div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  span {
    color: color-mix(in srgb, var(--el-color-warning) 62%, var(--el-text-color-secondary));
    font-size: 10px;
    font-weight: 600;
    line-height: 14px;
  }

  strong {
    color: color-mix(in srgb, var(--el-color-warning) 80%, var(--el-text-color-primary));
    font-size: 11px;
    font-weight: 760;
    font-variant-numeric: tabular-nums;
    line-height: 14px;
  }

  small {
    display: block;
    margin-top: 4px;
    color: var(--el-text-color-placeholder);
    font-size: 9px;
    line-height: 13px;
  }
}

.usage-wallet-placeholder {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--el-text-color-placeholder);
  font-size: 10px;
  line-height: 14px;
}
</style>
