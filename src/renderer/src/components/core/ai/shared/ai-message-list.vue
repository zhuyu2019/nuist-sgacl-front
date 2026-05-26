<template>
  <ElScrollbar
    ref="scrollbarRef"
    class="ai-message-list markstream-vue"
    view-class="ai-message-scroll-view"
    :class="{ compact }"
  >
    <div v-if="loading && messages.length === 0" class="messages-loading">
      <slot name="skeleton">
        <div class="loading-skeleton">
          <div class="skeleton-avatar" />
          <div class="skeleton-content">
            <div class="skeleton-header" />
            <div class="skeleton-bubble" />
            <div class="skeleton-bubble short" />
          </div>
        </div>
        <div class="loading-skeleton user">
          <div class="skeleton-avatar" />
          <div class="skeleton-content">
            <div class="skeleton-header" />
            <div class="skeleton-bubble" />
          </div>
        </div>
      </slot>
    </div>

    <div v-else-if="messages.length === 0" class="empty-state">
      <slot name="empty">
        <NuistSvgIcon icon="ri:robot-line" :size="40" />
        <p>有什么我可以帮你的？</p>
      </slot>
    </div>

    <TransitionGroup v-else name="message" tag="div" class="messages-inner">
      <div v-for="msg in messages" :key="msg.id" :class="['message-item', msg.role]">
        <!-- user / assistant -->
        <ElAvatar
          :size="compact ? 28 : 36"
          :src="msg.role === 'assistant' ? aiAvatarSrc : userAvatar"
        />
        <div class="message-content">
          <div class="message-header">
            <slot name="header" :message="msg">
              <span class="sender">{{
                msg.role === 'assistant' ? contextSettings.name : '我'
              }}</span>
              <span class="time">{{ formatTime(msg.createdAt) }}</span>
            </slot>
          </div>
          <!-- segments (streaming assistant message) -->
          <template v-if="msg.segments?.length">
            <template v-for="seg in msg.segments" :key="seg._id">
              <ChainSegment
                :dot-color="seg.type === 'thinking' ? 'yellow' : 'blue'"
                :branch="seg.type === 'agent'"
              >
                <div v-if="seg.type === 'thinking'" class="thinking-block">
                  <div class="thinking-header" @click="seg.showThinking = !seg.showThinking">
                    <NuistSvgIcon icon="ri:atom-line" :size="16" />
                    <span>{{ seg.showThinking ? '收起思考过程' : '查看思考过程' }}</span>
                    <span v-if="seg.thinkingTime" class="thinking-duration"
                      >· {{ seg.thinkingTime.toFixed(1) }}s</span
                    >
                    <NuistSvgIcon
                      :icon="seg.showThinking ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
                      :size="16"
                    />
                  </div>
                  <ElScrollbar
                    v-show="seg.showThinking"
                    class="thinking-content"
                    max-height="300px"
                    >{{ seg.thinkingContent }}</ElScrollbar
                  >
                </div>
                <div v-else-if="seg.type === 'agent'" class="agent-block">
                  <div
                    class="agent-block-header"
                    @click="seg.showAgentDetail = !seg.showAgentDetail"
                  >
                    <NuistSvgIcon icon="ri:robot-line" :size="16" />
                    <span class="agent-block-label">{{ seg.label || seg.agentName }}</span>
                    <span class="header-right">
                      <template v-if="seg.tokenUsage?.total_tokens">
                        <span class="token-item token-prompt"
                          >输入：{{ seg.tokenUsage.prompt_tokens }}</span
                        >
                        <span
                          v-if="seg.tokenUsage.reasoning_tokens"
                          class="token-item token-reasoning"
                          >思考：{{ seg.tokenUsage.reasoning_tokens }}</span
                        >
                        <span class="token-item token-completion"
                          >输出：{{
                            Math.max(
                              0,
                              (seg.tokenUsage.completion_tokens || 0) -
                                (seg.tokenUsage.reasoning_tokens || 0)
                            )
                          }}</span
                        >
                        <span class="token-item token-total"
                          >总消耗：{{ seg.tokenUsage.total_tokens }}</span
                        >
                      </template>
                      <span v-if="seg.totalTime" class="token-item token-duration"
                        >耗时：{{ formatDuration(seg.totalTime * 1000) }}</span
                      >
                      <span class="header-status">{{ seg.result ? '完成' : '执行中…' }}</span>
                    </span>
                    <NuistSvgIcon
                      :icon="seg.showAgentDetail ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
                      :size="16"
                    />
                  </div>
                  <ElScrollbar
                    v-if="seg.showAgentDetail && seg.agentMessages?.length"
                    class="agent-block-body"
                    max-height="400px"
                  >
                    <NuistAgentChain
                      :messages="seg.agentMessages || []"
                      :tool-calls-detail="seg.toolCallsDetail"
                    />
                  </ElScrollbar>
                </div>
                <div v-else-if="seg.type === 'tool'" class="tool-calls-card">
                  <div class="tool-calls-header" @click="seg.showToolCalls = !seg.showToolCalls">
                    <NuistSvgIcon icon="ri:tools-line" :size="16" />
                    <span>工具调用</span>
                    <span v-if="seg.toolDuration" class="tool-duration"
                      >· {{ seg.toolDuration.toFixed(1) }}s</span
                    >
                    <span class="header-status">{{
                      seg.calls?.every((c: any) => c.result !== undefined) ? '完成' : '执行中…'
                    }}</span>
                    <NuistSvgIcon
                      :icon="seg.showToolCalls ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
                      :size="16"
                    />
                  </div>
                  <ElScrollbar v-show="seg.showToolCalls" class="card-body" max-height="420px">
                    <div
                      v-for="tc in seg.calls"
                      :key="tc.id"
                      :class="['tool-call-row', tc.category || 'other']"
                      @click="toggleExpand(tc)"
                    >
                      <div class="row-main">
                        <NuistSvgIcon
                          :icon="'ri:' + (tc.icon || 'tools') + '-line'"
                          :size="14"
                          :class="['tool-icon', tc.category || 'other']"
                        />
                        <span class="tc-label">{{ tc.label || tc.name }}</span>
                        <span v-if="Object.keys(tc.arguments).length" class="tc-args">
                          <span v-for="(val, key) in tc.arguments" :key="key" class="arg">
                            {{ key }}=<em>{{ truncate(String(val), 30) }}</em>
                          </span>
                        </span>
                        <span class="spacer" />
                        <span v-if="tc.result !== undefined" class="status">
                          <span class="status-badge is-done">
                            <NuistSvgIcon icon="ri:check-line" :size="12" /> 完成
                          </span>
                        </span>
                        <span v-else class="status running">
                          <NuistSvgIcon icon="ri:loader-4-line" :size="14" class="loading-icon" />
                        </span>
                        <NuistSvgIcon
                          v-if="tc.result"
                          :icon="tc._expanded ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
                          :size="16"
                          class="expand-icon"
                        />
                      </div>
                      <div v-if="tc._expanded && tc.result" class="row-result-wrapper">
                        <ElScrollbar class="row-result" max-height="120px" @click.stop>
                          {{ tc.result }}
                        </ElScrollbar>
                        <AiActionButton
                          icon="ri:file-copy-line"
                          :size="22"
                          :icon-size="12"
                          :bordered="false"
                          shape="rounded"
                          :radius="4"
                          class="copy-result-btn"
                          @click.stop="handleCopy(tc.result || '')"
                        />
                      </div>
                    </div>
                  </ElScrollbar>
                </div>

                <!-- 终端命令执行 -->
                <div v-else-if="seg.type === 'terminal'" class="terminal-card">
                  <div class="terminal-card-header" @click="seg.showTerminal = !seg.showTerminal">
                    <NuistSvgIcon icon="ri:terminal-box-line" :size="16" />
                    <span>{{ seg.description || seg.command }}</span>
                    <span class="header-status">{{
                      seg.status === 'done'
                        ? '已完成'
                        : seg.status === 'error'
                          ? '失败'
                          : '等待确认'
                    }}</span>
                    <span v-if="seg.duration" class="stat-badge">{{ seg.duration }}s</span>
                    <NuistSvgIcon
                      :icon="seg.showTerminal ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
                      :size="16"
                    />
                  </div>
                  <div v-if="seg.showTerminal" class="terminal-card-body">
                    <div class="terminal-line">
                      <span class="terminal-prompt">$</span>
                      <span class="terminal-command">{{ seg.command }}</span>
                      <span
                        v-if="seg.exitCode != null"
                        :class="['terminal-exit', seg.exitCode !== 0 ? 'error' : '']"
                      >
                        exit {{ seg.exitCode }}
                      </span>
                    </div>
                    <div v-if="getTerminalOutput(seg)" class="terminal-output">
                      <ElScrollbar max-height="300px">
                        <pre><code>{{ getTerminalOutput(seg) }}</code></pre>
                      </ElScrollbar>
                    </div>
                    <div v-if="getTerminalStderr(seg)" class="terminal-output stderr">
                      <ElScrollbar max-height="300px">
                        <pre><code>{{ getTerminalStderr(seg) }}</code></pre>
                      </ElScrollbar>
                    </div>
                    <div
                      v-if="!hasTerminalResult(seg) && seg.status === 'pending'"
                      class="terminal-waiting"
                    >
                      等待执行...
                    </div>
                  </div>
                </div>
              </ChainSegment>
            </template>
          </template>

          <!-- legacy: thinking + toolRounds (historical messages) -->
          <template v-else>
            <slot name="thinking" :message="msg">
              <div v-if="msg.thinkingContent && msg.role === 'assistant'" class="thinking-block">
                <div class="thinking-header" @click="msg.showThinking = !msg.showThinking">
                  <NuistSvgIcon icon="ri:atom-line" :size="16" />
                  <span>{{ msg.showThinking ? '收起思考过程' : '查看思考过程' }}</span>
                  <NuistSvgIcon
                    :icon="msg.showThinking ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
                    :size="16"
                  />
                </div>
                <ElScrollbar
                  v-show="msg.showThinking"
                  class="thinking-content"
                  max-height="300px"
                  >{{ msg.thinkingContent }}</ElScrollbar
                >
              </div>
            </slot>
            <div v-if="msg.toolRounds?.length" class="tool-calls-card">
              <div class="tool-calls-header" @click="msg.showToolCalls = !msg.showToolCalls">
                <NuistSvgIcon :icon="toolCardIcon(msg.toolRounds)" :size="16" />
                <span>工具调用（共{{ totalCalls(msg.toolRounds) }}次）</span>
                <span class="header-status">{{
                  allDone(msg.toolRounds) ? '全部完成' : '执行中…'
                }}</span>
                <NuistSvgIcon
                  :icon="msg.showToolCalls ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
                  :size="16"
                />
              </div>
              <ElScrollbar v-show="msg.showToolCalls" class="card-body" max-height="420px">
                <template v-for="(round, ri) in msg.toolRounds" :key="ri">
                  <div v-if="ri > 0" class="round-sep">
                    <span class="sep-label">第{{ ri + 1 }}轮</span>
                  </div>
                  <div v-else class="round-first">
                    <span class="sep-label">第1轮</span>
                  </div>
                  <div
                    v-for="tc in round.calls"
                    :key="tc.id"
                    :class="['tool-call-row', tc.category || 'other']"
                    @click="toggleExpand(tc)"
                  >
                    <div class="row-main">
                      <NuistSvgIcon
                        :icon="'ri:' + (tc.icon || 'tools') + '-line'"
                        :size="14"
                        :class="['tool-icon', tc.category || 'other']"
                      />
                      <span class="tc-label">{{ tc.label || tc.name }}</span>
                      <span v-if="Object.keys(tc.arguments).length" class="tc-args">
                        <span v-for="(val, key) in tc.arguments" :key="key" class="arg">
                          {{ key }}=<em>{{ truncate(String(val), 30) }}</em>
                        </span>
                      </span>
                      <span class="spacer" />
                      <span v-if="tc.result !== undefined" class="status">
                        <span class="status-badge is-done">
                          <NuistSvgIcon icon="ri:check-line" :size="12" /> 完成
                        </span>
                      </span>
                      <span v-else class="status running">
                        <NuistSvgIcon icon="ri:loader-4-line" :size="14" class="loading-icon" />
                      </span>
                      <NuistSvgIcon
                        v-if="tc.result"
                        :icon="tc._expanded ? 'ri:arrow-up-s-line' : 'ri:arrow-down-s-line'"
                        :size="16"
                        class="expand-icon"
                      />
                    </div>
                    <div v-if="tc._expanded && tc.result" class="row-result-wrapper">
                      <ElScrollbar class="row-result" max-height="120px" @click.stop>
                        {{ tc.result }}
                      </ElScrollbar>
                      <AiActionButton
                        icon="ri:file-copy-line"
                        :size="22"
                        :icon-size="12"
                        :bordered="false"
                        shape="rounded"
                        :radius="4"
                        class="copy-result-btn"
                        @click.stop="handleCopy(tc.result || '')"
                      />
                    </div>
                  </div>
                </template>
              </ElScrollbar>
            </div>
          </template>
          <!-- 隐藏 tool-call-only 中间轮的空 bubble -->
          <div
            v-if="msg.content || msg.role !== 'assistant' || !msg.toolCalls?.length"
            class="message-bubble"
          >
            <div v-if="msg.role === 'assistant'" class="message-markdown">
              <template v-if="msg.id === streamingId && !msg.content">
                <div class="message-text loading-text">
                  <NuistSvgIcon icon="ri:loader-4-line" :size="16" class="loading-icon" />
                  <span>正在等待 AI 响应...</span>
                </div>
              </template>
              <template v-else>
                <MarkdownRender
                  :content="processCitations(msg.content || '', msg.citations)"
                  :custom-id="customId"
                  :custom-html-tags="['citation-ref']"
                />
              </template>
            </div>
            <div v-else class="message-text">{{ msg.content }}</div>
          </div>
          <div class="message-actions">
            <slot name="actions" :message="msg">
              <AiActionButton
                icon="ri:file-copy-line"
                :bordered="false"
                shape="rounded"
                :radius="compact ? 4 : 6"
                @click="handleCopy(msg.content || '')"
              />
              <AiActionButton
                v-if="msg.role === 'assistant'"
                icon="ri:refresh-line"
                :bordered="false"
                shape="rounded"
                :radius="compact ? 4 : 6"
                @click="$emit('regenerate', msg)"
              />
              <AiActionButton
                v-if="msg.role === 'assistant'"
                icon="ri:file-download-line"
                :bordered="false"
                shape="rounded"
                :radius="compact ? 4 : 6"
                @click="handleExport(msg)"
              />
              <AiActionButton
                icon="ri:delete-bin-line"
                type="danger"
                :bordered="false"
                shape="rounded"
                :radius="compact ? 4 : 6"
                @click="$emit('delete', msg)"
              />
            </slot>
            <div v-if="msg.total_tokens || msg.duration_ms" class="message-footer">
              <span v-if="msg.prompt_tokens !== undefined" class="token-item token-prompt"
                >输入：{{ msg.prompt_tokens }}</span
              >
              <span v-if="msg.reasoning_tokens" class="token-item token-reasoning"
                >思考：{{ msg.reasoning_tokens }}</span
              >
              <span v-if="msg.completion_tokens !== undefined" class="token-item token-completion"
                >输出：{{ Math.max(0, msg.completion_tokens - (msg.reasoning_tokens || 0)) }}</span
              >
              <span class="token-item token-total">总消耗：{{ msg.total_tokens }}</span>
              <span v-if="msg.duration_ms" class="token-item token-duration"
                >耗时：{{ formatDuration(msg.duration_ms) }}</span
              >
            </div>
          </div>
        </div>
      </div>
    </TransitionGroup>
  </ElScrollbar>

  <NuistProgressDialog
    v-model="exportVisible"
    :progress="exportProgress"
    :message="exportMessage"
    :error="exportError"
  />
