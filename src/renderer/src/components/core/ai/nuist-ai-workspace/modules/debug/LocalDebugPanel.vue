<template>
  <aside class="local-debug-panel" :class="{ 'is-standalone': props.layout === 'standalone' }">
    <div class="debug-sidebar">
      <div class="debug-header">
        <div class="debug-title-block">
          <strong>Agent 运行详情</strong>
          <span>{{ currentConvId || '未选择会话' }}</span>
        </div>
        <div class="debug-header-actions">
          <ElButton size="small" text @click="copyAll">复制全部</ElButton>
          <ElButton size="small" text @click="$emit('refresh')">刷新</ElButton>
        </div>
      </div>

      <div class="run-history">
        <div class="run-history-title">
          <strong>运行历史</strong>
          <span>{{ runMessages.length }} 条</span>
        </div>
        <ElScrollbar class="run-history-scroll">
          <div class="run-history-body">
            <div v-if="runMessages.length === 0" class="empty-tip compact">暂无运行记录</div>
            <button
              v-for="run in runMessages"
              :key="run.id"
              type="button"
              :class="[
                'run-history-item',
                run.level,
                { active: selectedRunMessage?.id === run.id }
              ]"
              @click="selectRun(run.id)"
            >
              <span class="run-status">{{ run.status }}</span>
              <span class="run-title">{{ run.title }}</span>
              <span class="run-meta">{{ run.reasoning }}</span>
              <span class="run-meta">{{ run.tokens }}</span>
              <span class="run-meta">{{ run.duration }}</span>
              <span class="run-meta">{{ run.toolCount }} 工具</span>
              <span class="run-workspace">{{ run.workspace }}</span>
              <span class="run-time">{{ run.time }}</span>
            </button>
          </div>
        </ElScrollbar>
      </div>

      <div class="debug-meta">
        <ElScrollbar class="debug-meta-scroll">
          <div class="debug-meta-body">
            <span>messageId: {{ selectedRunMessage?.id || '-' }}</span>
            <span>runId: {{ selectedRunMeta.runId || '-' }}</span>
            <span>status: {{ selectedRunStatus }}</span>
            <span
              >lastEvent:
              {{
                selectedRunEvents[selectedRunEvents.length - 1]?.type ||
                agentDebug.lastEventType ||
                '-'
              }}</span
            >
            <span
              >chunk: {{ selectedRunChunkStats.count }} /
              {{ selectedRunChunkStats.chars }} chars</span
            >
            <span>completed: {{ selectedRunCompletedChars }} chars</span>
            <span>
              history: {{ selectedRunMeta.historyMessages ?? agentDebug.historyMessages }} 条 /
              {{ selectedRunMeta.historyChars ?? agentDebug.historyChars }} chars /
              {{
                (selectedRunMeta.maxHistoryRounds ?? agentDebug.historyRounds) === 0
                  ? '全部'
                  : `${selectedRunMeta.maxHistoryRounds ?? agentDebug.historyRounds} 轮`
              }}
            </span>
            <span v-if="selectedRunMeta.compactedHistory">
              compacted: {{ selectedRunMeta.compactedMessages || 0 }} msgs /
              {{ selectedRunMeta.compactedSummaryChars || 0 }} chars
            </span>
            <span>
              token: {{ selectedRunDisplayUsage.totalTokens || '-' }} total /
              {{ selectedRunDisplayUsage.promptTokens || '-' }} prompt /
              {{ selectedRunDisplayUsage.completionTokens || '-' }} completion /
              {{ selectedRunDisplayUsage.reasoningTokens || '-' }} reasoning
            </span>
            <span>
              cache: hit {{ selectedRunDisplayUsage.cacheHitTokens || 0 }} / miss
              {{ selectedRunDisplayUsage.cacheMissTokens || 0 }} / write
              {{ selectedRunDisplayUsage.cacheWriteTokens || 0 }}
              <template v-if="selectedRunDisplayUsage.cacheHitRatio !== undefined">
                / {{ (selectedRunDisplayUsage.cacheHitRatio * 100).toFixed(1) }}%
              </template>
            </span>
            <span>
              context: {{ selectedRunContext.estimatedTokens || '-' }} est
              <template v-if="selectedRunContext.ratio">
                / {{ (selectedRunContext.ratio * 100).toFixed(1) }}%
              </template>
            </span>
            <span
              >reasoning:
              {{
                normalizeReasoningLabel(
                  selectedRunMeta.reasoningEffort || agentDebug.reasoningEffort
                )
              }}</span
            >
            <span>workspace: {{ selectedRunMeta.workspace || '-' }}</span>
            <span v-if="selectedRunDuration"
              >duration: {{ formatDuration(selectedRunDuration) }}</span
            >
          </div>
        </ElScrollbar>
      </div>
    </div>

    <div class="debug-main">
      <ElScrollbar class="run-overview-scroll">
        <div class="run-overview">
          <div v-for="item in overviewItems" :key="item.label" class="overview-item">
            <span class="overview-value" :class="item.type">{{ item.value }}</span>
            <span class="overview-label">{{ item.label }}</span>
          </div>
        </div>
      </ElScrollbar>

      <div class="event-filters">
        <button
          v-for="item in filters"
          :key="item.key"
          type="button"
          :class="['filter-btn', { active: activeFilter === item.key }]"
          @click="activeFilter = item.key"
        >
          {{ item.label }}
        </button>
        <span class="filter-spacer" />
        <ElButton size="small" text @click="copyEvents">复制事件</ElButton>
        <ElButton size="small" text @click="copyTools">复制工具</ElButton>
        <ElButton size="small" text @click="copySave">复制保存</ElButton>
      </div>

      <div class="debug-sections">
        <ElScrollbar
          class="debug-sections-scroll"
          wrap-class="debug-sections-wrap"
          view-class="debug-sections-view"
        >
          <div class="debug-sections-grid">
            <section class="debug-section">
              <h4>运行事件</h4>
              <DebugSectionScroller>
                <div class="debug-section-body">
                  <div v-if="filteredEvents.length === 0" class="empty-tip">暂无匹配事件</div>
                  <div
                    v-for="(event, index) in filteredEvents"
                    :key="`${event.type}-${index}`"
                    :class="['debug-card', 'event', eventLevel(event)]"
                  >
                    <div class="debug-card-title">
                      <span>{{ eventTitle(event) }}</span>
                      <code>{{ event.type }}</code>
                    </div>
                    <p v-if="eventMeta(event)">{{ eventMeta(event) }}</p>
                    <p>{{ eventPreview(event) }}</p>
                    <div v-if="isErrorEvent(event)" class="debug-card-actions">
                      <ElButton
                        size="small"
                        text
                        @click="emit('continueFromTrace', buildEventContinuePayload(event))"
                      >
                        从这里继续
                      </ElButton>
                    </div>
                  </div>
                </div>
              </DebugSectionScroller>
            </section>

            <section class="debug-section">
              <h4>工具与终端</h4>
              <DebugSectionScroller>
                <div class="debug-section-body">
                  <div v-if="toolDetails.length === 0" class="empty-tip">暂无工具调用</div>
                  <div
                    v-for="item in toolDetails"
                    :key="item.id"
                    :class="['debug-card', 'tool-detail', item.level]"
                  >
                    <div class="debug-card-title">
                      <span>{{ item.title }}</span>
                      <code>{{ item.status }}</code>
                    </div>
                    <p v-if="item.command">command: {{ item.command }}</p>
                    <p v-if="item.workdir">workdir: {{ item.workdir }}</p>
                    <p v-if="item.exitCode !== undefined && item.exitCode !== null">
                      exit: {{ item.exitCode }}
                    </p>
                    <p v-if="item.path">path: {{ item.path }}</p>
                    <p v-if="item.readOnly !== undefined">
                      access: {{ item.readOnly ? 'readOnly' : 'write' }}
                    </p>
                    <p v-if="item.parentCallId">parent: {{ item.parentCallId }}</p>
                    <p v-if="item.subCallCount">subCalls: {{ item.subCallCount }}</p>
                    <p v-if="item.stdout">stdout: {{ preview(item.stdout, 180) }}</p>
                    <p v-if="item.stderr">stderr: {{ preview(item.stderr, 180) }}</p>
                    <p v-if="item.result">result: {{ preview(item.result, 180) }}</p>
                    <div v-if="structuredToolResult(item)" class="structured-result">
                      <template v-if="structuredToolResult(item)?.kind === 'list'">
                        <div class="result-summary">
                          {{ structuredToolResult(item)?.path }} ·
                          {{ structuredToolResult(item)?.entries?.length || 0 }} 项
                          <span v-if="structuredToolResult(item)?.truncated"> · 已截断</span>
                        </div>
                        <div
                          v-for="entry in structuredToolResult(item)?.entries"
                          :key="entry.path"
                          class="result-row"
                        >
                          <span :class="['result-type', entry.type]">{{
                            entry.type === 'directory' ? 'DIR' : 'FILE'
                          }}</span>
                          <span class="result-path">{{ entry.path }}</span>
                        </div>
                      </template>
                      <template v-else-if="structuredToolResult(item)?.kind === 'search'">
                        <div class="result-summary">
                          {{ structuredToolResult(item)?.query }} ·
                          {{ structuredToolResult(item)?.matches?.length || 0 }} 条匹配
                          <span v-if="structuredToolResult(item)?.truncated"> · 已截断</span>
                        </div>
                        <div
                          v-for="match in structuredToolResult(item)?.matches"
                          :key="`${match.path}-${match.line || ''}`"
                          class="result-row"
                        >
                          <span class="result-type file">MATCH</span>
                          <span class="result-path"
                            >{{ match.path }}{{ match.line ? `:${match.line}` : '' }}</span
                          >
                          <small v-if="match.preview">{{ match.preview }}</small>
                        </div>
                      </template>
                      <template v-else>
                        <div class="result-summary">{{ structuredToolResult(item)?.summary }}</div>
                        <ElScrollbar
                          v-if="structuredToolResult(item)?.content"
                          class="result-preview-scroll"
                          max-height="120px"
                        >
                          <pre class="result-preview">{{
                            structuredToolResult(item)?.content
                          }}</pre>
                        </ElScrollbar>
                      </template>
                    </div>
                    <div class="debug-card-actions">
                      <ElButton
                        size="small"
                        text
                        @click="emit('retryTool', buildToolRetryPayload(item))"
                      >
                        重新执行
                      </ElButton>
                      <ElButton
                        size="small"
                        text
                        @click="emit('continueFromTrace', buildToolContinuePayload(item))"
                      >
                        从这里继续
                      </ElButton>
                    </div>
                  </div>
                </div>
              </DebugSectionScroller>
            </section>

            <section class="debug-section">
              <h4>
                成本与缓存 <small>{{ selectedUsageRounds.length }} 轮</small>
              </h4>
              <DebugSectionScroller>
                <div class="debug-section-body">
                  <div class="debug-card usage-summary">
                    <div class="debug-card-title">
                      <span>Usage 总览</span>
                      <code>{{ formatCacheRatio(selectedRunDisplayUsage.cacheHitRatio) }}</code>
                    </div>
                    <p>
                      prompt {{ selectedRunDisplayUsage.promptTokens || 0 }} / completion
                      {{ selectedRunDisplayUsage.completionTokens || 0 }} / reasoning
                      {{ selectedRunDisplayUsage.reasoningTokens || 0 }} / total
                      {{ selectedRunDisplayUsage.totalTokens || 0 }}
                    </p>
                    <p>
                      cache hit {{ selectedRunDisplayUsage.cacheHitTokens || 0 }} / miss
                      {{ selectedRunDisplayUsage.cacheMissTokens || 0 }} / write
                      {{ selectedRunDisplayUsage.cacheWriteTokens || 0 }}
                    </p>
                  </div>
                  <div v-if="selectedUsageRounds.length === 0" class="empty-tip">
                    暂无 usage 事件
                  </div>
                  <div
                    v-for="item in selectedUsageRounds"
                    :key="item.id"
                    class="debug-card usage-round"
                  >
                    <div class="debug-card-title">
                      <span>第 {{ item.roundLabel }} 轮</span>
                      <code>{{ formatCacheRatio(item.cacheHitRatio) }}</code>
                    </div>
                    <p>
                      prompt {{ item.promptTokens }} / completion {{ item.completionTokens }} /
                      reasoning {{ item.reasoningTokens }} / total {{ item.totalTokens }}
                    </p>
                    <p>
                      cache hit {{ item.cacheHitTokens }} / miss {{ item.cacheMissTokens }} / write
                      {{ item.cacheWriteTokens }}
                    </p>
                    <p v-if="item.contextTokens">
                      context {{ item.contextTokens }} est
                      <template v-if="item.contextRatio">
                        / {{ (item.contextRatio * 100).toFixed(1) }}%
                      </template>
                    </p>
                    <p v-if="item.parentCallId">parent: {{ item.parentCallId }}</p>
                  </div>
                  <div v-if="selectedCompactions.length" class="usage-subtitle">压缩记录</div>
                  <div
                    v-for="item in selectedCompactions"
                    :key="item.id"
                    class="debug-card usage-compaction"
                  >
                    <div class="debug-card-title">
                      <span>{{ item.title }}</span>
                      <code>{{ item.deltaLabel }}</code>
                    </div>
                    <p>
                      before {{ item.beforeTokens }} / after {{ item.afterTokens }} / saved
                      {{ item.savedTokens }}
                    </p>
                    <p v-if="item.summary">summary: {{ item.summary }}</p>
                  </div>
                </div>
              </DebugSectionScroller>
            </section>

            <section class="debug-section">
              <h4>保存链路 <small>全局最近一次保存</small></h4>
              <DebugSectionScroller>
                <div class="debug-section-body">
                  <div class="debug-card save" :class="{ error: saveDebug.error }">
                    <p>
                      save: #{{ saveDebug.attempt }} {{ saveDebug.reason || '-' }}
                      {{ saveDebug.running ? '保存中' : saveDebug.finishedAt || '-' }}
                    </p>
                    <p>
                      payload({{ saveDebug.payloadCount }}): {{ saveDebug.payloadSummary || '-' }}
                    </p>
                    <p>result({{ saveDebug.resultCount }}): {{ saveDebug.resultSummary || '-' }}</p>
                    <p v-if="saveDebug.error">error: {{ saveDebug.error }}</p>
                  </div>
                </div>
              </DebugSectionScroller>
            </section>

            <section class="debug-section">
              <h4>内存消息</h4>
              <DebugSectionScroller>
                <div class="debug-section-body">
                  <div v-for="msg in messages" :key="msg.id" class="debug-card">
                    <div class="debug-card-title">
                      <span>{{ msg.role }}</span>
                      <code>{{ msg.id }}</code>
                    </div>
                    <p>conv: {{ msg.conversationId }}</p>
                    <p>content({{ (msg.content || '').length }}): {{ preview(msg.content) }}</p>
                    <p>segments: {{ msg.segments?.length || 0 }}</p>
                  </div>
                </div>
              </DebugSectionScroller>
            </section>

            <section class="debug-section">
              <h4>本地已保存</h4>
              <DebugSectionScroller>
                <div class="debug-section-body">
                  <div v-for="msg in localMessages" :key="msg.id" class="debug-card saved">
                    <div class="debug-card-title">
                      <span>{{ msg.role }}</span>
                      <code>{{ msg.id }}</code>
                    </div>
                    <p>conv: {{ msg.conversationId }}</p>
                    <p>content({{ (msg.content || '').length }}): {{ preview(msg.content) }}</p>
                    <p>segments: {{ Array.isArray(msg.segments) ? msg.segments.length : 0 }}</p>
                  </div>
                </div>
              </DebugSectionScroller>
            </section>
          </div>
        </ElScrollbar>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { getMessageTokenUsage, normalizeMessageUsage } from '../../composables/infra/message-usage'

