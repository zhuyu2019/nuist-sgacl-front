<template>
  <div
    :class="[
      'tool-call-stack',
      {
        'is-preview-stack':
          Boolean(helpers.getToolPreviewChange(tool) || tool.previewError) &&
          expanded &&
          helpers.canExpandTool(tool)
      }
    ]"
  >
    <div
      :class="[
        'tool-call-row',
        'tool-call-card',
        tool.category || 'other',
        { quiet: helpers.isQuietTool(tool) }
      ]"
      @click="helpers.canExpandTool(tool) && $emit('toggle', tool)"
    >
      <div class="row-main">
        <NuistSvgIcon
          :icon="helpers.resolveToolIcon(tool)"
          :size="14"
          :class="['tool-icon', tool.category || 'other']"
        />
        <span class="tc-label">
          {{ helpers.getToolSummary(tool) }}
          <em v-if="helpers.getToolMeta(tool)" class="tc-meta">
            · {{ helpers.getToolMeta(tool) }}
          </em>
        </span>
        <span class="spacer" />
        <span v-if="helpers.isToolSettled(tool)" class="status">
          <span
            :class="[
              'status-badge',
              helpers.getToolStatusClass(tool),
              { compact: helpers.useCompactToolStatus(tool) }
            ]"
          >
            <NuistSvgIcon :icon="helpers.getToolStatusIcon(tool)" :size="12" />
            <template v-if="!helpers.useCompactToolStatus(tool)">
              {{ helpers.getToolStatusText(tool) }}
            </template>
          </span>
        </span>
        <span v-if="helpers.isToolRunning(tool)" class="status running">
          <NuistSvgIcon icon="ri:loader-4-line" :size="14" class="loading-icon" />
        </span>
        <NuistSvgIcon
          v-if="helpers.canExpandTool(tool)"
          :icon="expanded ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
          :size="16"
          class="expand-icon"
        />
      </div>
    </div>

    <div
      v-if="expanded && helpers.canExpandTool(tool)"
      :class="[
        'tool-call-detail-card',
        {
          'is-terminal-detail': helpers.isTerminalToolCall(tool),
          'is-preview-primary': Boolean(helpers.getToolPreviewChange(tool) || tool.previewError)
        }
      ]"
      @click.stop
    >
      <div
        v-if="!helpers.isTerminalToolCall(tool) && !helpers.isTaskToolCall(tool)"
        class="tool-detail-actions"
      >
        <ElTooltip
          v-if="helpers.getReadableContent(tool)"
          content="复制读取内容"
          placement="top"
          :show-after="300"
        >
          <NuistActionButton
            icon="ri:file-copy-2-line"
            :size="22"
            :icon-size="12"
            :bordered="false"
            shape="rounded"
            :radius="4"
            @click.stop="$emit('copy', helpers.getReadableContent(tool))"
          />
        </ElTooltip>
        <ElTooltip
          v-if="helpers.getToolAbsolutePath(tool)"
          content="打开文件"
          placement="top"
          :show-after="300"
        >
          <NuistActionButton
            icon="ri:file-text-line"
            :size="22"
            :icon-size="12"
            :bordered="false"
            shape="rounded"
            :radius="4"
            @click.stop="$emit('openPath', tool)"
          />
        </ElTooltip>
        <ElTooltip
          v-if="helpers.getToolAbsolutePath(tool)"
          content="打开所在目录"
          placement="top"
          :show-after="300"
        >
          <NuistActionButton
            icon="ri:folder-open-line"
            :size="22"
            :icon-size="12"
            :bordered="false"
            shape="rounded"
            :radius="4"
            @click.stop="$emit('openFolder', tool)"
          />
        </ElTooltip>
        <ElTooltip v-if="tool.result" content="复制原始结果" placement="top" :show-after="300">
          <NuistActionButton
            icon="ri:braces-line"
            :size="22"
            :icon-size="12"
            :bordered="false"
            shape="rounded"
            :radius="4"
            @click.stop="$emit('copy', tool.result || '')"
          />
        </ElTooltip>
      </div>

      <MessageNestedToolCalls
        v-if="helpers.shouldShowNestedPanel(tool)"
        :tool="tool"
        :helpers="helpers"
      />

      <div v-if="taskAutoSelectionPanel" class="task-auto-selection-card">
        <div class="task-auto-selection-header">
          <span class="task-auto-selection-icon">
            <NuistSvgIcon icon="ri:route-line" :size="14" />
          </span>
          <div class="task-auto-selection-title">
            <strong>需要选择子 Agent</strong>
            <em>{{ taskAutoSelectionPanel.failureLabel }}</em>
          </div>
        </div>
        <p v-if="taskAutoSelectionPanel.message" class="task-auto-selection-message">
          {{ taskAutoSelectionPanel.message }}
        </p>
        <p v-if="taskAutoSelectionPanel.guidance" class="task-auto-selection-guidance">
          {{ taskAutoSelectionPanel.guidance }}
        </p>
        <div v-if="taskAutoSelectionPanel.conflictIntents.length" class="task-auto-selection-intents">
          <span>冲突意图</span>
          <em v-for="intent in taskAutoSelectionPanel.conflictIntents" :key="intent">
            {{ intent }}
          </em>
        </div>
        <div v-if="taskAutoSelectionPanel.candidates.length" class="task-auto-selection-candidates">
          <div
            v-for="candidate in taskAutoSelectionPanel.candidates"
            :key="candidate.name"
            class="task-auto-selection-candidate"
          >
            <div class="candidate-main">
              <div class="candidate-title">
                <strong>{{ candidate.title || candidate.name }}</strong>
                <em>{{ candidate.name }}</em>
              </div>
              <div class="candidate-meta">
                <span v-if="candidate.score !== null">score={{ candidate.score }}</span>
                <span v-if="candidate.confidence">{{ candidate.confidence }}</span>
                <span v-for="tag in candidate.tags" :key="tag">{{ tag }}</span>
              </div>
            </div>
            <p v-if="candidate.description" class="candidate-description">
              {{ candidate.description }}
            </p>
            <p v-if="candidate.reason" class="candidate-reason">
              {{ candidate.reason }}
            </p>
            <button
              v-if="candidate.suggestedTask"
              type="button"
              class="candidate-copy"
              @click.stop="$emit('copy', candidate.suggestedTask)"
            >
              <NuistSvgIcon icon="ri:file-copy-2-line" :size="13" />
              <span>复制调用建议</span>
            </button>
          </div>
        </div>
        <div v-else class="task-auto-selection-empty">
          当前没有可展示候选，请补充更具体的任务说明后重试。
        </div>
      </div>

      <div
        v-if="helpers.getTaskAgentResult(tool)"
        class="task-agent-result message-markdown"
      >
        <div class="task-agent-result-title">
          <NuistSvgIcon icon="ri:verified-badge-line" :size="13" />
          <span>最终结论</span>
        </div>
        <MarkdownRender
          :content="helpers.getMarkdownContent(helpers.getTaskAgentResult(tool))"
          :final="true"
          :smooth-streaming="false"
          :max-live-nodes="320"
          :batch-rendering="true"
          :initial-render-batch-size="24"
          :render-batch-size="16"
          :render-batch-delay="8"
          :render-batch-budget-ms="4"
          :fade="true"
          :custom-id="customId"
          :custom-html-tags="['citation-ref']"
        />
      </div>

      <div
        v-if="
          !helpers.isTerminalToolCall(tool) &&
          (helpers.getToolAbsolutePath(tool) || helpers.getToolTargetPath(tool))
        "
        class="tool-detail-meta"
      >
        <NuistSvgIcon icon="ri:folder-3-line" :size="12" />
        <span>{{ helpers.getToolAbsolutePath(tool) || helpers.getToolTargetPath(tool) }}</span>
        <em v-if="helpers.getToolPreviewMeta(tool)">{{ helpers.getToolPreviewMeta(tool) }}</em>
      </div>

      <div
        v-if="helpers.getToolPreviewChange(tool) || tool.previewError"
        class="tool-preview-wrapper"
      >
        <ElScrollbar
          v-if="helpers.getToolPreviewChange(tool)"
          class="tool-preview-code"
          max-height="220px"
        >
          <div
            v-for="(line, lineIndex) in helpers.getToolPreviewDiffLines(tool)"
            :key="lineIndex"
            :class="['diff-line', helpers.getDiffLineClass(line)]"
          >
            {{ line || ' ' }}
          </div>
        </ElScrollbar>
        <div v-if="tool.previewError" class="tool-preview-error">
          <NuistSvgIcon icon="ri:error-warning-line" :size="13" />
          <span>{{ tool.previewError }}</span>
        </div>
      </div>

      <MessageTerminalToolDetail
        v-if="helpers.isTerminalToolCall(tool)"
        :tool="tool"
        :helpers="helpers"
        @copy="$emit('copy', $event)"
        @rerun="$emit('rerunTerminal', $event)"
        @diagnose="$emit('diagnoseTerminal', $event)"
      />

      <div
        v-if="
          !helpers.isTerminalToolCall(tool) &&
          !helpers.isTaskToolCall(tool) &&
          tool.result &&
          !helpers.getToolPreviewChange(tool) &&
          !tool.previewError
        "
        class="row-result-wrapper"
      >
        <ElScrollbar class="row-result" max-height="160px">
          {{ tool.result }}
        </ElScrollbar>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import MarkdownRender from 'markstream-vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import MessageNestedToolCalls from './MessageNestedToolCalls.vue'