</template>

<script setup lang="ts">
import MarkdownRender from 'markstream-vue'
import 'markstream-vue/index.css'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import AiActionButton from '@/components/core/ai/ai-action-button.vue'
import NuistProgressDialog from '@/components/core/progress/nuist-progress-dialog/index.vue'
import { useTaskStore } from '@/store/modules/task'
import { fetchTaskStatus } from '@/api/knowledge'
import request from '@/utils/http'
import aiAvatar from '@/assets/images/avatar/avatar10.webp'
import defaultUserAvatar from '@/assets/images/avatar/avatar5.webp'
import { useUserStore } from '@/store/modules/user'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import ChainSegment from './ChainSegment.vue'

defineOptions({ name: 'AiMessageList' })

interface ToolCallItem {
  id: string
  name: string
  label?: string
  icon?: string
  category?: string
  arguments: Record<string, any>
  result?: string
  _expanded?: boolean
}

interface ToolRound {
  calls: ToolCallItem[]
  thinkingContent?: string
  showThinking?: boolean
}

interface Segment {
  _id: number
  type: 'thinking' | 'tool' | 'agent' | 'terminal'
  thinkingContent?: string
  showThinking?: boolean
  calls?: ToolCallItem[]
  showToolCalls?: boolean
  // 终端调用
  toolCallId?: string
  command?: string
  description?: string
  workdir?: string
  output?: string
  stdout?: string
  stderr?: string
  exitCode?: number | null
  status?: 'pending' | 'running' | 'done' | 'error'
  duration?: number
  showTerminal?: boolean
  // Agent 相关
  agentName?: string
  label?: string
  icon?: string
  result?: string
  agentMessages?: Api.AiManage.AgentMessage[]
  thinkingTime?: number
  toolDuration?: number
  totalTime?: number
  toolCallsDetail?: Api.AiManage.ToolCallDetail[]
  tokenUsage?: Api.AiManage.TokenUsage
  showAgentDetail?: boolean
  prompt_tokens?: number
  completion_tokens?: number
  reasoning_tokens?: number
}