defineOptions({ name: 'LocalDebugPanel' })

const DebugSectionScroller = defineComponent({
  name: 'DebugSectionScroller',
  setup(_, { slots }) {
    return () => h(ElScrollbar, { class: 'debug-section-scroll' }, slots.default?.())
  }
})

type FilterKey = 'all' | 'model' | 'tool' | 'approval' | 'terminal' | 'error'
type DetailLevel = '' | 'success' | 'warning' | 'error' | 'running'

interface RunHistoryItem {
  id: string
  title: string
  status: string
  level: DetailLevel
  reasoning: string
  tokens: string
  duration: string
  toolCount: number
  workspace: string
  time: string
  message: any
}

interface ToolDetail {
  id: string
  name: string
  title: string
  status: string
  level: DetailLevel
  command: string
  workdir: string
  exitCode: number | null
  path: string
  stdout: string
  stderr: string
  result: string
  readOnly?: boolean
  parentCallId?: string
  subCallCount: number
}

interface Props {
  layout?: 'embedded' | 'standalone'
  currentConvId: string
  streamingId: string
  messages: any[]
  localMessages: any[]
  agentEvents: any[]
  agentDebug: {
    chunkCount: number
    chunkChars: number
    completedChars: number
    lastEventType: string
    lastCompletedMessage: string
    historyMessages: number
    historyChars: number
    historyRounds: number
    promptTokens?: number
    completionTokens?: number
    reasoningTokens?: number
    totalTokens?: number
    estimatedContextTokens?: number
    contextRatio?: number
    runDurationMs?: number
    reasoningEffort?: string
  }
  saveDebug: {
    attempt: number
    running: boolean
    reason: string
    payloadCount: number
    payloadSummary: string
    resultCount: number
    resultSummary: string
    error: string
    finishedAt: string
  }
}

const props = withDefaults(defineProps<Props>(), {
  layout: 'embedded'
})
const emit = defineEmits<{
  refresh: []
  hydrateRun: [messageId: string]
  retryTool: [payload: { prompt: string; source: unknown }]
  continueFromTrace: [payload: { prompt: string; source: unknown }]
}>()

const activeFilter = ref<FilterKey>('all')
const selectedRunMessageId = ref('')
const filters: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'model', label: '模型' },
  { key: 'tool', label: '工具' },
  { key: 'approval', label: '审批' },
  { key: 'terminal', label: '终端' },
  { key: 'error', label: '错误' }
]

const eventData = (event: any) => {
  const data = event?.data && typeof event.data === 'object' ? event.data : {}
  return {
    ...event,
    ...data,
    type: event?.type
  }
}

const getRunMetadataFromEvents = (events: any[]) => {
  const metadata = events.find((event) => event.type === 'run.metadata')
  const data = eventData(metadata)
  return metadata
    ? {
        runId: data.runId,
        provider: data.provider,
        tools: data.tools,
        toolPermissionMode: data.toolPermissionMode,
        terminalPermission: data.terminalPermission,
        workspace: data.workspace,
        sandboxWorkspace: data.sandboxWorkspace,
        reasoningEffort: data.reasoningEffort,
        context: data.context,
        startedAt: data.createdAt
      }
    : {}
}

const synthesizeTraceEvents = (message: any) => {
  if (!message?.segments?.length) return []
  const events: any[] = []
  for (const segment of message.segments) {
    if (segment.type === 'terminal') {
      const args = {
        command: segment.command,
        workdir: segment.workdir
      }
      events.push({
        type: 'tool.call',
        data: { callId: segment.toolCallId, name: 'bash', args },
        preview: JSON.stringify({ name: 'bash', args }).slice(0, 500),
        createdAt: message.createdAt
      })
      events.push({
        type: 'tool.result',
        data: {
          callId: segment.toolCallId,
          name: 'bash',
          result: {
            ok: segment.status === 'done',
            command: segment.command,
            workdir: segment.workdir,
            exitCode: segment.exitCode,
            stdout: segment.output || segment.stdout || '',
            stderr: segment.stderr || ''
          }
        },
        preview: JSON.stringify({ exitCode: segment.exitCode, stderr: segment.stderr || '' }).slice(
          0,
          500
        ),
        createdAt: message.createdAt
      })
    }
    if (segment.type === 'tool') {
      for (const call of segment.calls || []) {
        events.push({
          type: 'tool.call',
          data: { callId: call.id, name: call.name, args: call.arguments || {} },
          preview: JSON.stringify({ name: call.name, args: call.arguments || {} }).slice(0, 500),
          createdAt: message.createdAt
        })
        if (call.result !== undefined) {
          events.push({
            type: 'tool.result',
            data: {
              callId: call.id,
              name: call.name,
              result: parseMaybeJson(call.result) || call.result
            },
            preview: String(call.result).slice(0, 500),
            createdAt: message.createdAt
          })
        }
      }
    }
  }
  return events
}

const hasRunPayload = (message: any) =>
  message?.role === 'assistant' &&
  (message.runMeta ||
    message.runTrace ||
    (Array.isArray(message.agentEvents) && message.agentEvents.length > 0) ||
    (Array.isArray(message.segments) && message.segments.length > 0))

