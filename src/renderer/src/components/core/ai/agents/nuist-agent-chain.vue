<template>
  <div class="agent-chain">
    <ChainSegment v-if="beforeThinking" branch dot-color="blue">
      <!-- 思考（工具调用前） -->
      <div class="chain-block">
        <div class="chain-block-header" @click="showBefore = !showBefore">
          <NuistSvgIcon icon="ri:atom-line" :size="16" />
          <span>{{ showBefore ? '收起思考过程' : '查看思考过程' }}</span>
          <span v-if="hasAgentThinking" class="agent-thinking-tag">子助手思考中</span>
          <NuistSvgIcon
            :icon="showBefore ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
            :size="16"
          />
        </div>
        <ElScrollbar
          v-show="showBefore"
          :class="['chain-block-content', { 'agent-thinking-content': hasAgentThinking }]"
          max-height="300px"
        >
          {{ beforeThinking }}
        </ElScrollbar>
      </div>
    </ChainSegment>

    <ChainSegment v-if="mergedToolCalls.length" branch dot-color="blue">
      <!-- 工具调用 -->
      <div class="chain-block">
        <div class="chain-block-header" @click="showTools = !showTools">
          <NuistSvgIcon icon="ri:tools-line" :size="16" />
          <span>工具调用</span>
          <span class="header-status">{{ mergedToolCalls.length }} 项</span>
          <span
            v-if="totalDuration"
            class="stat-badge"
            @click.stop="showStatsDetail = !showStatsDetail"
            >{{ totalDuration }}</span
          >
          <span
            v-if="totalTokens"
            class="stat-badge"
            @click.stop="showStatsDetail = !showStatsDetail"
            >{{ totalTokens }}</span
          >
          <NuistSvgIcon
            :icon="showTools ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
            :size="16"
          />
        </div>
        <!-- 统计详情展开面板 -->
        <div class="stats-detail-panel" :class="{ 'is-open': showStatsDetail }">
          <div class="stats-summary-grid">
            <div class="stats-summary-item">
              <span class="stats-label">总耗时</span>
              <span class="stats-value">{{ totalDuration || '0s' }}</span>
            </div>
            <div class="stats-summary-item">
              <span class="stats-label">输入</span>
              <span class="stats-value">{{ inputTokens }}</span>
            </div>
            <div class="stats-summary-item">
              <span class="stats-label">输出</span>
              <span class="stats-value">{{ outputTokens }}</span>
            </div>
          </div>
          <div v-if="props.toolCallsDetail?.length" class="stats-tool-list">
            <div class="stats-tool-list-title">工具调用</div>
            <div v-for="(d, i) in props.toolCallsDetail" :key="i" class="stats-tool-item">
              <NuistSvgIcon
                :icon="d.success ? 'ri:checkbox-circle-line' : 'ri:close-circle-line'"
                :size="13"
                class="stats-tool-status"
                :class="d.success ? 'is-success' : 'is-error'"
              />
              <span class="stats-tool-name">{{ d.name }}</span>
              <span class="is-spacer" />
              <span class="stats-tool-duration">{{ d.duration.toFixed(1) }}s</span>
            </div>
          </div>
        </div>
        <div v-show="showTools" class="chain-block-body">
          <div
            v-for="(tc, i) in mergedToolCalls"
            :key="i"
            class="chain-tool-row"
            @click="toggleTool(i)"
          >
            <div class="chain-row-main">
              <NuistSvgIcon icon="ri:tools-line" :size="14" class="tool-icon" />
              <span class="chain-tc-label">{{ tc.name }}</span>
              <span class="chain-tc-args">{{ tc.args }}</span>
              <span class="spacer" />
              <span v-if="tc.result" class="status-badge is-done">
                <NuistSvgIcon icon="ri:check-line" :size="12" /> 完成
              </span>
              <NuistSvgIcon
                v-if="tc.result"
                :icon="toolOpen[i] ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
                :size="14"
                class="expand-icon"
              />
            </div>
            <ElScrollbar
              v-if="toolOpen[i] && tc.result"
              class="chain-row-result"
              max-height="120px"
              @click.stop
            >
              {{ tc.result }}
            </ElScrollbar>
          </div>
        </div>
      </div>
    </ChainSegment>

    <ChainSegment v-if="afterThinking" branch dot-color="blue">
      <!-- 思考（工具调用后） -->
      <div class="chain-block">
        <div class="chain-block-header" @click="showAfter = !showAfter">
          <NuistSvgIcon icon="ri:atom-line" :size="16" />
          <span>{{ showAfter ? '收起思考过程' : '查看思考过程' }}</span>
          <NuistSvgIcon
            :icon="showAfter ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
            :size="16"
          />
        </div>
        <ElScrollbar v-show="showAfter" class="chain-block-content" max-height="300px">
          {{ afterThinking }}
        </ElScrollbar>
      </div>
    </ChainSegment>

    <!-- 终端命令执行 -->
    <template v-for="(seg, i) in segments || []" :key="i">
      <ChainSegment branch dot-color="blue">
        <div class="chain-block">
          <div class="chain-block-header" @click="toggleTerminal(i)">
            <NuistSvgIcon icon="ri:terminal-box-line" :size="16" />
            <span>{{ seg.description || seg.command }}</span>
            <span class="header-status">{{
              seg.status === 'done' ? '已完成' : seg.status === 'error' ? '失败' : '等待确认'
            }}</span>
            <span v-if="seg.duration" class="stat-badge">{{ seg.duration }}s</span>
            <NuistSvgIcon
              :icon="terminalOpen[i] !== false ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
              :size="16"
            />
          </div>
          <div v-show="terminalOpen[i] !== false" class="terminal-content">
            <div class="terminal-header">
              <span class="terminal-prompt">$ {{ seg.command }}</span>
              <span
                v-if="seg.exitCode != null"
                class="terminal-exit-code"
                :class="{ error: seg.exitCode !== 0 }"
              >
                exit {{ seg.exitCode }}
              </span>
            </div>
            <pre v-if="seg.output" class="terminal-output"><code>{{ seg.output }}</code></pre>
            <pre
              v-if="seg.stderr"
              class="terminal-output stderr"
            ><code>{{ seg.stderr }}</code></pre>
            <div
              v-if="!seg.output && !seg.stderr && seg.status === 'pending'"
              class="terminal-pending"
            >
              等待执行...
            </div>
          </div>
        </div>
      </ChainSegment>
    </template>

    <!-- 回复 -->
    <div v-if="mergedReply" class="chain-reply">
      {{ mergedReply }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive } from 'vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import ChainSegment from '@/components/core/ai/shared/ChainSegment.vue'