interface MessageItem {
  id: string
  role: 'user' | 'assistant'
  content?: string
  citations?: any[]
  createdAt?: string
  segments?: Segment[]
  thinkingContent?: string
  showThinking?: boolean
  toolCalls?: ToolCallItem[]
  toolRounds?: ToolRound[]
  showToolCalls?: boolean
  total_tokens?: number
  prompt_tokens?: number
  completion_tokens?: number
  reasoning_tokens?: number
  duration_ms?: number
}

const props = defineProps<{
  messages: MessageItem[]
  streamingId?: string
  streamingChunkCount?: number
  loading?: boolean
  compact?: boolean
  customId?: string
  conversationTitle?: string
  contextType?: string
}>()

const emit = defineEmits<{
  regenerate: [message: MessageItem]
  delete: [message: MessageItem]
}>()

function processCitations(content: string, citations?: any[]): string {
  return content.replace(/\[(\d+)\]/g, (_match, num) => {
    const c = citations?.find((x: any) => x.index === Number(num))
    if (c) {
      return `<citation-ref idx="${num}" title="${(c.title || '').replace(/"/g, '&quot;')}" doc-id="${(c.doc_id || '').replace(/"/g, '&quot;')}" chunk-index="${c.chunk_index ?? 0}" kb-id="${(c.kb_id || '').replace(/"/g, '&quot;')}">[${num}]</citation-ref>`
    }
    return `<citation-ref idx="${num}">[${num}]</citation-ref>`
  })
}