const normalizeTimestamp = (value: unknown) => {
  const time = value ? Date.parse(String(value)) : 0
  return Number.isFinite(time) ? time : 0
}

const getUsageCacheHitTokens = (usage: Record<string, any>) =>
  normalizeMessageUsage(usage).cacheHitTokens

const getUsageCacheWriteTokens = (usage: Record<string, any>) =>
  normalizeMessageUsage(usage).cacheWriteTokens

const getUsageCacheMissTokens = (usage: Record<string, any>) =>
  normalizeMessageUsage(usage).cacheMissTokens

const normalizeUsagePayload = (usage: Record<string, any>) => {
  const normalized = normalizeMessageUsage(usage)
  return {
    ...usage,
    prompt_tokens: normalized.promptTokens || usage.prompt_tokens,
    completion_tokens: normalized.completionTokens || usage.completion_tokens,
    total_tokens: normalized.totalTokens || usage.total_tokens,
    reasoning_tokens: normalized.reasoningTokens || usage.reasoning_tokens,
    prompt_cache_hit_tokens: normalized.cacheHitTokens || usage.prompt_cache_hit_tokens,
    prompt_cache_miss_tokens: normalized.cacheMissTokens || usage.prompt_cache_miss_tokens,
    prompt_cache_write_tokens: normalized.cacheWriteTokens || usage.prompt_cache_write_tokens,
    prompt_cache_hit_ratio: normalized.cacheHitRatio ?? usage.prompt_cache_hit_ratio
  }
}

const normalizeUsage = (message: any) => getMessageTokenUsage(message)

const runMessages = computed<RunHistoryItem[]>(() =>
  props.messages
    .filter(hasRunPayload)
    .map((message) => {
      const events = getMessageEvents(message)
      const runMeta = {
        ...getRunMetadataFromEvents(events),
        ...(message.runMeta || {})
      }
      const usage = normalizeUsage(message)
      const segments = Array.isArray(message.segments) ? message.segments : []
      const toolCount =
        segments.filter((segment: any) => segment.type === 'terminal').length +
        segments
          .filter((segment: any) => segment.type === 'tool')
          .reduce((sum: number, segment: any) => sum + (segment.calls?.length || 0), 0)
      const status = getRunStatus(message)
      const createdAt = runMeta.startedAt || message.createdAt
      return {
        id: String(message.id),
        title: preview(
          message.content || events.find((event: any) => event.type === 'model.delta')?.preview,
          18
        ),
        status: runStatusLabel(status),
        level: runStatusLevel(status),
        reasoning: normalizeReasoningLabel(runMeta.reasoningEffort),
        tokens: usage.totalTokens ? `${usage.totalTokens} token` : '- token',
        duration: formatDuration(getRunDuration(message)),
        toolCount,
        workspace: runMeta.workspace ? getWorkspaceName(runMeta.workspace) : '-',
        time: formatDateTime(createdAt),
        message
      }
    })
    .sort(
      (a, b) =>
        normalizeTimestamp(b.message.runMeta?.startedAt || b.message.createdAt) -
        normalizeTimestamp(a.message.runMeta?.startedAt || a.message.createdAt)
    )
)

const selectedRunMessage = computed(() => {
  if (!runMessages.value.length) return null
  return (
    runMessages.value.find((item) => item.id === selectedRunMessageId.value)?.message ||
    runMessages.value[0].message
  )
})

const selectedRunMeta = computed(() => ({
  ...getRunMetadataFromEvents(selectedRunEvents.value),
  ...(selectedRunMessage.value?.runMeta || {})
}))
const selectedRunUsage = computed(() =>
  selectedRunMessage.value
    ? normalizeUsage(selectedRunMessage.value)
    : {
        promptTokens: props.agentDebug.promptTokens || 0,
        completionTokens: props.agentDebug.completionTokens || 0,
        reasoningTokens: props.agentDebug.reasoningTokens || 0,
        totalTokens: props.agentDebug.totalTokens || 0,
        cacheHitTokens: 0,
        cacheMissTokens: 0,
        cacheWriteTokens: 0,
        cacheHitRatio: undefined
      }
)

const runAgentDebugApplies = computed(
  () =>
    Boolean(selectedRunMessage.value?.id) &&
    (!props.streamingId || selectedRunMessage.value?.id === props.streamingId)
)

const selectedRunDisplayUsage = computed(() => {
  const usage = selectedRunUsage.value
  if (usage.totalTokens || !runAgentDebugApplies.value) return usage
  return {
    promptTokens: props.agentDebug.promptTokens || 0,
    completionTokens: props.agentDebug.completionTokens || 0,
    reasoningTokens: props.agentDebug.reasoningTokens || 0,
    totalTokens: props.agentDebug.totalTokens || 0,
    cacheHitTokens: usage.cacheHitTokens || 0,
    cacheMissTokens: usage.cacheMissTokens || 0,
    cacheWriteTokens: usage.cacheWriteTokens || 0,
    cacheHitRatio: usage.cacheHitRatio
  }
})

const selectedRunContext = computed(() => {
  const context = selectedRunMeta.value.context || {}
  return {
    estimatedTokens:
      Number(context.estimatedTokens ?? selectedRunMeta.value.estimatedContextTokens) ||
      (runAgentDebugApplies.value ? props.agentDebug.estimatedContextTokens : 0) ||
      0,
    ratio:
      Number(context.estimatedContextRatio ?? selectedRunMeta.value.contextRatio) ||
      (runAgentDebugApplies.value ? props.agentDebug.contextRatio : 0) ||
      0
  }
})
const selectedRunDuration = computed(() =>
  selectedRunMessage.value
    ? getRunDuration(selectedRunMessage.value)
    : props.agentDebug.runDurationMs || 0
)
const selectedRunStatus = computed(() =>
  selectedRunMessage.value ? runStatusLabel(getRunStatus(selectedRunMessage.value)) : '-'
)

const selectedRunChunkStats = computed(() => {
  const events = selectedRunEvents.value.filter((event) => event.type === 'model.delta')
  return {
    count: events.length,
    chars: events.reduce((sum, event) => sum + String(eventData(event).content || '').length, 0)
  }
})

const selectedRunCompletedChars = computed(
  () => String(selectedRunMessage.value?.content || '').length
)

const getMessageEvents = (message: any) => {
  if (Array.isArray(message?.agentEvents) && message.agentEvents.length) return message.agentEvents
  if (Array.isArray(message?.runTrace?.events) && message.runTrace.events.length) {
    return message.runTrace.events
  }
  return synthesizeTraceEvents(message)
}

const selectedRunEvents = computed(() => {
  if (selectedRunMessage.value) return getMessageEvents(selectedRunMessage.value)
  return props.agentEvents
})

const selectedRunSegments = computed(() =>
  selectedRunMessage.value && Array.isArray(selectedRunMessage.value.segments)
    ? selectedRunMessage.value.segments
    : []
)

const selectRun = (id: string) => {
  selectedRunMessageId.value = id
  emit('hydrateRun', id)
}

watch(
  () => [props.streamingId, runMessages.value.map((item) => item.id).join('|')],
  () => {
    const streamingRun = props.streamingId
      ? runMessages.value.find((item) => item.id === props.streamingId)
      : null
    if (streamingRun) {
      selectedRunMessageId.value = streamingRun.id
      emit('hydrateRun', streamingRun.id)
      return
    }
    if (
      selectedRunMessageId.value &&
      runMessages.value.some((item) => item.id === selectedRunMessageId.value)
    ) {
      return
    }
    selectedRunMessageId.value = runMessages.value[0]?.id || ''
    if (selectedRunMessageId.value) emit('hydrateRun', selectedRunMessageId.value)
  },
  { immediate: true }
)

const isTerminalEvent = (event: any) => {
  const data = eventData(event)
  return data.name === 'bash'
}

const isErrorEvent = (event: any) => {
  const data = eventData(event)
  return (
    event.type === 'run.failed' ||
    data?.error ||
    data?.result?.ok === false ||
    (data?.result?.exitCode !== undefined && data?.result?.exitCode !== 0)
  )
}

const eventCategory = (event: any): FilterKey => {
  if (isErrorEvent(event)) return 'error'
  if (event.type?.startsWith('model.')) return 'model'
  if (event.type?.startsWith('tool.approval')) return 'approval'
  if (isTerminalEvent(event)) return 'terminal'
  if (event.type?.startsWith('tool.')) return 'tool'
  return 'all'
}

const filteredEvents = computed(() => {
  if (activeFilter.value === 'all') return selectedRunEvents.value
  return selectedRunEvents.value.filter((event) => eventCategory(event) === activeFilter.value)
})

const terminalSegments = computed(() =>
  selectedRunSegments.value.filter((segment: any) => segment.type === 'terminal')
)

const toolSegments = computed(() =>
  selectedRunSegments.value.filter((segment: any) => segment.type === 'tool')
)

const flattenToolCalls = (calls: any[]): any[] =>
  calls.flatMap((call) => [
    call,
    ...flattenToolCalls(Array.isArray(call.subCalls) ? call.subCalls : [])
  ])

const toolCalls = computed(() =>
  toolSegments.value.flatMap((segment: any) => flattenToolCalls(segment.calls || []))
)

const toolDetails = computed<ToolDetail[]>(() => {
  const terminalItems = terminalSegments.value.map((segment: any) => {
    const terminalOutput = cleanTerminalOutput(segment)
    return {
      id: String(segment.toolCallId || segment._id),
      name: 'bash',
      title: '终端命令',
      status: terminalStatus(segment),
      level: (segment.status === 'error'
        ? 'error'
        : segment.status === 'done'
          ? 'success'
          : 'running') as DetailLevel,
      command: segment.command || '',
      workdir: segment.workdir || terminalOutput.workdir || '',
      exitCode: segment.exitCode ?? terminalOutput.exitCode,
      path: '',
      stdout: terminalOutput.stdout,
      stderr: terminalOutput.stderr,
      result: '',
      readOnly: false,
      parentCallId: '',
      subCallCount: 0
    }
  })

  const toolItems = toolCalls.value.map((call: any) => ({
    id: String(call.id),
    name: call.name || '',
    title: call.label || call.name || '工具调用',
    status: call.status || (call.result ? 'done' : 'running'),
    level: (call.status === 'error'
      ? 'error'
      : call.status === 'done' || call.result
        ? 'success'
        : 'running') as DetailLevel,
    command: '',
    workdir: '',
    exitCode: null,
    path: call.arguments?.path || call.arguments?.workdir || '',
    stdout: '',
    stderr: '',
    result: call.result || '',
    readOnly: call.readOnly,
    parentCallId: call.parentCallId || '',
    subCallCount: Array.isArray(call.subCalls) ? call.subCalls.length : 0
  }))

  return [...terminalItems, ...toolItems]
})