interface AgentTerminalSegment {
  type: 'terminal'
  command: string
  output?: string
  stderr?: string
  exitCode?: number | null
  status: 'pending' | 'running' | 'done' | 'error'
  description?: string
  duration?: number
}

const props = defineProps<{
  messages: Api.AiManage.AgentMessage[]
  toolCallsDetail?: Api.AiManage.ToolCallDetail[]
  segments?: AgentTerminalSegment[]
}>()

const showBefore = ref(true)
const showTools = ref(true)
const showAfter = ref(true)
const toolOpen = reactive<Record<number, boolean>>({})
const terminalOpen = reactive<Record<number, boolean>>({})

function toggleTool(i: number) {
  toolOpen[i] = !toolOpen[i]
}

function toggleTerminal(i: number) {
  terminalOpen[i] = !terminalOpen[i]
}

const hasAgentThinking = computed(() => {
  return props.messages.some((m: any) => m.isAgentThinking === true)
})

const beforeThinking = computed(() => {
  const msgs = props.messages
  const idx = msgs.findIndex((m) => m.role === 'assistant' && m.reasoning_content)
  if (idx === -1) return ''
  return msgs[idx].reasoning_content || ''
})

const allToolsDone = computed(() => {
  const calls = mergedToolCalls.value
  return calls.length > 0 && calls.every((tc) => tc.result)
})

const afterThinking = computed(() => {
  const msgs = props.messages
  const afterIdx = msgs.findLastIndex((m) => m.role === 'tool')
  if (afterIdx === -1) return ''
  if (!allToolsDone.value) return ''
  const parts = msgs
    .slice(afterIdx + 1)
    .filter((m) => m.role === 'assistant' && m.reasoning_content)
    .map((m) => m.reasoning_content)
  return parts.length ? parts.join('\n\n') : ''
})

const mergedToolCalls = computed(() => {
  const toolMap = new Map<string, { name: string; args: string; result: string }>()
  for (const m of props.messages) {
    if (m.role === 'assistant' && m.tool_calls) {
      for (const tc of m.tool_calls) {
        const id = tc.id || tc.function?.name + Math.random()
        toolMap.set(id, {
          name: tc.function?.name || '',
          args: tc.function?.arguments || '',
          result: ''
        })
      }
    }
    if (m.role === 'tool') {
      const callId = (m as { tool_call_id?: string }).tool_call_id
      if (callId && toolMap.has(callId)) {
        toolMap.get(callId)!.result = m.content || ''
      }
    }
  }
  return Array.from(toolMap.values())
})