const userStore = useUserStore()
const aiSettingsStore = useAiSettingsStore()
const scrollbarRef = ref<any>(null)

const userAvatar = computed(() => userStore.info?.avatar || defaultUserAvatar)

const contextSettings = computed(() => {
  if (props.contextType) {
    return aiSettingsStore.getContextSettings(props.contextType)
  }
  return { avatar: '', name: 'AI 助手' }
})

const aiAvatarSrc = computed(() => contextSettings.value.avatar || aiAvatar)

const formatDuration = (ms: number): string => {
  if (!ms) return ''
  const s = Math.floor(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const rs = s % 60
  return `${m}分${rs}s`
}

const formatTime = (time?: string): string => {
  if (!time) return ''
  const date = new Date(time)
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const timeStr = `${hours}:${minutes}`
  if (isToday) return timeStr
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${month}/${day} ${timeStr}`
}

const getTerminalOutput = (seg: Segment): string => {
  return seg.output || seg.stdout || ''
}

const getTerminalStderr = (seg: Segment): string => {
  return seg.stderr || ''
}

const hasTerminalResult = (seg: Segment): boolean => {
  return Boolean(getTerminalOutput(seg) || getTerminalStderr(seg))
}

const taskStore = useTaskStore()
const exportVisible = ref(false)
const exportProgress = ref(0)
const exportMessage = ref('')
const exportError = ref(false)

const getExportBaseUrl = () => {
  return import.meta.env.VITE_API_PROXY_URL || window.location.origin
}

function startExport(taskId: string) {
  exportVisible.value = true
  exportProgress.value = 0
  exportMessage.value = '正在请求…'
  exportError.value = false

  taskStore.subscribe(taskId)

  const stopWatch = watch(
    () => taskStore.getTask(taskId),
    (p) => {
      if (!p) return
      exportProgress.value = p.progress ?? 0
      exportMessage.value = p.message ?? ''
      if (p.state === 'SUCCESS') {
        exportProgress.value = 100
        exportMessage.value = '导出完成'
        stopWatch()
        fetchTaskStatus(taskId).then((d: any) => {
          if (d?.download_token) {
            window.api?.openDownloadWindow(
              `${getExportBaseUrl()}/api/ai/download/${d.download_token}`,
              d.filename || 'ai-message.md'
            )
          }
        })
      } else if (p.state === 'FAILURE') {
        exportMessage.value = p.message || '导出失败'
        exportError.value = true
        stopWatch()
      }
    },
    { immediate: true }
  )
}

const handleExport = async (msg: MessageItem) => {
  if (!msg.content) return
  try {
    const now = new Date()
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`
    const title =
      (props.conversationTitle ||
        msg.content
          .slice(0, 50)
          .replace(/[\n\r]/g, ' ')
          .trim()) + `-${dateStr}`
    const { taskId } = await request.post<{ taskId: string }>({
      url: '/api/ai/export',
      params: { content: msg.content, title }
    })
    startExport(taskId!)
  } catch (error) {
    console.error('导出失败:', error)
    ElMessage.error('导出失败')
  }
}