const formatCacheRatio = (value?: number) => {
  if (value === undefined || value === null || Number.isNaN(Number(value))) return '-'
  return `${(Number(value) * 100).toFixed(1)}%`
}

const selectedUsageRounds = computed(() => {
  const eventRounds = selectedRunEvents.value
    .filter((event) => event.type === 'model.usage')
    .map((event, index) => {
      const data = eventData(event)
      const usage = normalizeUsagePayload(data.usage || {})
      const context = data.context || {}
      return {
        id: `${data.runId || 'run'}-${data.parentCallId || 'root'}-${data.round ?? index}-${index}`,
        roundLabel: data.round !== undefined ? Number(data.round) + 1 : index + 1,
        parentCallId: data.parentCallId || '',
        promptTokens: Number(usage.prompt_tokens) || 0,
        completionTokens: Number(usage.completion_tokens) || 0,
        reasoningTokens: Number(usage.reasoning_tokens) || 0,
        totalTokens: Number(usage.total_tokens) || 0,
        cacheHitTokens: getUsageCacheHitTokens(usage),
        cacheMissTokens: getUsageCacheMissTokens(usage),
        cacheWriteTokens: getUsageCacheWriteTokens(usage),
        cacheHitRatio: Number(usage.prompt_cache_hit_ratio) || undefined,
        contextTokens: Number(context.estimatedTokens) || 0,
        contextRatio: Number(context.estimatedContextRatio) || 0
      }
    })
  if (eventRounds.length) return eventRounds

  const runMetaRounds = Array.isArray(selectedRunMeta.value.usageRounds)
    ? selectedRunMeta.value.usageRounds
    : []
  return runMetaRounds.map((item: any, index: number) => {
    const usage = normalizeUsagePayload(item || {})
    return {
      id: `runMeta-${index}`,
      roundLabel: index + 1,
      parentCallId: item?.parentCallId || '',
      promptTokens: Number(usage.prompt_tokens) || 0,
      completionTokens: Number(usage.completion_tokens) || 0,
      reasoningTokens: Number(usage.reasoning_tokens) || 0,
      totalTokens: Number(usage.total_tokens) || 0,
      cacheHitTokens: getUsageCacheHitTokens(usage),
      cacheMissTokens: getUsageCacheMissTokens(usage),
      cacheWriteTokens: getUsageCacheWriteTokens(usage),
      cacheHitRatio: Number(usage.prompt_cache_hit_ratio) || undefined,
      contextTokens: 0,
      contextRatio: 0
    }
  })
})

const selectedCompactions = computed(() =>
  selectedRunEvents.value
    .filter((event) => event.type === 'context.compaction.done')
    .map((event, index) => {
      const data = eventData(event)
      const beforeTokens = Number(data.before?.estimatedTokens) || 0
      const afterTokens = Number(data.after?.estimatedTokens) || 0
      const savedTokens = Math.max(0, beforeTokens - afterTokens)
      return {
        id: `${data.runId || 'run'}-compact-${index}`,
        title: `${data.trigger || '-'} / ${data.scope || 'global'} / ${data.messages || 0} msgs`,
        beforeTokens,
        afterTokens,
        savedTokens,
        deltaLabel: data.error ? '失败' : savedTokens ? `-${savedTokens}` : '-',
        summary: data.error || truncateText(data.summary || '', 160)
      }
    })
)

const overviewItems = computed(() => {
  const errors =
    selectedRunEvents.value.filter(isErrorEvent).length +
    toolDetails.value.filter((item) => item.level === 'error').length
  const approvals = selectedRunEvents.value.filter(
    (event) => event.type === 'tool.approval.required'
  ).length
  return [
    { label: '事件', value: selectedRunEvents.value.length, type: '' },
    { label: '工具', value: toolCalls.value.length, type: '' },
    { label: '终端', value: terminalSegments.value.length, type: '' },
    { label: 'Token', value: selectedRunDisplayUsage.value.totalTokens || '-', type: '' },
    {
      label: 'Cache',
      value: formatCacheRatio(selectedRunDisplayUsage.value.cacheHitRatio),
      type: selectedRunDisplayUsage.value.cacheHitTokens ? 'success' : ''
    },
    {
      label: '上下文',
      value: selectedRunContext.value.ratio
        ? `${(selectedRunContext.value.ratio * 100).toFixed(1)}%`
        : selectedRunContext.value.estimatedTokens || '-',
      type: ''
    },
    { label: '审批', value: approvals, type: approvals ? 'warning' : '' },
    { label: '错误', value: errors, type: errors ? 'error' : 'success' }
  ]
})

const normalizeReasoningLabel = (value?: string) => {
  if (value === 'max' || value === 'xhigh') return 'max'
  if (value === 'high' || value === 'medium' || value === 'low') return 'high'
  return '-'
}

const getRunStatus = (message: any) => {
  const status = String(message?.runMeta?.status || '')
  if (status) return status
  if (message?.id && message.id === props.streamingId) return 'running'
  if (getMessageEvents(message).some((event: any) => event.type === 'run.failed')) return 'failed'
  if (message?.content || message?.segments?.length) return 'completed'
  return 'pending'
}

const runStatusLabel = (status: string) => {
  const map: Record<string, string> = {
    completed: '完成',
    failed: '失败',
    cancelled: '取消',
    running: '运行中',
    pending: '等待'
  }
  return map[status] || status || '-'
}

const runStatusLevel = (status: string): DetailLevel => {
  if (status === 'failed') return 'error'
  if (status === 'running' || status === 'pending') return 'running'
  if (status === 'cancelled') return 'warning'
  if (status === 'completed') return 'success'
  return ''
}

const getRunDuration = (message: any) => {
  const runMeta = message?.runMeta || {}
  const duration = Number(runMeta.durationMs ?? message?.duration_ms) || 0
  if (duration) return duration
  const startedAt = normalizeTimestamp(runMeta.startedAt || message?.createdAt)
  const completedAt = normalizeTimestamp(
    runMeta.completedAt || runMeta.failedAt || runMeta.cancelledAt
  )
  return startedAt && completedAt ? Math.max(0, completedAt - startedAt) : 0
}

const formatDuration = (durationMs?: number) => {
  if (!durationMs) return '-'
  if (durationMs < 1000) return `${durationMs}ms`
  return `${(durationMs / 1000).toFixed(1)}s`
}

const formatDateTime = (value?: string) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const getWorkspaceName = (value: string) => {
  const normalized = String(value || '').replace(/\\/g, '/')
  return normalized.split('/').filter(Boolean).pop() || value
}

const terminalStatus = (segment: any) => {
  if (segment.status === 'done') return '完成'
  if (segment.status === 'error') return '失败'
  if (segment.status === 'approval_required') return '等待确认'
  if (segment.status === 'rejected') return '已拒绝'
  return '执行中'
}

const cleanTerminalOutput = (segment: any) => {
  const stdout = String(segment?.output || segment?.stdout || '').trim()
  const stderr = String(segment?.stderr || '').trim()
  if (!stderr && stdout) {
    try {
      const parsed = JSON.parse(stdout)
      if (parsed && typeof parsed === 'object' && ('stdout' in parsed || 'stderr' in parsed)) {
        return {
          stdout: String(parsed.stdout || '').trim(),
          stderr: String(parsed.stderr || parsed.error || '').trim(),
          workdir: String(parsed.workdir || '').trim(),
          exitCode: typeof parsed.exitCode === 'number' ? parsed.exitCode : null
        }
      }
    } catch {}
  }
  return { stdout, stderr, workdir: '', exitCode: null }
}

const structuredToolResult = (item: ToolDetail) => {
  if (!item.result || isTerminalEvent({ data: { name: item.name } })) return null
  const data = parseMaybeJson(item.result)
  if (!data || typeof data !== 'object') return null

  if (Array.isArray(data.entries)) {
    return {
      kind: 'list',
      path: data.path || item.path || '.',
      entries: data.entries.slice(0, 20).map((entry: any) => ({
        path: entry.path || entry.name || '',
        type: entry.type || 'file'
      })),
      truncated: Boolean(data.truncated || data.entries.length > 20)
    }
  }

  if (Array.isArray(data.matches)) {
    return {
      kind: 'search',
      query: data.query || '',
      matches: data.matches.slice(0, 20).map((match: any) => ({
        path: match.path || match.file || '',
        line: match.line || match.lineNumber,
        preview: match.preview || match.text || match.content || ''
      })),
      truncated: Boolean(data.truncated || data.matches.length > 20)
    }
  }

  const path = data.path || item.path || ''
  const parts = [
    path ? `路径：${path}` : '',
    typeof data.size === 'number' ? `大小：${data.size} bytes` : '',
    typeof data.bytes === 'number' ? `字节：${data.bytes}` : '',
    typeof data.totalLines === 'number' ? `行数：${data.totalLines}` : '',
    data.mode ? `模式：${data.mode}` : '',
    data.ok === false ? `错误：${data.error || '失败'}` : ''
  ].filter(Boolean)

  return {
    kind: 'summary',
    summary: parts.join(' · ') || preview(data, 180),
    content: typeof data.content === 'string' ? truncateText(data.content, 1200) : ''
  }
}

const eventTitle = (event: any) => {
  const data = eventData(event)
  const map: Record<string, string> = {
    'run.started': '运行开始',
    'run.completed': '运行完成',
    'run.failed': '运行失败',
    'run.notice': '运行提示',
    'model.delta': '模型输出',
    'context.compaction.started': '上下文压缩开始',
    'context.compaction.done': '上下文压缩完成',
    'tool.call': '调用工具',
    'tool.result': '工具结果',
    'tool.approval.required': '等待审批',
    'tool.approval.resolved': '审批完成'
  }
  return map[event.type] || data.name || event.type
}

const eventLevel = (event: any) => {
  if (isErrorEvent(event)) return 'error'
  if (event.type === 'run.notice') return eventData(event).level === 'warning' ? 'warning' : ''
  if (
    event.type === 'run.completed' ||
    event.type === 'tool.result' ||
    event.type === 'context.compaction.done'
  )
    return 'success'
  if (event.type === 'tool.approval.required') return 'warning'
  return ''
}