import MessageTerminalToolDetail from './MessageTerminalToolDetail.vue'
import type { ToolCallItem, ToolRenderHelpers } from '../../../types/tools'

defineOptions({ name: 'MessageToolCallItem' })

const props = defineProps<{
  tool: ToolCallItem
  expanded: boolean
  helpers: ToolRenderHelpers
  customId?: string
}>()

const taskAutoSelectionPanel = computed(() => props.helpers.getTaskAutoSelectionPanel(props.tool))

defineEmits<{
  toggle: [tool: ToolCallItem]
  copy: [text: string]
  openPath: [tool: ToolCallItem]
  openFolder: [tool: ToolCallItem]
  rerunTerminal: [tool: ToolCallItem]
  diagnoseTerminal: [tool: ToolCallItem]
}>()
</script>

<style scoped lang="scss">
.tool-call-stack {
  display: grid;
  gap: 6px;

  &.is-preview-stack {
    gap: 0;

    .tool-call-row {
      border-bottom-color: transparent;
      border-radius: 8px 8px 0 0;
      background: color-mix(in srgb, var(--el-bg-color) 90%, var(--el-fill-color-extra-light));
    }

    .tool-call-detail-card {
      border-top: 0;
      border-radius: 0 0 8px 8px;
    }
  }
}