const handleCopy = async (text: string) => {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error('复制失败')
  }
}

const CATEGORY_ICONS: Record<string, string> = {
  notebook: 'ri:file-text-line',
  paper: 'ri:book-open-line',
  utility: 'ri:time-line',
  other: 'ri:tools-line'
}

const toolCardIcon = (rounds: ToolRound[]): string => {
  for (const r of rounds) {
    for (const c of r.calls) {
      const icon = c.category ? CATEGORY_ICONS[c.category] : undefined
      if (icon) return icon
    }
  }
  return 'ri:tools-line'
}

const totalCalls = (rounds: ToolRound[]): number => {
  return rounds.reduce((sum, r) => sum + r.calls.length, 0)
}

const allDone = (rounds: ToolRound[]): boolean => {
  return rounds.every((r) => r.calls.every((c) => c.result !== undefined))
}

const toggleExpand = (tc: ToolCallItem) => {
  tc._expanded = !tc._expanded
}

const truncate = (text: string, max: number): string => {
  if (!text) return ''
  return text.length > max ? text.slice(0, max) + '…' : text
}

const scrollToBottom = (force = false) => {
  nextTick(() => {
    const wrap = scrollbarRef.value?.$refs?.wrapRef as HTMLElement | undefined
    if (!wrap) return
    if (!force && wrap.scrollTop + wrap.clientHeight < wrap.scrollHeight - 50) return
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        wrap.scrollTop = wrap.scrollHeight
      })
    })
  })
}