const eventMeta = (event: any) => {
  const data = eventData(event)
  const parts = [
    data.level,
    data.name,
    data.callId,
    data.approvalId,
    data.runId,
    data.archive
  ].filter(Boolean)
  return parts.join(' · ')
}

const eventPreview = (event: any) => {
  const data = eventData(event)
  if (event.type === 'run.notice') return String(data.message || '')
  if (event.type === 'context.compaction.done') {
    return [
      data.error ? `错误：${data.error}` : '',
      data.messages !== undefined ? `压缩消息：${data.messages}` : '',
      data.archive ? `归档：${data.archive}` : '',
      data.summary ? `摘要：${truncateText(data.summary, 220)}` : ''
    ]
      .filter(Boolean)
      .join(' · ')
  }
  if (event.preview) return event.preview
  return preview(data, 220)
}

const parseMaybeJson = (value: unknown): any => {
  if (!value || typeof value !== 'string') return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

const truncateText = (value: unknown, max = 1200) => {
  const text = String(value || '').trim()
  return text.length > max ? `${text.slice(0, max)}\n...（已截断）` : text
}

const writeClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('已复制')
  } catch {
    ElMessage.error('复制失败')
  }
}

const formatJson = (value: unknown) => {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value || '')
  }
}

const formatCompactJson = (value: unknown) => {
  const text = formatJson(value)
  return truncateText(text, 1600)
}

const buildOverviewText = () =>
  [
    '# Agent 运行详情',
    '',
    `会话：${props.currentConvId || '-'}`,
    `消息：${selectedRunMessage.value?.id || '-'}`,
    `runId：${selectedRunMeta.value.runId || '-'}`,
    `status：${selectedRunStatus.value}`,
    `lastEvent：${selectedRunEvents.value[selectedRunEvents.value.length - 1]?.type || props.agentDebug.lastEventType || '-'}`,
    `chunk：${selectedRunChunkStats.value.count} / ${selectedRunChunkStats.value.chars} chars`,
    `completed：${selectedRunCompletedChars.value} chars`,
    `history：${selectedRunMeta.value.historyMessages ?? props.agentDebug.historyMessages} 条 / ${
      selectedRunMeta.value.historyChars ?? props.agentDebug.historyChars
    } chars / ${
      (selectedRunMeta.value.maxHistoryRounds ?? props.agentDebug.historyRounds) === 0
        ? '全部'
        : `${selectedRunMeta.value.maxHistoryRounds ?? props.agentDebug.historyRounds} 轮`
    }`,
    selectedRunMeta.value.compactedHistory
      ? `compacted：${selectedRunMeta.value.compactedMessages || 0} messages / ${
          selectedRunMeta.value.compactedSummaryChars || 0
        } chars`
      : '',
    `tokens：total=${selectedRunDisplayUsage.value.totalTokens || '-'}, prompt=${selectedRunDisplayUsage.value.promptTokens || '-'}, completion=${selectedRunDisplayUsage.value.completionTokens || '-'}, reasoning=${selectedRunDisplayUsage.value.reasoningTokens || '-'}`,
    `context：estimated=${selectedRunContext.value.estimatedTokens || '-'}, ratio=${
      selectedRunContext.value.ratio ? `${(selectedRunContext.value.ratio * 100).toFixed(1)}%` : '-'
    }`,
    `reasoning：${normalizeReasoningLabel(selectedRunMeta.value.reasoningEffort || props.agentDebug.reasoningEffort)}`,
    `workspace：${selectedRunMeta.value.workspace || '-'}`,
    `duration：${formatDuration(selectedRunDuration.value)}`,
    '',
    overviewItems.value.map((item) => `- ${item.label}: ${item.value}`).join('\n')
  ].join('\n')

const buildEventsText = (events = filteredEvents.value) =>
  [
    '## 运行事件',
    '',
    ...events.map((event, index) =>
      [
        `### ${index + 1}. ${eventTitle(event)} (${event.type})`,
        eventMeta(event) ? `meta：${eventMeta(event)}` : '',
        '```json',
        formatJson(event.data || event),
        '```'
      ]
        .filter(Boolean)
        .join('\n')
    )
  ].join('\n\n')

const buildToolsText = () =>
  [
    '## 工具与终端',
    '',
    ...toolDetails.value.map((item, index) =>
      [
        `### ${index + 1}. ${item.title}`,
        `status：${item.status}`,
        item.command ? `command：${item.command}` : '',
        item.workdir ? `workdir：${item.workdir}` : '',
        item.exitCode !== null ? `exit：${item.exitCode}` : '',
        item.path ? `path：${item.path}` : '',
        item.stdout ? `stdout：\n\`\`\`\n${item.stdout}\n\`\`\`` : '',
        item.stderr ? `stderr：\n\`\`\`\n${item.stderr}\n\`\`\`` : '',
        item.result ? `result：\n\`\`\`json\n${item.result}\n\`\`\`` : ''
      ]
        .filter(Boolean)
        .join('\n')
    )
  ].join('\n\n')

const buildToolSummaryText = (items = toolDetails.value) =>
  [
    '## 工具摘要',
    '',
    ...items.map((item, index) =>
      [
        `### ${index + 1}. ${item.title}`,
        `status：${item.status}`,
        item.command ? `command：${item.command}` : '',
        item.workdir ? `workdir：${item.workdir}` : '',
        item.exitCode !== null ? `exit：${item.exitCode}` : '',
        item.path ? `path：${item.path}` : '',
        item.stderr ? `stderr：\n\`\`\`\n${truncateText(item.stderr, 1200)}\n\`\`\`` : '',
        item.stdout ? `stdout：\n\`\`\`\n${truncateText(item.stdout, 800)}\n\`\`\`` : '',
        item.result
          ? `result摘要：\n\`\`\`json\n${formatCompactJson(parseMaybeJson(item.result) || item.result)}\n\`\`\``
          : ''
      ]
        .filter(Boolean)
        .join('\n')
    )
  ].join('\n\n')

const buildSaveText = () =>
  [
    '## 保存链路（全局最近一次保存）',
    '',
    `attempt：#${props.saveDebug.attempt}`,
    `reason：${props.saveDebug.reason || '-'}`,
    `status：${props.saveDebug.running ? '保存中' : props.saveDebug.finishedAt || '-'}`,
    `payload(${props.saveDebug.payloadCount})：${props.saveDebug.payloadSummary || '-'}`,
    `result(${props.saveDebug.resultCount})：${props.saveDebug.resultSummary || '-'}`,
    props.saveDebug.error ? `error：${props.saveDebug.error}` : ''
  ]
    .filter(Boolean)
    .join('\n')

const buildToolRetryPayload = (item: ToolDetail) => {
  const prompt = [
    '请重新执行下面这个工具调用，并根据结果继续处理。',
    '',
    `工具：${item.title}`,
    `状态：${item.status}`,
    item.command ? `命令：${item.command}` : '',
    item.workdir ? `工作目录：${item.workdir}` : '',
    item.exitCode !== null ? `退出码：${item.exitCode}` : '',
    item.path ? `路径：${item.path}` : '',
    item.stdout ? `stdout：\n${item.stdout}` : '',
    item.stderr ? `stderr：\n${item.stderr}` : '',
    item.result ? `result：\n${item.result}` : ''
  ]
    .filter(Boolean)
    .join('\n')
  return { prompt, source: item }
}

const buildToolContinuePayload = (item: ToolDetail) => {
  const relatedTools = toolDetails.value.filter(
    (detail) => detail.level === 'error' || detail.id === item.id
  )
  const recentEvents = selectedRunEvents.value.slice(-12)
  const prompt = [
    '请从下面这个工具调用结果继续，不要让我重新描述上下文。请先判断失败原因或下一步动作，再继续执行需要的本地工具。',
    '',
    '当前关注的工具调用：',
    '```json',
    formatCompactJson(item),
    '```',
    '',
    buildToolSummaryText(relatedTools.length ? relatedTools : [item]),
    '',
    '## 最近运行事件摘要',
    '',
    ...recentEvents.map((event, index) =>
      [
        `${index + 1}. ${eventTitle(event)} (${event.type})`,
        eventMeta(event) ? `   meta：${eventMeta(event)}` : '',
        `   preview：${truncateText(eventPreview(event), 320)}`
      ]
        .filter(Boolean)
        .join('\n')
    )
  ].join('\n')
  return { prompt, source: item }
}

const buildEventContinuePayload = (event: any) => {
  const recentEvents = selectedRunEvents.value.slice(-12)
  const errorTools = toolDetails.value.filter((item) => item.level === 'error')
  const prompt = [
    '请从下面这个 Agent 运行事件继续分析和修复。请结合已有事件链判断下一步，并在需要时调用本地工具。',
    '',
    '当前失败/异常事件：',
    '```json',
    formatCompactJson(event.data || event),
    '```',
    '',
    errorTools.length ? buildToolSummaryText(errorTools) : '',
    '',
    '## 最近运行事件摘要',
    '',
    ...recentEvents.map((item, index) =>
      [
        `${index + 1}. ${eventTitle(item)} (${item.type})`,
        eventMeta(item) ? `   meta：${eventMeta(item)}` : '',
        `   preview：${truncateText(eventPreview(item), 320)}`
      ]
        .filter(Boolean)
        .join('\n')
    )
  ].join('\n')
  return { prompt, source: event }
}

const buildMessagesText = () =>
  [
    '## 消息快照',
    '',
    '### 内存消息',
    ...props.messages.map((message) =>
      [
        `- ${message.role} ${message.id}`,
        `  conv：${message.conversationId || '-'}`,
        `  contentLength：${String(message.content || '').length}`,
        `  segments：${message.segments?.length || 0}`,
        `  preview：${preview(message.content, 240)}`
      ].join('\n')
    ),
    '',
    '### 本地已保存',
    ...props.localMessages.map((message) =>
      [
        `- ${message.role} ${message.id}`,
        `  conv：${message.conversationId || '-'}`,
        `  contentLength：${String(message.content || '').length}`,
        `  segments：${Array.isArray(message.segments) ? message.segments.length : 0}`,
        `  preview：${preview(message.content, 240)}`
      ].join('\n')
    )
  ].join('\n')

const copyAll = () =>
  writeClipboard(
    [
      buildOverviewText(),
      buildEventsText(selectedRunEvents.value),
      buildToolsText(),
      buildSaveText(),
      buildMessagesText()
    ].join('\n\n')
  )

