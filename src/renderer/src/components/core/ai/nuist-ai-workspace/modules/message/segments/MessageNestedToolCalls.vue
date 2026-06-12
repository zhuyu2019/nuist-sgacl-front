<template>
  <div class="nested-tool-calls">
    <div class="nested-tool-title">
      <NuistSvgIcon icon="ri:node-tree-line" :size="13" />
      <span>{{ helpers.getNestedPanelTitle(tool) }}</span>
      <em v-if="helpers.getTaskAgentMeta(tool)">{{ helpers.getTaskAgentMeta(tool) }}</em>
    </div>
    <div
      v-for="subCall in nestedToolCalls"
      :key="subCall.id"
      class="nested-tool-call"
    >
      <div class="nested-tool-row">
        <NuistSvgIcon
          :icon="helpers.resolveToolIcon(subCall)"
          :size="13"
          :class="['tool-icon', subCall.category || 'other']"
        />
        <span class="nested-tool-label">{{ helpers.getToolSummary(subCall) }}</span>
        <em v-if="helpers.getToolMeta(subCall)" class="nested-tool-meta">
          {{ helpers.getToolMeta(subCall) }}
        </em>
        <span :class="['status-badge', helpers.getToolStatusClass(subCall), 'compact']">
          <NuistSvgIcon :icon="helpers.getToolStatusIcon(subCall)" :size="12" />
        </span>
      </div>
    </div>
    <div
      v-for="(detail, index) in fallbackToolDetails"
      :key="`detail-${index}-${detail.name}`"
      class="nested-tool-call"
    >
      <div class="nested-tool-row">
        <NuistSvgIcon
          :icon="detail.success ? 'ri:checkbox-circle-line' : 'ri:close-circle-line'"
          :size="13"
          :class="['tool-icon', detail.success ? 'is-success' : 'is-error']"
        />
        <span class="nested-tool-label">{{ detail.name }}</span>
        <em class="nested-tool-meta">{{ detail.duration.toFixed(1) }}s</em>
      </div>
    </div>
    <div
      v-if="showEmptyTrace"
      class="nested-tool-empty"
    >
      子 Agent 暂无工具调用轨迹，可能正在思考或已直接给出结论。
    </div>
  </div>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { ToolCallItem, ToolRenderHelpers } from '../../../types/tools'

defineOptions({ name: 'MessageNestedToolCalls' })

const props = defineProps<{
  tool: ToolCallItem
  helpers: ToolRenderHelpers
}>()

const nestedToolCalls = computed(() => props.helpers.getNestedToolCalls(props.tool))
const toolCallsDetail = computed(() =>
  Array.isArray(props.tool.toolCallsDetail) ? props.tool.toolCallsDetail : []
)
const fallbackToolDetails = computed(() =>
  nestedToolCalls.value.length
    ? []
    : toolCallsDetail.value
        .filter((detail: any) => detail?.name)
        .map((detail: any) => ({
          name: String(detail.name),
          duration: Number(detail.duration) || 0,
          success: detail.success !== false
        }))
)
const showEmptyTrace = computed(
  () =>
    props.helpers.isTaskToolCall(props.tool) &&
    !nestedToolCalls.value.length &&
    !fallbackToolDetails.value.length
)
</script>

<style scoped lang="scss">
.nested-tool-calls {
  display: grid;
  gap: 7px;
  margin-bottom: 10px;
  padding: 9px;
  border: 1px dashed color-mix(in srgb, var(--el-border-color) 78%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--el-fill-color-extra-light) 68%, transparent);
}

.nested-tool-title,
.nested-tool-row {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--el-text-color-secondary);
}

.nested-tool-row .tool-icon {
  color: currentcolor;

  &.is-success {
    color: var(--el-color-success);
  }

  &.is-error {
    color: var(--el-color-danger);
  }
}

.nested-tool-title {
  justify-content: flex-start;
  min-width: 0;
  color: var(--el-text-color-placeholder);
  font-size: 11px;

  span {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  em {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    color: var(--el-text-color-placeholder);
    font-style: normal;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.nested-tool-call {
  display: grid;
  gap: 6px;
  padding: 7px 8px;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 58%, transparent);
  border-radius: 7px;
  background: color-mix(in srgb, var(--el-bg-color) 84%, transparent);
}

.nested-tool-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: currentcolor;
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nested-tool-meta {
  max-width: 180px;
  overflow: hidden;
  color: var(--el-text-color-placeholder);
  font-size: 11px;
  font-style: normal;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nested-tool-empty {
  padding: 7px 8px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--el-bg-color) 78%, transparent);
  color: var(--el-text-color-placeholder);
  font-size: 12px;
  line-height: 1.5;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 7px;
  border-radius: 4px;
  font-size: 11px;
  white-space: nowrap;

  &.is-done {
    background: var(--el-color-success-light-9);
    color: var(--el-color-success);
  }

  &.is-waiting {
    background: var(--el-color-warning-light-9);
    color: var(--el-color-warning);
  }

  &.is-rejected,
  &.is-error {
    background: var(--el-color-danger-light-9);
    color: var(--el-color-danger);
  }

  &.compact {
    gap: 0;
    padding: 0;
    background: transparent;
    color: var(--el-text-color-placeholder);
  }
}
</style>