watch(
  () => props.messages.length,
  () => scrollToBottom(true),
  { flush: 'post' }
)

watch(
  () => props.streamingChunkCount,
  () => scrollToBottom(true),
  { flush: 'post' }
)

watch(
  () => props.messages.map((m) => m.content),
  () => scrollToBottom(true),
  { flush: 'post' }
)

watch(
  () => props.messages.map((m) => m.thinkingContent),
  () => scrollToBottom(true),
  { flush: 'post' }
)

watch(
  () => props.messages.map((m) => m.segments?.map((s) => s.thinkingContent)),
  () => scrollToBottom(true),
  { flush: 'post' }
)

watch(
  () => props.loading,
  (loading) => {
    if (!loading && props.messages.length > 0) {
      scrollToBottom()
    }
  }
)
</script>

<style scoped lang="scss">
.ai-message-list {
  flex: 1;
  min-height: 0;
  overflow: hidden;

  :deep(.el-scrollbar__wrap) {
    height: 100% !important;
  }

  :deep(.ai-message-scroll-view) {
    min-height: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  .messages-loading {
    padding: 24px 20px;
    animation: fadeIn 0.3s ease;

    .loading-skeleton {
      display: flex;
      gap: 12px;
      margin-bottom: 24px;
      animation: slideIn 0.4s ease backwards;

      &:nth-child(1) {
        animation-delay: 0s;
      }
      &:nth-child(2) {
        animation-delay: 0.1s;
      }

      &.user {
        flex-direction: row-reverse;
        .skeleton-content {
          align-items: flex-end;
        }
      }

      .skeleton-avatar {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: linear-gradient(
          90deg,
          var(--el-fill-color) 25%,
          var(--el-fill-color-light) 50%,
          var(--el-fill-color) 75%
        );
        background-size: 200% 100%;
        animation: shimmer 1.5s infinite;
      }

      .skeleton-content {
        display: flex;
        flex-direction: column;
        gap: 8px;

        .skeleton-header {
          width: 60px;
          height: 12px;
          border-radius: 6px;
          background: linear-gradient(
            90deg,
            var(--el-fill-color) 25%,
            var(--el-fill-color-light) 50%,
            var(--el-fill-color) 75%
          );
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;
        }

        .skeleton-bubble {
          width: 200px;
          height: 16px;
          border-radius: 8px;
          background: linear-gradient(
            90deg,
            var(--el-fill-color) 25%,
            var(--el-fill-color-light) 50%,
            var(--el-fill-color) 75%
          );
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;
          &.short {
            width: 120px;
          }
        }
      }
    }
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 1;
    min-height: 100%;
    box-sizing: border-box;
    gap: 12px;
    color: var(--el-text-color-placeholder);
    p {
      font-size: 13px;
    }
  }

  .messages-inner {
    padding: 24px 20px;
    min-height: 100%;
    display: flex;
    flex-direction: column;
  }

  .message-item {
    display: flex;
    gap: 12px;
    margin-bottom: 24px;

    &.user {
      flex-direction: row-reverse;
      .message-content {
        align-items: flex-end;
      }
      .message-header {
        flex-direction: row-reverse;
      }
      .message-bubble {
        background: var(--el-color-primary-light-8);
        border-radius: 12px 4px 12px 12px;
      }
      .message-actions {
        justify-content: flex-end;
      }
    }

    &.assistant {
      .message-bubble {
        background: var(--el-fill-color-lighter);
        border-radius: 4px 12px 12px 12px;
      }
    }

    .message-content {
      display: flex;
      flex: 0 1 auto;
      flex-direction: column;
      align-items: flex-start;
      width: fit-content;
      min-width: 0;
      max-width: min(85%, calc(100% - 48px));

      .message-header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;

        .sender {
          font-size: 12px;
          font-weight: 500;
          color: var(--el-text-color-secondary);
        }
        .time {
          font-size: 11px;
          color: var(--el-text-color-placeholder);
        }
      }

      .message-header + :deep(.chain-segment)::before {
        top: calc(var(--chain-dot-top) + 3px);
      }

      .message-bubble {
        display: block;
        box-sizing: border-box;
        width: fit-content;
        max-width: 100%;
        padding: 12px 16px;

        .message-text {
          font-size: 14px;
          line-height: 1.6;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .loading-text {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--el-text-color-secondary);
          font-size: 13px;
        }

        .loading-icon {
          animation: spin 1s linear infinite;
        }

        .message-markdown {
          word-break: break-word;
        }
      }

      .thinking-block {
        width: 100%;
        margin-bottom: 4px;

        .thinking-header {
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

          .thinking-duration {
            flex-shrink: 0;
            font-size: 11px;
            color: var(--el-text-color-placeholder);
          }

          > :last-child {
            position: absolute;
            top: 50%;
            right: 0;
            flex-shrink: 0;
            margin-left: 0;
            transform: translateY(-50%);
          }
        }

        .thinking-content {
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

      .tool-calls-card {
        width: 100%;
        margin-bottom: 4px;

        .tool-calls-header {
          display: flex;
          align-items: center;
          gap: 6px;
          position: relative;
          padding: 4px 20px 4px 0;
          font-size: 12px;
          font-weight: 500;
          color: var(--el-text-color-secondary);
          cursor: pointer;
          user-select: none;

          &:hover {
            color: var(--el-color-primary);
          }

          .tool-duration {
            flex-shrink: 0;
            font-size: 11px;
            color: var(--el-text-color-placeholder);
          }

          .header-status {
            margin-left: auto;
            flex-shrink: 0;
            font-size: 11px;
            font-weight: 400;
            color: var(--el-text-color-placeholder);
          }

          > :last-child {
            position: absolute;
            top: 50%;
            right: 0;
            flex-shrink: 0;
            transform: translateY(-50%);
          }
        }

        .card-body {
          padding: 2px 0;

          :deep(.el-scrollbar__wrap) {
            max-height: 420px;
          }

          .round-sep {
            display: flex;
            align-items: center;
            gap: 8px;
            margin: 6px 12px 2px;

            &::before,
            &::after {
              content: '';
              flex: 1;
              height: 1px;
              border-top: 1px dashed var(--el-border-color-lighter);
            }

            .sep-label {
              font-size: 10px;
              color: var(--el-text-color-placeholder);
              white-space: nowrap;
            }
          }

          .round-first {
            display: flex;
            align-items: center;
            gap: 8px;
            margin: 10px 12px 2px;

            &::before,
            &::after {
              content: '';
              flex: 1;
              height: 1px;
              border-top: 1px dashed var(--el-border-color-lighter);
            }

            .sep-label {
              font-size: 10px;
              color: var(--el-text-color-placeholder);
              white-space: nowrap;
            }
          }

          .tool-call-row {
            cursor: pointer;

            .row-main {
              display: flex;
              align-items: center;
              gap: 6px;
              padding: 7px 12px 7px 10px;
              border-left: 3px solid transparent;
              transition: all 0.12s;
            }

            &:hover .row-main {
              border-left-color: var(--el-color-primary-light-5);
              background: var(--el-fill-color);
              border-radius: 0 6px 6px 0;
            }

            .tool-icon {
              flex-shrink: 0;

              &.notebook {
                color: #409eff;
              }
              &.paper {
                color: #67c23a;
              }
              &.utility {
                color: #909399;
              }
              &.other {
                color: #e6a23c;
              }
            }

            .tc-label {
              font-size: 12px;
              font-weight: 500;
              color: var(--el-text-color-primary);
              white-space: nowrap;
            }

            .tc-args {
              display: flex;
              gap: 2px 8px;
              font-size: 11px;
              color: var(--el-text-color-placeholder);
              overflow: hidden;

              .arg {
                white-space: nowrap;
                em {
                  font-style: normal;
                  color: var(--el-text-color-regular);
                }
              }
            }

            .spacer {
              flex: 1;
              min-width: 8px;
            }

            .status {
              display: flex;
              align-items: center;
              flex-shrink: 0;

              .status-badge {
                display: inline-flex;
                align-items: center;
                gap: 2px;
                font-size: 11px;
                padding: 1px 7px;
                border-radius: 4px;
                white-space: nowrap;

                &.is-done {
                  background: var(--el-color-success-light-9);
                  color: var(--el-color-success);
                }
              }

              &.running {
                color: var(--el-color-warning);
                .loading-icon {
                  animation: spin 1s linear infinite !important;
                }
              }
            }

            .expand-icon {
              flex-shrink: 0;
              color: var(--el-text-color-placeholder);
              transition: transform 0.2s;
            }

            .row-result-wrapper {
              position: relative;
              margin: 8px 10px 8px 22px;

              .row-result {
                padding: 5px;
                font-size: 11px;
                line-height: 1.6;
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

              .copy-result-btn {
                position: absolute;
                top: 4px;
                right: 4px;
                opacity: 0;
                transition: opacity 0.15s;
              }

              &:hover .copy-result-btn {
                opacity: 1;
              }
            }
          }
        }
      }

      .terminal-card {
        width: 100%;
        margin-bottom: 4px;

        .terminal-card-header {
          display: flex;
          align-items: center;
          gap: 6px;
          position: relative;
          padding: 4px 20px 4px 0;
          font-size: 12px;
          font-weight: 500;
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

          .stat-badge {
            flex-shrink: 0;
            font-size: 11px;
            color: var(--el-text-color-placeholder);
            white-space: nowrap;
          }

          > :last-child {
            position: absolute;
            top: 50%;
            right: 0;
            flex-shrink: 0;
            transform: translateY(-50%);
          }
        }

        .terminal-card-body {
          background: #0d1117;
          padding: 10px 14px;
          border-radius: 6px;
          overflow: hidden;
          font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace;

          .terminal-line {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 8px;

            .terminal-prompt {
              color: #00ff00;
              font-size: 13px;
              flex-shrink: 0;
              user-select: none;
            }

            .terminal-command {
              color: #e0e0e0;
              font-size: 13px;
            }

            .terminal-exit {
              margin-left: auto;
              font-size: 11px;
              color: #8b949e;

              &.error {
                color: #ff5555;
              }
            }
          }

          .terminal-output {
            background: #161b22;
            border-radius: 6px;

            & + .terminal-output {
              margin-top: 8px;
            }

            :deep(.el-scrollbar__view) {
              padding: 8px 12px;
            }

            pre {
              margin: 0;
            }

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

          .terminal-waiting {
            color: #8b949e;
            font-size: 12px;
            padding: 4px 0;
          }
        }
      }

      .agent-block {
        width: 100%;
        margin-bottom: 4px;

        .agent-block-header {
          display: flex;
          align-items: center;
          gap: 6px;
          position: relative;
          padding: 4px 20px 4px 0;
          font-size: 12px;
          line-height: 20px;
          font-weight: 500;
          color: var(--el-text-color-secondary);
          cursor: pointer;
          user-select: none;

          &:hover {
            color: var(--el-color-primary);
          }

          .agent-block-label {
            flex: 0 0 auto;
          }

          .token-item {
            font-size: 11px;
            white-space: nowrap;
          }

          .token-prompt {
            color: var(--el-color-primary);
          }

          .token-reasoning {
            color: #b37feb;
          }

          .token-completion {
            color: var(--el-color-success);
          }

          .token-total {
            color: var(--el-text-color-primary);
            font-weight: 500;
          }

          .token-duration {
            flex-shrink: 0;
            color: var(--el-text-color-secondary);
          }

          .header-right {
            margin-left: auto;
            display: flex;
            flex-shrink: 1;
            align-items: center;
            gap: 6px;
            min-width: 0;
          }

          .header-status {
            flex-shrink: 0;
            font-size: 11px;
            font-weight: 400;
            color: var(--el-text-color-placeholder);
          }

          > :last-child {
            position: absolute;
            top: 50%;
            right: 0;
            flex-shrink: 0;
            transform: translateY(-50%);
          }
        }

        .agent-block-body {
          :deep(.el-scrollbar__wrap) {
            max-height: 400px;
          }

          :deep(.el-scrollbar__view) {
            padding: 5px;
            font-size: 11px;
            line-height: 1.6;
            color: var(--nuist-gray-500);
            white-space: pre-wrap;
            word-break: break-word;
            background: none;
          }
        }
      }

      .message-actions {
        display: flex;
        align-self: stretch;
        box-sizing: border-box;
        max-width: 100%;
        gap: 8px;
        margin-top: 8px;

        .message-footer {
          margin-left: auto;
          display: flex;
          gap: 6px;
          font-size: 11px;
          color: var(--el-text-color-placeholder);
          align-items: center;
        }
        .token-item {
          font-size: 11px;
          white-space: nowrap;
        }
        .token-prompt {
          color: var(--el-color-primary);
        }
        .token-reasoning {
          color: #b37feb;
        }
        .token-completion {
          color: var(--el-color-success);
        }
        .token-total {
          color: var(--el-text-color-primary);
          font-weight: 500;
        }
        .token-duration {
          color: var(--el-text-color-secondary);
        }
      }
    }
  }

  &.compact {
    .messages-inner {
      padding: 12px;
    }
    .message-item {
      gap: 8px;
      margin-bottom: 16px;
      .message-content {
        max-width: min(85%, calc(100% - 36px));
        .message-header {
          gap: 6px;
          margin-bottom: 4px;
        }
        .message-bubble {
          padding: 8px 12px;
          font-size: 13px;
          line-height: 1.5;
        }
      }
    }
  }
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}
@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

.message-enter-active {
  animation: slideIn 0.3s ease;
}
.message-leave-active {
  animation: slideIn 0.2s ease reverse;
}
</style>
