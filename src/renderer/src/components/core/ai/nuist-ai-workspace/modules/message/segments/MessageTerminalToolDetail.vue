<template>
  <div class="terminal-card terminal-tool-card">
    <div class="terminal-card-body">
      <div class="terminal-line">
        <span class="terminal-prompt">$</span>
        <span class="terminal-command" :title="helpers.getTerminalCommand(tool)">
          {{ helpers.getTerminalCommandPreview(tool) }}
        </span>
        <span
          v-if="helpers.getTerminalExitCode(tool) != null"
          :class="['terminal-exit', helpers.getTerminalExitCode(tool) !== 0 ? 'error' : '']"
        >
          exit {{ helpers.getTerminalExitCode(tool) }}
        </span>
        <div class="terminal-actions">
          <ElTooltip content="复制命令" placement="top" :show-after="300">
            <NuistActionButton
              icon="ri:file-copy-line"
              :size="22"
              :icon-size="12"
              :bordered="false"
              shape="rounded"
              :radius="4"
              @click.stop="$emit('copy', helpers.getTerminalCommand(tool))"
            />
          </ElTooltip>
          <ElTooltip
            v-if="helpers.getTerminalOutput(tool)"
            content="复制输出"
            placement="top"
            :show-after="300"
          >
            <NuistActionButton
              icon="ri:terminal-box-line"
              :size="22"
              :icon-size="12"
              :bordered="false"
              shape="rounded"
              :radius="4"
              @click.stop="$emit('copy', helpers.getTerminalOutput(tool))"
            />
          </ElTooltip>
          <ElTooltip
            v-if="helpers.getTerminalStderr(tool)"
            content="复制错误"
            placement="top"
            :show-after="300"
          >
            <NuistActionButton
              icon="ri:error-warning-line"
              :size="22"
              :icon-size="12"
              :bordered="false"
              shape="rounded"
              :radius="4"
              @click.stop="$emit('copy', helpers.getTerminalStderr(tool))"
            />
          </ElTooltip>
          <ElTooltip content="重新执行" placement="top" :show-after="300">
            <NuistActionButton
              icon="ri:restart-line"
              :size="22"
              :icon-size="12"
              :bordered="false"
              shape="rounded"
              :radius="4"
              @click.stop="$emit('rerun', tool)"
            />
          </ElTooltip>
          <ElTooltip
            v-if="
              (helpers.getTerminalExitCode(tool) != null &&
                helpers.getTerminalExitCode(tool) !== 0) ||
              helpers.getTerminalStderr(tool)
            "
            content="分析错误"
            placement="top"
            :show-after="300"
          >
            <NuistActionButton
              icon="ri:stethoscope-line"
              :size="22"
              :icon-size="12"
              :bordered="false"
              shape="rounded"
              :radius="4"
              @click.stop="$emit('diagnose', tool)"
            />
          </ElTooltip>
        </div>
      </div>
      <div v-if="helpers.getTerminalWorkdir(tool)" class="terminal-workdir">
        <NuistSvgIcon icon="ri:folder-3-line" :size="12" />
        <span>{{ helpers.getTerminalWorkdir(tool) }}</span>
      </div>
      <div v-if="helpers.getTerminalOutput(tool)" class="terminal-output">
        <ElScrollbar max-height="300px">
          <pre><code>{{ helpers.getTerminalOutput(tool) }}</code></pre>
        </ElScrollbar>
      </div>
      <div
        v-if="helpers.getTerminalStderr(tool)"
        :class="[
          'terminal-output',
          helpers.getTerminalExitCode(tool) === 0 ? 'stderr-normal' : 'stderr'
        ]"
      >
        <ElScrollbar max-height="300px">
          <pre><code>{{ helpers.getTerminalStderr(tool) }}</code></pre>
        </ElScrollbar>
      </div>
      <div
        v-if="!helpers.hasTerminalResult(tool) && helpers.isTerminalPending(tool)"
        class="terminal-waiting"
      >
        等待执行...
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import type { ToolCallItem, ToolRenderHelpers } from '../../../types/tools'

defineOptions({ name: 'MessageTerminalToolDetail' })

defineProps<{
  tool: ToolCallItem
  helpers: ToolRenderHelpers
}>()

defineEmits<{
  copy: [text: string]
  rerun: [tool: ToolCallItem]
  diagnose: [tool: ToolCallItem]
}>()
</script>

<style scoped lang="scss">
.terminal-card {
  width: 100%;
  margin-bottom: 0;
}

.terminal-card-body {
  position: relative;
  margin-top: 0;
  padding: 10px 14px;
  overflow: hidden;
  border-radius: 6px;
  background: #0d1117;
  font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace;
}

.terminal-actions {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 2px;
  margin-left: auto;
  padding: 2px;
  border-radius: 5px;
  background: #0d1117;
  opacity: 1;
}

.terminal-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 26px;
  margin-bottom: 8px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
}

.terminal-prompt {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  color: #00ff00;
  font-size: 13px;
  line-height: 22px;
  user-select: none;
}

.terminal-command {
  display: inline-flex;
  flex: 1 1 auto;
  align-items: center;
  min-width: 0;
  height: 22px;
  overflow: hidden;
  color: #e0e0e0;
  font-size: 13px;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.terminal-exit {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  height: 22px;
  color: #8b949e;
  font-size: 11px;
  line-height: 22px;
  white-space: nowrap;

  &.error {
    color: #ff5555;
  }
}

.terminal-workdir {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: #8b949e;
  font-size: 11px;

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.terminal-output {
  margin-top: 8px;
  border: 1px solid rgb(255 255 255 / 8%);
  border-radius: 5px;
  background: rgb(255 255 255 / 3%);
  color: #c9d1d9;

  &.stderr {
    border-color: rgb(248 81 73 / 30%);
    background: rgb(248 81 73 / 8%);
    color: #ffb4ae;
  }

  &.stderr-normal {
    border-color: rgb(230 162 60 / 26%);
    background: rgb(230 162 60 / 7%);
    color: #f0c674;
  }

  pre {
    margin: 0;
    padding: 9px 10px;
    font-size: 12px;
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: break-word;
  }
}

.terminal-waiting {
  color: #8b949e;
  font-size: 12px;
}
</style>