const copyEvents = () => writeClipboard(buildEventsText())
const copyTools = () => writeClipboard(buildToolsText())
const copySave = () => writeClipboard(buildSaveText())

const preview = (value: unknown, max = 120) => {
  const text = typeof value === 'string' ? value : JSON.stringify(value || '')
  if (!text || text === '""') return '(空)'
  return text.length > max ? `${text.slice(0, max)}...` : text
}
</script>

<style scoped lang="scss">
.local-debug-panel {
  display: flex;
  flex: 0 0 630px;
  flex-direction: column;
  min-width: 0;
  border-left: 1px solid var(--el-border-color-lighter);
  background: var(--default-box-color);
}

.debug-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);

  strong {
    display: block;
    color: var(--el-text-color-primary);
    font-size: 13px;
  }

  span {
    display: block;
    max-width: 280px;
    overflow: hidden;
    color: var(--el-text-color-secondary);
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.debug-header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.run-overview {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.overview-item {
  display: grid;
  gap: 2px;
  padding: 8px 6px;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  background: var(--el-fill-color-extra-light);
  text-align: center;
}

.overview-value {
  color: var(--el-text-color-primary);
  font-size: 16px;
  font-weight: 600;

  &.success {
    color: var(--el-color-success);
  }

  &.warning {
    color: var(--el-color-warning);
  }

  &.error {
    color: var(--el-color-danger);
  }
}

.overview-label {
  color: var(--el-text-color-secondary);
  font-size: 11px;
}

.debug-meta {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--el-border-color-extra-light);
  color: var(--el-text-color-secondary);
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  font-size: 11px;
}

.run-history {
  display: grid;
  gap: 6px;
  max-height: 188px;
  padding: 10px 12px;
  overflow: auto;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.run-history-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--el-text-color-primary);
  font-size: 12px;

  span {
    color: var(--el-text-color-placeholder);
    font-size: 11px;
  }
}

.run-history-item {
  display: grid;
  grid-template-columns: 48px minmax(84px, 1.2fr) 44px 70px 52px 54px minmax(70px, 0.9fr) 38px;
  gap: 6px;
  align-items: center;
  width: 100%;
  min-height: 32px;
  padding: 6px 8px;
  color: var(--el-text-color-secondary);
  font-size: 11px;
  text-align: left;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  background: var(--el-fill-color-extra-light);
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background 0.16s ease;

  &.active {
    border-color: var(--el-color-primary-light-5);
    background: var(--el-color-primary-light-9);
  }

  &.error {
    border-color: var(--el-color-danger-light-7);
  }

  &.running {
    border-color: var(--el-color-warning-light-7);
  }

  &:hover {
    border-color: var(--el-color-primary-light-6);
    background: var(--el-fill-color-lighter);
  }
}

.run-status {
  color: var(--el-color-primary);
  font-weight: 650;
}

.run-history-item.error .run-status {
  color: var(--el-color-danger);
}

.run-history-item.running .run-status {
  color: var(--el-color-warning);
}

.run-title,
.run-workspace,
.run-time,
.run-meta {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.run-title {
  color: var(--el-text-color-primary);
  font-weight: 600;
}

.run-workspace,
.run-time,
.run-meta {
  color: var(--el-text-color-placeholder);
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
}

.event-filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.filter-spacer {
  flex: 1 1 auto;
}

.filter-btn {
  height: 24px;
  padding: 0 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-blank);
  cursor: pointer;

  &.active {
    color: var(--el-color-primary);
    border-color: var(--el-color-primary-light-5);
    background: var(--el-color-primary-light-9);
  }
}

.debug-section {
  padding: 12px;

  h4 {
    margin: 0 0 8px;
    color: var(--el-text-color-primary);
    font-size: 12px;

    small {
      margin-left: 6px;
      color: var(--el-text-color-placeholder);
      font-size: 11px;
      font-weight: 400;
    }
  }
}

.empty-tip {
  padding: 12px;
  color: var(--el-text-color-placeholder);
  font-size: 12px;
  text-align: center;

  &.compact {
    padding: 6px 0;
    text-align: left;
  }
}

.debug-card {
  padding: 8px;
  margin-bottom: 8px;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  background: var(--el-fill-color-extra-light);

  &.saved {
    background: var(--el-color-primary-light-9);
  }

  &.event {
    background: var(--el-fill-color-lighter);
  }

  &.success {
    border-color: var(--el-color-success-light-7);
  }

  &.warning,
  &.running {
    border-color: var(--el-color-warning-light-7);
  }

  &.error {
    border-color: var(--el-color-danger-light-5);
    background: var(--el-color-danger-light-9);
  }

  &.save {
    background: var(--el-fill-color-blank);
  }

  p {
    margin: 4px 0 0;
    color: var(--el-text-color-secondary);
    font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
    font-size: 11px;
    line-height: 1.5;
    word-break: break-all;
  }
}

.debug-card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--el-text-color-primary);
  font-size: 12px;

  code {
    min-width: 0;
    overflow: hidden;
    color: var(--el-text-color-placeholder);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.debug-card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 8px;
}

.structured-result {
  display: grid;
  gap: 6px;
  margin-top: 8px;
  padding: 8px;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  background: var(--el-fill-color-blank);
}

.result-summary {
  color: var(--el-text-color-primary);
  font-size: 12px;
  font-weight: 500;
}