.tool-call-row {
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 76%, transparent);
  border-radius: 6px;
  background: color-mix(in srgb, var(--el-bg-color) 84%, transparent);
  cursor: default;
  transition:
    border-color 0.15s,
    background 0.15s;

  &.tool-call-card {
    width: 100%;
  }

  &:has(.expand-icon) {
    cursor: pointer;
  }

  &.quiet {
    border-color: transparent;
    background: transparent;

    .row-main {
      min-height: 26px;
      padding-top: 3px;
      padding-bottom: 3px;
      color: var(--el-text-color-placeholder);
    }

    .tc-label {
      color: var(--el-text-color-placeholder);
      font-weight: 400;
    }

    .status-badge {
      background: transparent;
    }
  }

  &:hover {
    border-color: color-mix(in srgb, var(--el-color-primary-light-5) 64%, transparent);
    background: color-mix(in srgb, var(--el-fill-color-extra-light) 86%, transparent);
  }
}

.row-main {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 5px 10px 5px 13px;
  transition: all 0.12s;
}

.tool-icon {
  flex-shrink: 0;
  color: color-mix(in srgb, var(--el-text-color-secondary) 88%, #667085);
}

.tc-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: color-mix(in srgb, var(--el-text-color-secondary) 90%, #667085);
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tc-meta {
  color: var(--el-text-color-placeholder);
  font-size: 11px;
  font-style: normal;
  font-weight: 400;
}

.spacer {
  flex: 1;
  min-width: 8px;
}

.status {
  display: flex;
  flex-shrink: 0;
  align-items: center;

  &.running {
    color: var(--el-color-warning);

    .loading-icon {
      animation: spin 1s linear infinite !important;
    }
  }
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

.expand-icon {
  flex-shrink: 0;
  color: var(--el-text-color-placeholder);
  transition: transform 0.2s;
}

.tool-call-detail-card {
  position: relative;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 78%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--el-bg-color) 94%, var(--el-fill-color-extra-light));

  &.is-preview-primary {
    padding-top: 8px;

    .diff-line {
      padding-right: 10px;
      padding-left: 10px;
    }
  }

  &.is-terminal-detail {
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
  }
}

.tool-detail-actions {
  display: inline-flex;
  float: right;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
  height: 24px;
  margin: -2px 0 6px 10px;
  padding: 0 2px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--el-bg-color) 88%, white);
  opacity: 1;
}

.task-agent-result {
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--el-color-success-light-7) 64%, var(--el-border-color));
  border-radius: 8px;
  background: color-mix(in srgb, var(--el-color-success-light-9) 58%, var(--el-bg-color));
}

.task-agent-result-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  color: var(--el-color-success);
  font-size: 12px;
  font-weight: 600;
}

.task-auto-selection-card {
  display: grid;
  gap: 8px;
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--el-color-warning-light-7) 70%, var(--el-border-color));
  border-radius: 8px;
  background: color-mix(in srgb, var(--el-color-warning-light-9) 56%, var(--el-bg-color));
}

.task-auto-selection-header,
.candidate-main,
.candidate-meta,
.task-auto-selection-intents,
.candidate-copy {
  display: flex;
  align-items: center;
}

.task-auto-selection-header {
  gap: 8px;
}

.task-auto-selection-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--el-color-warning-light-8) 78%, var(--el-bg-color));
  color: var(--el-color-warning);
}

