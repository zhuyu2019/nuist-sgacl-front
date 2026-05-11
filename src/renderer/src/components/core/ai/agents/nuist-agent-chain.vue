<template>
  <div class="agent-chain">
    <!-- 思考（工具调用前） -->
    <div v-if="beforeThinking" class="chain-block">
      <div class="chain-block-header" @click="showBefore = !showBefore">
        <NuistSvgIcon icon="ri:atom-line" :size="16" />
        <span>{{ showBefore ? '收起思考过程' : '查看思考过程' }}</span>
        <NuistSvgIcon
          :icon="showBefore ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
          :size="16"
        />
      </div>
      <ElScrollbar v-show="showBefore" class="chain-block-content" max-height="300px">
        {{ beforeThinking }}
      </ElScrollbar>
    </div>

    <!-- 工具调用 -->
    <div v-if="mergedToolCalls.length" class="chain-block">
      <div class="chain-block-header" @click="showTools = !showTools">
        <NuistSvgIcon icon="ri:tools-line" :size="16" />
        <span>工具调用</span>
        <span class="header-status">{{ mergedToolCalls.length }} 项</span>
        <NuistSvgIcon
          :icon="showTools ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
          :size="16"
        />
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

    <!-- 思考（工具调用后） -->
    <div v-if="afterThinking" class="chain-block">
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

    <!-- 回复 -->
    <div v-if="mergedReply" class="chain-reply">
      {{ mergedReply }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive } from 'vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'

const props = defineProps<{
  messages: Api.AiManage.AgentMessage[]
  toolCallsDetail?: Api.AiManage.ToolCallDetail[]
}>()

const showBefore = ref(true)
const showTools = ref(true)
const showAfter = ref(true)
const toolOpen = reactive<Record<number, boolean>>({})

function toggleTool(i: number) {
  toolOpen[i] = !toolOpen[i]
}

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
      const callId = (m as any).tool_call_id
      if (callId && toolMap.has(callId)) {
        toolMap.get(callId)!.result = m.content || ''
      }
    }
  }
  return Array.from(toolMap.values())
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
  font-size: 13px;
  line-height: 1.6;

  .chain-block {
    margin-bottom: 6px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
    overflow: hidden;

    .chain-block-header {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      font-size: 12px;
      color: var(--el-text-color-secondary);
      cursor: pointer;
      background: var(--el-fill-color-light);
      user-select: none;
      &:hover {
        background: var(--el-fill-color);
      }
      .header-status {
        margin-left: auto;
        font-size: 11px;
        font-weight: 400;
        color: var(--el-text-color-placeholder);
      }
    }

    .chain-block-content {
      padding: 10px;
      font-size: 13px;
      line-height: 1.6;
      color: var(--el-text-color-secondary);
      background: var(--el-fill-color-lighter);
      white-space: pre-wrap;
      word-break: break-word;
    }

    .chain-block-body {
      background: var(--el-fill-color-lighter);
    }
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

    .expand-icon {
      flex-shrink: 0;
      color: var(--el-text-color-placeholder);
    }

    .chain-row-result {
      padding: 8px 10px 8px 22px;
      font-size: 12px;
      color: var(--el-text-color-regular);
      background: var(--el-bg-color);
      border-top: 1px solid var(--el-border-color-lighter);
      white-space: pre-wrap;
      word-break: break-word;
      :deep(.el-scrollbar__wrap) {
        max-height: 120px;
      }
    }
  }

  .chain-reply {
    padding: 8px 10px;
    font-size: 13px;
    color: var(--el-text-color-regular);
    white-space: pre-wrap;
    word-break: break-word;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
    margin-bottom: 6px;
  }
}
</style>