.result-row {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 8px;
  align-items: center;
  color: var(--el-text-color-secondary);
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  font-size: 11px;

  small {
    grid-column: 2;
    overflow: hidden;
    color: var(--el-text-color-placeholder);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.result-type {
  color: var(--el-color-primary);
  font-size: 10px;
  font-weight: 600;

  &.directory {
    color: var(--el-color-warning);
  }
}

.result-path {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-preview {
  max-height: 180px;
  margin: 0;
  overflow: auto;
  color: var(--el-text-color-secondary);
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
}

.debug-sidebar,
.debug-main {
  display: contents;
}

.local-debug-panel {
  display: grid;
  flex: 0 0 var(--ai-chat-debug-height, 300px);
  grid-template-rows: 58px minmax(0, 1fr);
  grid-template-columns: 250px 300px minmax(0, 1fr);
  gap: 0;
  width: 100%;
  min-height: 238px;
  max-height: 360px;
  overflow: hidden;
  background: var(--default-box-color);
  border-top: 1px solid var(--el-border-color-lighter);
  border-left: 0;
  box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.08);
}

.debug-header {
  grid-row: 1;
  grid-column: 1;
  min-width: 0;
  padding: 10px 12px;
  border-right: 1px solid var(--el-border-color-extra-light);
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.debug-header span {
  max-width: 160px;
}

.run-overview {
  grid-row: 1;
  grid-column: 2 / -1;
  display: flex;
  align-self: stretch;
  gap: 6px;
  min-width: 0;
  padding: 7px 10px;
  overflow-x: auto;
  overflow-y: hidden;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.overview-item {
  flex: 0 0 112px;
  min-height: 0;
  padding: 5px 6px;
}

.overview-value {
  font-size: 13px;
}

.run-history {
  grid-row: 2;
  grid-column: 1;
  align-self: stretch;
  max-height: none;
  min-height: 0;
  padding: 8px;
  overflow: auto;
  border-right: 1px solid var(--el-border-color-extra-light);
  border-bottom: 0;
}

.run-history-item {
  grid-template-columns: 48px minmax(0, 1fr);
  gap: 4px 6px;
  min-height: 0;
}

.run-meta,
.run-workspace,
.run-time {
  font-size: 10px;
}

.debug-meta {
  grid-row: 2;
  grid-column: 2;
  align-self: stretch;
  display: grid;
  align-content: start;
  gap: 5px;
  max-height: none;
  min-height: 0;
  padding: 8px;
  overflow: auto;
  border-right: 1px solid var(--el-border-color-extra-light);
  border-bottom: 0;
}

.debug-meta span {
  max-width: none;
  padding: 4px 7px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: var(--el-fill-color-extra-light);
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 999px;
}

.event-filters {
  grid-row: 2;
  grid-column: 3;
  align-self: start;
  min-width: 0;
  margin-top: 0;
  padding: 8px 10px 6px;
  border-bottom: 0;
}

.filter-btn {
  height: 22px;
  font-size: 11px;
}

.debug-section {
  min-height: 0;
  padding: 8px;
  overflow: auto;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
}

.debug-section h4 {
  position: sticky;
  top: -8px;
  z-index: 1;
  padding: 0 0 6px;
  background: var(--el-fill-color-blank);
}

.debug-card {
  padding: 7px;
  margin-bottom: 6px;
}

.debug-card p {
  font-size: 10px;
  line-height: 1.45;
}

.debug-card-title {
  font-size: 11px;
}

.structured-result {
  padding: 6px;
}

.result-preview {
  max-height: 120px;
}

.usage-summary {
  background: linear-gradient(135deg, var(--el-fill-color-blank), var(--el-fill-color-extra-light));
}

.usage-round,
.usage-compaction {
  p {
    font-variant-numeric: tabular-nums;
  }
}

.usage-subtitle {
  margin: 10px 0 6px;
  color: var(--el-text-color-primary);
  font-size: 11px;
  font-weight: 700;
}

.local-debug-panel {
  min-height: 180px;
  max-height: none;
}

.debug-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}

.debug-title-block {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.debug-title-block strong,
.debug-title-block span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.debug-title-block span {
  max-width: none;
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
}

.run-history {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  padding: 0;
  overflow: hidden;
}

.run-history-title {
  padding: 8px;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.run-history-scroll,
.debug-meta-scroll,
.debug-section-scroll {
  min-height: 0;
  height: 100%;
}

.run-history-body,
.debug-meta-body,
.debug-section-body {
  min-width: 0;
}

.run-history-body {
  display: grid;
  gap: 6px;
  padding: 8px;
}

.debug-meta {
  padding: 0;
  overflow: hidden;
}

.debug-meta-body {
  display: grid;
  gap: 5px;
  padding: 8px;
}

.debug-section {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  padding: 0;
  overflow: hidden;
}

.debug-section h4 {
  position: static;
  top: auto;
  z-index: auto;
  min-width: 0;
  padding: 9px 10px;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.debug-section > .empty-tip {
  margin: 8px;
}

.debug-section-body {
  padding: 8px;
}

.local-debug-panel.is-standalone {
  grid-template-rows: 1fr;
  grid-template-columns: clamp(300px, 28vw, 360px) minmax(0, 1fr);
  height: 100%;
  min-height: 0;
  max-height: none;
  border-top: 0;
  border-left: 0;
  box-shadow: none;
}

.local-debug-panel.is-standalone .debug-sidebar,
.local-debug-panel.is-standalone .debug-main {
  display: grid;
  min-width: 0;
  min-height: 0;
}

.local-debug-panel.is-standalone .debug-sidebar {
  grid-row: 1;
  grid-column: 1;
  grid-template-rows: auto minmax(120px, 22vh) minmax(0, 1fr);
  border-right: 1px solid var(--el-border-color-extra-light);
}

.local-debug-panel.is-standalone .debug-main {
  grid-row: 1;
  grid-column: 2;
  grid-template-rows: auto auto minmax(0, 1fr);
}

.local-debug-panel.is-standalone .debug-header {
  grid-row: 1;
  grid-column: 1;
  border-right: 0;
}

.local-debug-panel.is-standalone .run-history {
  grid-row: 2;
  grid-column: 1;
  border-right: 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.local-debug-panel.is-standalone .debug-meta {
  grid-row: 3;
  grid-column: 1;
  border-right: 0;
  border-bottom: 0;
}

.local-debug-panel.is-standalone .debug-meta-body {
  gap: 4px;
}

.local-debug-panel.is-standalone .debug-meta span {
  padding: 5px 0;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);
  border-radius: 0;
}

.local-debug-panel.is-standalone .run-overview-scroll {
  grid-row: 1;
  grid-column: 1;
  height: auto;
}

.local-debug-panel.is-standalone .event-filters {
  grid-row: 2;
  grid-column: 1;
  align-self: stretch;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.local-debug-panel.is-standalone .debug-sections {
  grid-row: 3;
  grid-column: 1;
  min-height: 0;
  padding: 10px 12px 12px;
  margin-top: 0;
}

.local-debug-panel.is-standalone .debug-sections-scroll :deep(.debug-sections-wrap) {
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-gutter: stable;
}

.local-debug-panel.is-standalone .debug-sections-scroll :deep(.debug-sections-view) {
  width: 100%;
  min-height: 100%;
}

.local-debug-panel.is-standalone .debug-sections-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-rows: minmax(0, auto);
  align-items: start;
  gap: 12px;
  min-width: 0;
  padding-bottom: 2px;
}

.local-debug-panel.is-standalone .debug-section:first-child {
  grid-row: auto;
}

.local-debug-panel.is-standalone .debug-section {
  display: flex;
  flex-direction: column;
  height: min(320px, 36vh);
  min-height: 0;
  margin-right: 12px;
}

.local-debug-panel.is-standalone .debug-section:nth-child(1) {
  min-height: 320px;
}

.local-debug-panel.is-standalone .debug-section:nth-child(2) {
  min-height: 220px;
}

.local-debug-panel.is-standalone .debug-section-scroll {
  flex: 1 1 auto;
  height: 100%;
  min-height: 0;
}

.local-debug-panel.is-standalone .debug-section-scroll :deep(.el-scrollbar__wrap) {
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
}

.local-debug-panel.is-standalone .debug-section-scroll :deep(.el-scrollbar__view) {
  width: 100%;
}

.local-debug-panel.is-standalone .debug-section:nth-child(1) .debug-section-scroll {
  max-height: 100%;
}

.local-debug-panel.is-standalone .debug-section:nth-child(2) .debug-section-scroll {
  max-height: 100%;
}

.local-debug-panel.is-standalone .debug-section:nth-child(n + 4) .debug-section-scroll {
  max-height: 100%;
}

.local-debug-panel.is-standalone .debug-section-body > .empty-tip {
  display: grid;
  min-height: 120px;
  place-items: center;
}

.local-debug-panel.is-standalone .run-overview-scroll :deep(.el-scrollbar__view) {
  min-width: 0;
}

.local-debug-panel.is-standalone .run-overview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
  gap: 8px;
  min-width: 0;
  height: auto;
  padding: 10px 12px;
}

.local-debug-panel.is-standalone .overview-item {
  flex: initial;
}

.local-debug-panel.is-standalone .debug-meta-scroll :deep(.el-scrollbar__wrap),
.local-debug-panel.is-standalone .run-history-scroll :deep(.el-scrollbar__wrap) {
  height: 100%;
}

.local-debug-panel.is-standalone .debug-card,
.local-debug-panel.is-standalone .structured-result,
.local-debug-panel.is-standalone .result-summary,
.local-debug-panel.is-standalone .result-row,
.local-debug-panel.is-standalone .result-preview-scroll,
.local-debug-panel.is-standalone .result-preview {
  min-width: 0;
  max-width: 100%;
}

.local-debug-panel.is-standalone .debug-card {
  overflow: hidden;
}

.local-debug-panel.is-standalone .debug-card p,
.local-debug-panel.is-standalone .result-summary,
.local-debug-panel.is-standalone .result-row small,
.local-debug-panel.is-standalone .result-preview {
  overflow-wrap: anywhere;
  word-break: break-word;
}

.local-debug-panel.is-standalone .result-row small {
  white-space: normal;
}

.local-debug-panel.is-standalone .result-preview {
  max-height: none;
  padding: 6px 8px;
  overflow: visible;
  white-space: pre-wrap;
}

.local-debug-panel.is-standalone .debug-card p {
  font-size: 11px;
  line-height: 1.55;
}

.local-debug-panel.is-standalone .debug-card-title {
  font-size: 12px;
}

@media (min-width: 1181px) and (min-aspect-ratio: 5/4) {
  .local-debug-panel.is-standalone .debug-sections-grid {
    grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr);
    grid-auto-rows: minmax(180px, auto);
  }

  .local-debug-panel.is-standalone .debug-section:nth-child(1) {
    grid-row: span 2;
    min-height: 360px;
  }

  .local-debug-panel.is-standalone .debug-section:nth-child(2),
  .local-debug-panel.is-standalone .debug-section:nth-child(3) {
    min-height: 220px;
  }

  .local-debug-panel.is-standalone .debug-section:nth-child(4),
  .local-debug-panel.is-standalone .debug-section:nth-child(5),
  .local-debug-panel.is-standalone .debug-section:nth-child(6) {
    min-height: 180px;
  }

  .local-debug-panel.is-standalone .debug-section:nth-child(1) .debug-section-scroll {
    max-height: 100%;
  }

  .local-debug-panel.is-standalone .debug-section:nth-child(2) .debug-section-scroll,
  .local-debug-panel.is-standalone .debug-section:nth-child(3) .debug-section-scroll {
    max-height: 100%;
  }
}

@media (max-width: 1180px) {
  .local-debug-panel.is-standalone {
    grid-template-columns: 320px minmax(0, 1fr);
  }

  .local-debug-panel.is-standalone .debug-sections-grid {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 861px) and (max-aspect-ratio: 5/4) {
  .local-debug-panel.is-standalone {
    grid-template-columns: clamp(280px, 32vw, 340px) minmax(0, 1fr);
  }

  .local-debug-panel.is-standalone .debug-sections-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 860px) {
  .local-debug-panel.is-standalone {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(220px, 34vh) minmax(0, 1fr);
  }

  .local-debug-panel.is-standalone .debug-sidebar {
    grid-row: 1;
    grid-column: 1;
    grid-template-rows: auto minmax(88px, 1fr);
    border-right: 0;
    border-bottom: 1px solid var(--el-border-color-extra-light);
  }

  .local-debug-panel.is-standalone .debug-meta {
    display: none;
  }

  .local-debug-panel.is-standalone .debug-main {
    grid-row: 2;
    grid-column: 1;
  }

  .local-debug-panel.is-standalone .filter-spacer {
    display: none;
  }

  .local-debug-panel.is-standalone .event-filters,
  .local-debug-panel.is-standalone .debug-card-actions {
    justify-content: flex-start;
  }
}

.debug-header {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto auto;
  align-content: center;
  gap: 5px;
}

.debug-title-block {
  gap: 3px;
}

.debug-title-block strong {
  font-size: 12px;
  line-height: 1.25;
}

.debug-title-block span {
  width: 100%;
  font-size: 10px;
  line-height: 1.3;
}

.debug-header-actions {
  min-width: 0;
  justify-content: flex-start;
  gap: 2px;
}

.debug-header-actions :deep(.el-button) {
  height: 22px;
  padding: 0 4px;
  margin-left: 0;
  font-size: 11px;
}

.debug-sections {
  grid-row: 2;
  grid-column: 3;
  min-width: 0;
  min-height: 0;
  padding: 0 10px 10px;
  margin-top: 42px;
  overflow: hidden;
}

.debug-sections-scroll {
  min-height: 0;
  height: 100%;
}

.debug-sections-scroll :deep(.debug-sections-wrap) {
  height: 100%;
  overflow-x: auto;
  overflow-y: hidden;
}

.debug-sections-scroll :deep(.debug-sections-view) {
  height: 100%;
  min-height: 0;
}

.debug-sections-grid {
  display: grid;
  grid-template-columns:
    minmax(220px, 1fr)
    minmax(260px, 1.15fr)
    minmax(230px, 1fr)
    minmax(180px, 0.8fr)
    minmax(190px, 0.85fr)
    minmax(190px, 0.85fr);
  gap: 8px;
  align-items: stretch;
  min-width: 1280px;
  height: 100%;
  min-height: 0;
}

.run-history-scroll :deep(.el-scrollbar__wrap),
.debug-meta-scroll :deep(.el-scrollbar__wrap),
.debug-section-scroll :deep(.el-scrollbar__wrap) {
  height: 100%;
}

.run-history-scroll :deep(.el-scrollbar__view),
.debug-meta-scroll :deep(.el-scrollbar__view),
.debug-section-scroll :deep(.el-scrollbar__view) {
  min-height: 100%;
}

.debug-section-body > .empty-tip {
  margin: 0;
}

.run-overview-scroll {
  grid-row: 1;
  grid-column: 2 / -1;
  min-width: 0;
  min-height: 0;
  height: 100%;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.run-overview-scroll :deep(.el-scrollbar__wrap) {
  height: 100%;
  overflow-x: auto;
  overflow-y: hidden;
}

.run-overview-scroll :deep(.el-scrollbar__view) {
  min-width: max-content;
  height: 100%;
}

.run-overview {
  display: flex;
  align-items: stretch;
  gap: 6px;
  min-width: max-content;
  height: 100%;
  padding: 7px 10px;
  overflow: visible;
  border-bottom: 0;
}

.debug-card,
.structured-result,
.result-summary,
.result-row,
.result-preview-scroll,
.result-preview {
  min-width: 0;
  max-width: 100%;
}

.debug-card {
  overflow: hidden;
}

.debug-card p,
.result-summary,
.result-row small,
.result-preview {
  overflow-wrap: anywhere;
  word-break: break-word;
}

.debug-card-title {
  min-width: 0;

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.debug-section-scroll :deep(.el-scrollbar__wrap) {
  overflow-x: hidden;
  overflow-y: auto;
}

.debug-section-scroll :deep(.el-scrollbar__view) {
  width: 100%;
}

.result-row small {
  white-space: normal;
}

.result-preview-scroll {
  margin-top: 6px;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  background: var(--el-fill-color-blank);
}

.result-preview-scroll :deep(.el-scrollbar__wrap) {
  overflow-x: hidden;
  overflow-y: auto;
}

.result-preview {
  max-height: none;
  padding: 6px 8px;
  overflow: visible;
  white-space: pre-wrap;
}

.local-debug-panel.is-standalone .debug-sections-scroll :deep(.debug-sections-wrap) {
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-gutter: stable;
}

.local-debug-panel.is-standalone {
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: clamp(300px, 24vw, 380px) minmax(0, 1fr);
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  max-height: none;
  overflow: hidden;
  border: 0;
  box-shadow: none;
}

.local-debug-panel.is-standalone .debug-sidebar,
.local-debug-panel.is-standalone .debug-main {
  display: grid;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.local-debug-panel.is-standalone .debug-sidebar {
  grid-row: 1;
  grid-column: 1;
  grid-template-rows: auto clamp(132px, 20vh, 260px) minmax(0, 1fr);
  border-right: 1px solid var(--el-border-color-extra-light);
  border-bottom: 0;
}

.local-debug-panel.is-standalone .debug-main {
  grid-row: 1;
  grid-column: 2;
  grid-template-rows: auto auto minmax(0, 1fr);
}

.local-debug-panel.is-standalone .debug-header,
.local-debug-panel.is-standalone .run-history,
.local-debug-panel.is-standalone .debug-meta,
.local-debug-panel.is-standalone .run-overview-scroll,
.local-debug-panel.is-standalone .event-filters,
.local-debug-panel.is-standalone .debug-sections {
  min-width: 0;
}

.local-debug-panel.is-standalone .debug-header {
  grid-row: 1;
  grid-column: 1;
  border-right: 0;
}

.local-debug-panel.is-standalone .run-history {
  grid-row: 2;
  grid-column: 1;
  max-height: none;
  min-height: 0;
  border-right: 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.local-debug-panel.is-standalone .debug-meta {
  grid-row: 3;
  grid-column: 1;
  max-height: none;
  min-height: 0;
  border-right: 0;
  border-bottom: 0;
}

.local-debug-panel.is-standalone .debug-meta-body {
  align-content: start;
  gap: 6px;
}

.local-debug-panel.is-standalone .debug-meta span {
  min-width: 0;
  padding: 5px 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: var(--el-fill-color-extra-light);
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
}

.local-debug-panel.is-standalone .run-overview-scroll {
  grid-row: 1;
  grid-column: 1;
  height: auto;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.local-debug-panel.is-standalone .run-overview-scroll :deep(.el-scrollbar__wrap) {
  height: auto;
  overflow-x: hidden;
  overflow-y: hidden;
}

.local-debug-panel.is-standalone .run-overview-scroll :deep(.el-scrollbar__view) {
  min-width: 0;
  height: auto;
}

.local-debug-panel.is-standalone .run-overview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(104px, 1fr));
  gap: 8px;
  min-width: 0;
  height: auto;
  padding: 10px 12px;
}

.local-debug-panel.is-standalone .overview-item {
  display: grid;
  flex: initial;
  align-content: center;
  gap: 3px;
  min-width: 0;
  min-height: 50px;
  padding: 8px 10px;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  background: linear-gradient(180deg, var(--el-fill-color-blank), var(--el-fill-color-extra-light));
  text-align: center;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 55%);
}

.local-debug-panel.is-standalone .overview-value {
  color: var(--el-text-color-primary);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.local-debug-panel.is-standalone .overview-value.success {
  color: var(--el-color-success);
}

.local-debug-panel.is-standalone .overview-value.warning {
  color: var(--el-color-warning);
}

.local-debug-panel.is-standalone .overview-value.error {
  color: var(--el-color-danger);
}

.local-debug-panel.is-standalone .overview-label {
  color: var(--el-text-color-secondary);
  font-size: 11px;
  line-height: 1.25;
}

.local-debug-panel.is-standalone .event-filters {
  grid-row: 2;
  grid-column: 1;
  align-self: stretch;
  margin-top: 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.local-debug-panel.is-standalone .debug-sections {
  grid-row: 3;
  grid-column: 1;
  min-height: 0;
  padding: 12px;
  margin-top: 0;
  overflow: hidden;
}

.local-debug-panel.is-standalone .debug-sections-scroll {
  height: 100%;
  min-height: 0;
}

.local-debug-panel.is-standalone .debug-sections-scroll :deep(.debug-sections-wrap) {
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-gutter: stable;
}

.local-debug-panel.is-standalone .debug-sections-scroll :deep(.debug-sections-view) {
  width: 100%;
  min-width: 0;
  min-height: 100%;
  height: auto;
}

.local-debug-panel.is-standalone .debug-sections-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr));
  grid-auto-rows: auto;
  align-items: start;
  gap: 12px;
  width: calc(100% - 6px);
  min-width: 0;
  min-height: 100%;
  height: auto;
  padding: 0 6px 2px 0;
}

.local-debug-panel.is-standalone .debug-section,
.local-debug-panel.is-standalone .debug-section:nth-child(1),
.local-debug-panel.is-standalone .debug-section:nth-child(2),
.local-debug-panel.is-standalone .debug-section:nth-child(3),
.local-debug-panel.is-standalone .debug-section:nth-child(4),
.local-debug-panel.is-standalone .debug-section:nth-child(5),
.local-debug-panel.is-standalone .debug-section:nth-child(6) {
  grid-row: auto;
  grid-column: auto;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  min-width: 0;
  min-height: 240px;
  height: clamp(260px, 32vh, 420px);
  max-height: none;
  padding: 0;
  margin-right: 0;
  overflow: hidden;
}

.local-debug-panel.is-standalone .debug-section:first-child {
  grid-column: 1 / -1;
  min-height: 300px;
  height: clamp(320px, 36vh, 520px);
}

.local-debug-panel.is-standalone .debug-section-scroll,
.local-debug-panel.is-standalone .debug-section:nth-child(1) .debug-section-scroll,
.local-debug-panel.is-standalone .debug-section:nth-child(2) .debug-section-scroll,
.local-debug-panel.is-standalone .debug-section:nth-child(n + 4) .debug-section-scroll {
  flex: initial;
  min-height: 0;
  height: 100%;
  max-height: none;
}

.local-debug-panel.is-standalone .debug-section-scroll :deep(.el-scrollbar__wrap) {
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
}

.local-debug-panel.is-standalone .debug-section-scroll :deep(.el-scrollbar__view) {
  width: 100%;
  min-height: 100%;
}

.local-debug-panel.is-standalone .debug-card,
.local-debug-panel.is-standalone .structured-result,
.local-debug-panel.is-standalone .result-summary,
.local-debug-panel.is-standalone .result-row,
.local-debug-panel.is-standalone .result-preview-scroll,
.local-debug-panel.is-standalone .result-preview {
  min-width: 0;
  max-width: 100%;
}

.local-debug-panel.is-standalone .debug-card p,
.local-debug-panel.is-standalone .result-summary,
.local-debug-panel.is-standalone .result-row small,
.local-debug-panel.is-standalone .result-preview {
  overflow-wrap: anywhere;
  word-break: break-word;
}

.local-debug-panel.is-standalone .debug-card-title {
  min-width: 0;
}

.local-debug-panel.is-standalone .debug-card-title span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 1180px), (max-aspect-ratio: 5/4) {
  .local-debug-panel.is-standalone {
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
  }

  .local-debug-panel.is-standalone .debug-sidebar {
    grid-row: 1;
    grid-column: 1;
    grid-template-rows: auto clamp(140px, 17vh, 240px);
    grid-template-columns: minmax(260px, 0.95fr) minmax(320px, 1.05fr);
    border-right: 0;
    border-bottom: 1px solid var(--el-border-color-extra-light);
  }

  .local-debug-panel.is-standalone .debug-header {
    grid-row: 1;
    grid-column: 1 / -1;
  }

  .local-debug-panel.is-standalone .run-history {
    grid-row: 2;
    grid-column: 1;
    border-right: 1px solid var(--el-border-color-extra-light);
    border-bottom: 0;
  }

  .local-debug-panel.is-standalone .debug-meta {
    grid-row: 2;
    grid-column: 2;
    border-right: 0;
    border-bottom: 0;
  }

  .local-debug-panel.is-standalone .debug-meta-body {
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 6px;
  }

  .local-debug-panel.is-standalone .debug-main {
    grid-row: 2;
    grid-column: 1;
  }

  .local-debug-panel.is-standalone .event-filters,
  .local-debug-panel.is-standalone .debug-card-actions {
    justify-content: flex-start;
  }

  .local-debug-panel.is-standalone .filter-spacer {
    display: none;
  }

  .local-debug-panel.is-standalone .debug-sections-grid {
    grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr));
  }
}

@media (max-width: 760px) {
  .local-debug-panel.is-standalone .debug-sidebar {
    grid-template-rows: auto clamp(120px, 20vh, 200px) clamp(120px, 18vh, 180px);
    grid-template-columns: minmax(0, 1fr);
  }

  .local-debug-panel.is-standalone .run-history {
    grid-row: 2;
    grid-column: 1;
    border-right: 0;
    border-bottom: 1px solid var(--el-border-color-extra-light);
  }

  .local-debug-panel.is-standalone .debug-meta {
    display: grid;
    grid-row: 3;
    grid-column: 1;
  }

  .local-debug-panel.is-standalone .debug-meta-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .local-debug-panel.is-standalone .run-overview {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .local-debug-panel.is-standalone .debug-sections {
    padding: 10px;
  }

  .local-debug-panel.is-standalone .debug-sections-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .local-debug-panel.is-standalone .debug-section,
  .local-debug-panel.is-standalone .debug-section:first-child {
    min-height: 260px;
    height: clamp(280px, 38vh, 420px);
  }
}
</style>