.task-auto-selection-title {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;

  strong {
    color: var(--el-text-color-primary);
    font-size: 13px;
    font-weight: 650;
  }

  em {
    padding: 1px 6px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--el-color-warning-light-8) 80%, transparent);
    color: var(--el-color-warning);
    font-size: 11px;
    font-style: normal;
    white-space: nowrap;
  }
}

.task-auto-selection-message,
.task-auto-selection-guidance,
.candidate-description,
.candidate-reason,
.task-auto-selection-empty {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.55;
}

.task-auto-selection-guidance {
  color: color-mix(in srgb, var(--el-text-color-regular) 88%, var(--el-color-warning));
}

.task-auto-selection-intents {
  flex-wrap: wrap;
  gap: 6px;
  color: var(--el-text-color-placeholder);
  font-size: 11px;

  em {
    padding: 1px 6px;
    border: 1px solid color-mix(in srgb, var(--el-border-color) 72%, transparent);
    border-radius: 4px;
    background: color-mix(in srgb, var(--el-bg-color) 86%, transparent);
    color: var(--el-text-color-secondary);
    font-style: normal;
  }
}

.task-auto-selection-candidates {
  display: grid;
  gap: 7px;
}

.task-auto-selection-candidate {
  display: grid;
  gap: 6px;
  padding: 8px;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 62%, transparent);
  border-radius: 7px;
  background: color-mix(in srgb, var(--el-bg-color) 84%, transparent);
}

.candidate-main {
  justify-content: space-between;
  gap: 10px;
}

.candidate-title {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: 6px;
  min-width: 0;

  strong,
  em {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    color: var(--el-text-color-primary);
    font-size: 12px;
    font-weight: 650;
  }

  em {
    color: var(--el-text-color-placeholder);
    font-size: 11px;
    font-style: normal;
  }
}

.candidate-meta {
  flex: 0 0 auto;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  max-width: 46%;

  span {
    padding: 1px 5px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--el-fill-color-light) 70%, transparent);
    color: var(--el-text-color-secondary);
    font-size: 11px;
    line-height: 16px;
    white-space: nowrap;
  }
}

.candidate-reason {
  color: var(--el-text-color-placeholder);
}

.candidate-copy {
  justify-self: start;
  gap: 5px;
  min-height: 24px;
  padding: 0 8px;
  border: 1px solid color-mix(in srgb, var(--el-color-primary-light-6) 58%, var(--el-border-color));
  border-radius: 5px;
  background: color-mix(in srgb, var(--el-bg-color) 88%, transparent);
  color: var(--el-color-primary);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;

  &:hover {
    border-color: var(--el-color-primary-light-5);
    background: color-mix(in srgb, var(--el-color-primary-light-9) 68%, var(--el-bg-color));
  }
}

.tool-detail-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  margin: 0 0 8px;
  color: var(--el-text-color-secondary);
  font-size: 11px;

  span {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  em {
    flex: 0 0 auto;
    color: var(--el-text-color-placeholder);
    font-style: normal;
    white-space: nowrap;
  }
}

.tool-preview-wrapper,
.row-result-wrapper {
  clear: both;
  padding: 0;
}

.tool-preview-wrapper {
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 72%, transparent);
  border-radius: 6px;
  background: color-mix(in srgb, var(--el-bg-color) 96%, white);
}

.tool-preview-code {
  background: transparent;
  font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace;
  font-size: 11px;
  line-height: 18px;

  :deep(.el-scrollbar__wrap) {
    max-height: 220px;
  }

  :deep(.el-scrollbar__view) {
    display: grid;
    gap: 2px;
    min-width: max-content;
    padding: 6px 0;
  }
}

.diff-line {
  min-height: 18px;
  padding: 0 10px;
  white-space: pre;

  &.meta {
    background: color-mix(in srgb, var(--el-fill-color-light) 68%, transparent);
    color: #667085;
  }

  &.add {
    background: #ecfdf3;
    color: #067647;
  }

  &.remove {
    background: #fef3f2;
    color: #b42318;
  }

  &.context {
    color: var(--el-text-color-regular);
  }
}

.tool-preview-error {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--el-color-warning-light-7);
  border-radius: 6px;
  background: rgba(230, 162, 60, 0.08);
  color: var(--el-color-warning);
  font-size: 11px;
  line-height: 1.5;
}

.row-result-wrapper {
  margin-top: 8px;
}

.row-result {
  border: 1px solid color-mix(in srgb, var(--el-border-color) 72%, transparent);
  border-radius: 6px;
  background: color-mix(in srgb, var(--el-bg-color) 96%, white);
  color: var(--el-text-color-regular);
  font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;

  :deep(.el-scrollbar__view) {
    padding: 8px 12px;
  }

  :deep(.el-scrollbar__wrap) {
    max-height: 160px;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
