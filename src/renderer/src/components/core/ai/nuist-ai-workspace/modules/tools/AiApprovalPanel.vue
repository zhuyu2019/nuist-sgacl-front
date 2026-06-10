<template>
  <section
    v-if="approvals.length"
    class="ai-approval-panel"
    :class="{ compact }"
    aria-label="待确认工具调用"
  >
    <div v-for="approval in approvals" :key="approval.approvalId" class="ai-approval-card">
      <div class="ai-approval-card__header">
        <div class="ai-approval-card__title">
          <NuistSvgIcon icon="ri:shield-check-line" :size="15" />
          <span>{{ approval.label || '工具调用需要确认' }}</span>
        </div>
        <span class="ai-approval-card__meta">{{ getRiskLabel(approval) }}</span>
      </div>

      <p class="ai-approval-card__text">
        模型请求继续执行
        <strong>{{ approval.name || 'tool' }}</strong>
        ，请确认是否允许。本次选择会写回当前工具状态，消息链中只保留执行痕迹。
      </p>

      <div class="ai-approval-card__footer">
        <span class="ai-approval-card__hint">{{ getApprovalHint(approval) }}</span>
        <div class="ai-approval-card__actions">
          <button
            type="button"
            class="ai-approval-btn reject"
            @click="emit('resolveApproval', approval.approvalId, false, false)"
          >
            拒绝
          </button>
          <button
            v-if="canRememberApproval(approval)"
            type="button"
            class="ai-approval-btn remember"
            @click="emit('resolveApproval', approval.approvalId, true, true)"
          >
            允许并记住
          </button>
          <button
            type="button"
            class="ai-approval-btn allow"
            @click="emit('resolveApproval', approval.approvalId, true, false)"
          >
            允许
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { ActiveToolApprovalItem } from '../../composables/infra/message-events'

defineOptions({ name: 'AiApprovalPanel' })

withDefaults(
  defineProps<{
    approvals: ActiveToolApprovalItem[]
    compact?: boolean
  }>(),
  {
    compact: false
  }
)

const emit = defineEmits<{
  resolveApproval: [approvalId: string, approved: boolean, remember?: boolean]
}>()

const getRiskLabel = (approval: ActiveToolApprovalItem): string => {
  const risk = String(approval.risk || '').toLowerCase()
  if (approval.readOnly) return '只读确认'
  if (risk.includes('delete') || risk.includes('danger')) return '高风险'
  if (risk.includes('write') || risk.includes('edit')) return '写入风险'
  if (risk.includes('terminal') || risk.includes('command')) return '命令风险'
  return '需要确认'
}

const getApprovalHint = (approval: ActiveToolApprovalItem): string => {
  if (approval.callId) return `调用 ID：${approval.callId}`
  return '确认后模型会继续本轮执行'
}

const canRememberApproval = (approval: ActiveToolApprovalItem): boolean => {
  if (approval.readOnly) return false
  const risk = String(approval.risk || '').toLowerCase()
  return !/(high|danger|危险|高风险)/.test(risk)
}
</script>

<style scoped lang="scss">
.ai-approval-panel {
  display: grid;
  gap: 10px;
  box-sizing: border-box;
  width: 100%;
  padding: 0 24px;
  margin: 0 0 10px;

  &.compact {
    padding: 0 12px;
    margin-bottom: 8px;

    .ai-approval-card {
      width: 100%;
      padding: 10px;
    }
  }
}

.ai-approval-card {
  display: grid;
  gap: 10px;
  box-sizing: border-box;
  width: 90%;
  margin: 0 auto;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--el-color-warning-light-5) 58%, transparent);
  border-radius: 14px;
  background:
    linear-gradient(
      135deg,
      color-mix(in srgb, var(--el-color-warning-light-9) 74%, transparent),
      color-mix(in srgb, var(--el-bg-color) 92%, transparent)
    );
  box-shadow: 0 16px 44px color-mix(in srgb, var(--el-color-warning) 12%, transparent);
  backdrop-filter: blur(16px);
}

.ai-approval-card__header,
.ai-approval-card__footer,
.ai-approval-card__actions,
.ai-approval-card__title {
  display: flex;
  align-items: center;
}

.ai-approval-card__header,
.ai-approval-card__footer {
  justify-content: space-between;
  gap: 10px;
}

.ai-approval-card__title {
  gap: 7px;
  min-width: 0;
  color: var(--el-text-color-primary);
  font-size: 13px;
  font-weight: 700;
}

.ai-approval-card__title span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-approval-card__meta {
  flex: 0 0 auto;
  padding: 3px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--el-color-warning-light-8) 72%, transparent);
  color: var(--el-color-warning-dark-2);
  font-size: 11px;
  font-weight: 700;
}

.ai-approval-card__text {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.55;

  strong {
    color: var(--el-text-color-primary);
    font-weight: 700;
  }
}

.ai-approval-card__hint {
  min-width: 0;
  overflow: hidden;
  color: var(--el-text-color-placeholder);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-approval-card__actions {
  flex: 0 0 auto;
  gap: 8px;
}

.ai-approval-btn {
  height: 30px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: 9px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;
  transition:
    color 0.15s ease,
    background 0.15s ease,
    border-color 0.15s ease,
    transform 0.15s ease;

  &:hover {
    transform: translateY(-1px);
  }

  &.allow {
    background: var(--el-color-primary);
    color: #fff;
  }

  &.remember {
    border-color: color-mix(in srgb, var(--el-color-primary-light-5) 68%, transparent);
    background: color-mix(in srgb, var(--el-color-primary-light-9) 82%, transparent);
    color: var(--el-color-primary);
  }

  &.reject {
    border-color: color-mix(in srgb, var(--el-color-danger-light-5) 68%, transparent);
    background: color-mix(in srgb, var(--el-color-danger-light-9) 82%, transparent);
    color: var(--el-color-danger);
  }
}

@media (max-width: 720px) {
  .ai-approval-panel {
    padding: 0 12px;
  }

  .ai-approval-card {
    width: 100%;
  }

  .ai-approval-card__footer {
    align-items: stretch;
    flex-direction: column;
  }

  .ai-approval-card__actions {
    justify-content: flex-end;
  }
}
</style>