const totalDuration = computed(() => {
  if (!props.toolCallsDetail || props.toolCallsDetail.length === 0) return ''
  const total = props.toolCallsDetail.reduce((sum, d) => sum + (d.duration || 0), 0)
  return total.toFixed(1) + 's'
})

const totalTokens = computed(() => {
  if (!props.toolCallsDetail || props.toolCallsDetail.length === 0) return ''
  const total = props.toolCallsDetail.reduce((sum, d) => {
    return sum + (d.tokens?.input_tokens || 0) + (d.tokens?.output_tokens || 0)
  }, 0)
  if (total === 0) return ''
  if (total >= 1000) return (total / 1000).toFixed(1) + 'k'
  return String(total)
})

const showStatsDetail = ref(false)

const inputTokens = computed(() => {
  if (!props.toolCallsDetail || props.toolCallsDetail.length === 0) return '0'
  const total = props.toolCallsDetail.reduce((sum, d) => sum + (d.tokens?.input_tokens || 0), 0)
  if (total >= 1000) return (total / 1000).toFixed(1) + 'k'
  return String(total)
})

const outputTokens = computed(() => {
  if (!props.toolCallsDetail || props.toolCallsDetail.length === 0) return '0'
  const total = props.toolCallsDetail.reduce((sum, d) => sum + (d.tokens?.output_tokens || 0), 0)
  if (total >= 1000) return (total / 1000).toFixed(1) + 'k'
  return String(total)
})

const mergedReply = computed(() => {
  const msgs = props.messages
  const afterIdx = msgs.findLastIndex((m) => m.role === 'tool')
  if (afterIdx === -1) {
    return msgs
      .filter((m) => m.role === 'assistant' && m.content)
      .map((m) => m.content)
      .join('\n\n')
  }
  if (!allToolsDone.value) return ''
  return msgs
    .slice(afterIdx + 1)
    .filter((m) => m.role === 'assistant' && m.content)
    .map((m) => m.content)
    .join('\n\n')
})
</script>

<style scoped lang="scss">
.agent-chain {
  position: relative;
  margin-left: 8px;
  padding-left: 0;
  font-size: 13px;
  line-height: 1.6;

  .chain-block {
    position: relative;
    margin: 1px 0;

    .chain-block-header {
      display: flex;
      align-items: center;
      gap: 6px;
      position: relative;
      padding: 4px 20px 4px 0;
      font-size: 12px;
      color: var(--el-text-color-secondary);
      cursor: pointer;
      user-select: none;
      &:hover {
        color: var(--el-color-primary);
      }
      .header-status {
        margin-left: auto;
        flex-shrink: 0;
        font-size: 11px;
        font-weight: 400;
        color: var(--el-text-color-placeholder);
      }

      .agent-thinking-tag {
        flex-shrink: 0;
        margin-left: 4px;
        padding: 1px 6px;
        border-radius: 3px;
        font-size: 10px;
        line-height: 1.6;
        color: var(--el-color-warning);
        white-space: nowrap;
        background: var(--el-color-warning-light-9);
      }

      .stat-badge {
        flex-shrink: 0;
        margin-left: 4px;
        padding: 1px 6px;
        border-radius: 3px;
        font-size: 10px;
        line-height: 1.6;
        color: var(--el-color-info);
        white-space: nowrap;
        background: var(--el-color-info-light-9);
      }

      > :last-child {
        position: absolute;
        top: 50%;
        right: 0;
        flex-shrink: 0;
        margin-left: 0;
        transform: translateY(-50%);
      }

      &:has(.header-status) > :last-child {
        margin-left: 0;
      }
    }

    .chain-block-content {
      padding: 5px;
      font-size: 11px;
      line-height: 1.6;
      color: var(--nuist-gray-500);
      white-space: pre-wrap;
      word-break: break-word;
      border: 1px solid var(--nuist-gray-200);
      border-radius: 6px;
      background: none;
    }
  }

  // 保持头部与展开片段一致，不额外显示底色和边框
  .chain-block-header {
    background: transparent !important;
  }

  .chain-tool-row {
    cursor: pointer;

    .chain-row-main {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 7px 12px 7px 10px;
      border-left: 3px solid transparent;
      transition: all 0.12s;
    }

    &:hover .chain-row-main {
      border-left-color: var(--el-color-primary-light-5);
      background: var(--el-fill-color);
      border-radius: 0 6px 6px 0;
    }

    .tool-icon {
      flex-shrink: 0;
      color: var(--el-text-color-placeholder);
    }

    .chain-tc-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--el-text-color-primary);
      white-space: nowrap;
    }

    .chain-tc-args {
      font-size: 11px;
      color: var(--el-text-color-placeholder);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: monospace;
      flex: 1;
      margin-right: 4px;
    }

    .spacer {
      flex: 1;
      min-width: 8px;
    }

    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      font-size: 11px;
      padding: 1px 7px;
      border-radius: 4px;
      white-space: nowrap;
      flex-shrink: 0;
      &.is-done {
        background: var(--el-color-success-light-9);
        color: var(--el-color-success);
      }
    }

    .agent-thinking-tag {
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 3px;
      background: var(--el-color-warning-light-9);
      color: var(--el-color-warning);
      margin-left: 4px;
      line-height: 1.6;
      white-space: nowrap;
    }

    .stat-badge {
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 3px;
      background: var(--el-color-info-light-9);
      color: var(--el-color-info);
      margin-left: 4px;
      line-height: 1.6;
      white-space: nowrap;
    }

    .agent-thinking-content {
      background: var(--el-color-warning-light-9) !important;
    }

    .expand-icon {
      flex-shrink: 0;
      color: var(--el-text-color-placeholder);
    }

    .chain-row-result {
      padding: 5px;
      font-size: 11px;
      color: var(--nuist-gray-500);
      background: none;
      border: 1px solid var(--nuist-gray-200);
      border-radius: 6px;
      white-space: pre-wrap;
      word-break: break-word;
      :deep(.el-scrollbar__wrap) {
        max-height: 120px;
      }
    }
  }

  .stats-detail-panel {
    max-height: 0;
    overflow: hidden;
    transition:
      max-height 0.35s ease,
      opacity 0.3s ease,
      padding 0.3s ease;
    opacity: 0;
    padding: 0 12px;
    background: var(--el-bg-color);
    border-bottom: 1px solid var(--el-border-color-lighter);

    &.is-open {
      max-height: 400px;
      opacity: 1;
      padding: 10px 12px;
    }

    .stats-summary-grid {
      display: flex;
      gap: 16px;
      margin-bottom: 8px;

      .stats-summary-item {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 1;
        min-width: 0;

        .stats-label {
          font-size: 10px;
          color: var(--el-text-color-placeholder);
          line-height: 1.4;
        }

        .stats-value {
          font-size: 14px;
          font-weight: 600;
          color: var(--el-text-color-primary);
          font-variant-numeric: tabular-nums;
        }
      }
    }

    .stats-tool-list {
      border-top: 1px solid var(--el-border-color-lighter);
      padding-top: 8px;

      .stats-tool-list-title {
        font-size: 10px;
        color: var(--el-text-color-placeholder);
        margin-bottom: 6px;
        line-height: 1.4;
      }

      .stats-tool-item {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 4px 0;
        font-size: 12px;

        .stats-tool-status {
          flex-shrink: 0;
          &.is-success {
            color: var(--el-color-success);
          }
          &.is-error {
            color: var(--el-color-danger);
          }
        }

        .stats-tool-name {
          color: var(--el-text-color-regular);
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .is-spacer {
          flex: 1;
          min-width: 4px;
        }

        .stats-tool-duration {
          color: var(--el-text-color-secondary);
          flex-shrink: 0;
          font-variant-numeric: tabular-nums;
        }
      }
    }
  }

  .terminal-content {
    background: #0d1117;
    border-radius: 0 0 8px 8px;
    padding: 12px 16px;
    font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace;

    .terminal-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;

      .terminal-prompt {
        color: #00ff00;
        font-size: 13px;
      }

      .terminal-exit-code {
        font-size: 11px;
        color: #8b949e;

        &.error {
          color: #ff5555;
        }
      }
    }

    .terminal-output {
      margin: 0;
      padding: 8px 12px;
      background: #161b22;
      border-radius: 6px;
      max-height: 300px;
      overflow: auto;

      code {
        color: #c9d1d9;
        font-size: 12px;
        line-height: 1.5;
        white-space: pre-wrap;
        word-break: break-all;
      }

      &.stderr code {
        color: #ff8b8b;
      }
    }

    .terminal-pending {
      color: #8b949e;
      font-size: 12px;
      padding: 8px 0;
    }
  }
}

.chain-reply {
  position: relative;
  box-sizing: border-box;
  width: calc(100% - 10px);
  padding: 8px 10px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  white-space: pre-wrap;
  word-break: break-word;
  margin: 8px 10px 6px 0;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-lighter);

  &::before {
    content: '';
    position: absolute;
    top: -8px;
    left: 5px;
    width: 1.5px;
    height: 8px;
    background: var(--nuist-gray-200, #e8edf5);
  }
}
</style>
