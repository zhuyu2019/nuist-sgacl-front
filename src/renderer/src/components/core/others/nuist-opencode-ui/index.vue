<template>
  <div class="nuist-opencode-ui">
    <div v-if="showFileTree" class="tree-sidebar" :class="{ collapsed: treeCollapsed }">
      <div v-show="!treeCollapsed" class="sidebar-content-wrapper">
        <div class="tree-header">
          <span class="tree-title">{{ projectName }}</span>
        </div>
        <div class="tree-body">
          <NuistFileTree :root-path="rootPath" :show-header="false" />
        </div>
      </div>

      <div class="sidebar-collapse-btn tree-collapse-btn" @click="treeCollapsed = !treeCollapsed">
        <NuistSvgIcon
          :icon="treeCollapsed ? 'ri:arrow-right-wide-fill' : 'ri:arrow-left-wide-fill'"
        />
      </div>
    </div>

    <div class="workspace" :class="{ 'session-collapsed': sessionCollapsed }">
      <aside class="session-pane" :class="{ collapsed: sessionCollapsed }">
        <div v-show="!sessionCollapsed" class="sidebar-content-wrapper">
          <div class="session-header">
            <span class="session-title" :class="{ connected }">{{ statusText }}</span>
            <NuistIconButton
              class="new-session-btn"
              :class="{ disabled: !connected || !rootPath || creating, loading: creating }"
              :icon="creating ? 'ri:loader-4-line' : 'ri:add-line'"
              title="新建会话"
              @click="newSession"
            />
          </div>

          <div class="session-list">
            <div v-if="isConnecting" class="state-block">
              <ElIcon class="is-loading" :size="28"><Loading /></ElIcon>
              <span>{{ statusText }}</span>
            </div>

            <div v-else-if="connectError" class="state-block error">
              <ElIcon :size="30"><WarningFilled /></ElIcon>
              <span>{{ connectError }}</span>
            </div>

            <div v-else-if="!rootPath" class="state-block">
              <ElIcon :size="30"><FolderOpened /></ElIcon>
              <span>请先选择左侧项目</span>
            </div>

            <div v-else-if="loadingSessions" class="state-block">
              <ElIcon class="is-loading" :size="28"><Loading /></ElIcon>
              <span>正在加载会话</span>
            </div>

            <div v-else-if="sessions.length === 0" class="state-block">
              <ElIcon :size="30"><ChatLineSquare /></ElIcon>
              <span>暂无会话记录</span>
            </div>

            <template v-else>
              <button
                v-for="session in sessions"
                :key="session.id"
                class="session-item"
                :class="{ active: session.id === sessionId }"
                type="button"
                @click="openSession(session)"
              >
                <span class="session-status" :class="{ done: session.time?.completed }" />
                <span class="session-main">
                  <span class="session-name">{{ getSessionTitle(session) }}</span>
                  <span class="session-id">{{ shortId(session.id) }}</span>
                </span>
                <span class="session-time">
                  {{ fmtTime(session.time?.updated || session.time?.created || 0) }}
                </span>
              </button>
            </template>
          </div>
        </div>

        <div
          class="sidebar-collapse-btn session-collapse-btn"
          @click="sessionCollapsed = !sessionCollapsed"
        >
          <NuistSvgIcon
            :icon="sessionCollapsed ? 'ri:arrow-right-wide-fill' : 'ri:arrow-left-wide-fill'"
          />
        </div>
      </aside>

      <main class="chat-pane">
        <div v-if="!sessionId" class="chat-empty">
          <ElIcon :size="42"><ChatDotRound /></ElIcon>
          <span>{{ connected && rootPath ? '选择一个会话或新建会话' : statusText }}</span>
        </div>

        <template v-else>
          <ElScrollbar ref="messagesRef" class="message-scrollbar" view-class="message-list">
            <div class="message-list-inner">
              <div
                v-for="(msg, index) in messages"
                :key="index"
                class="message-row"
                :class="msg.role === 'user' ? 'is-user' : 'is-assistant'"
              >
                <div class="message-avatar">{{ msg.role === 'user' ? '我' : 'AI' }}</div>
                <div class="message-bubble">
                  <div v-if="msg.role === 'user'" class="user-text">{{ msg.text }}</div>
                  <div v-else class="assistant-content">
                    <div
                      v-for="(seg, segIndex) in msg.segments"
                      :key="segIndex"
                      class="segment-wrap"
                      :class="{ 'is-final-text': seg.type === 'text' }"
                    >
                      <ExpandableSegment
                        v-if="seg.type === 'thinking' || seg.type === 'tool'"
                        :text="seg.text"
                        :label="seg.label"
                        :duration="seg.duration"
                        :type="seg.type"
                        :is-first="isFirstExpandableSegment(msg.segments, segIndex)"
                        :is-streaming="msg.isStreaming && segIndex === msg.segments.length - 1"
                        :icon="Connection"
                      />
                      <NuistMdRender v-else :text="seg.text" />
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="streamingSegments.length > 0" class="message-row is-assistant">
                <div class="message-avatar">AI</div>
                <div class="message-bubble streaming">
                  <div
                    v-for="(seg, segIndex) in streamingSegments"
                    :key="segIndex"
                    class="segment-wrap"
                    :class="{ 'is-final-text': seg.type === 'text' }"
                  >
                    <ExpandableSegment
                      v-if="seg.type === 'thinking' || seg.type === 'tool'"
                      :text="seg.text"
                      :label="seg.label"
                      :duration="seg.duration || getLiveDuration(seg)"
                      :type="seg.type"
                      :is-first="isFirstExpandableSegment(streamingSegments, segIndex)"
                      :is-streaming="true"
                      :icon="Connection"
                    />
                    <NuistMdRender v-else :text="seg.text" />
                  </div>
                  <span v-if="cursorVisible" class="stream-cursor" />
                </div>
              </div>
            </div>
          </ElScrollbar>

          <div class="opencode-input-wrapper">
            <div v-if="showCommandMenu" class="command-menu">
              <ElScrollbar ref="commandScrollbar" max-height="280px" class="command-scrollbar">
                <button
                  v-for="(command, index) in filteredCommands"
                  :key="command.name"
                  class="command-item"
                  :class="{ active: index === commandIndex }"
                  type="button"
                  @mousedown.prevent="selectCommand(command)"
                >
                  <span class="command-name">/{{ command.name }}</span>
                  <span class="command-desc">{{ command.description }}</span>
                </button>
              </ElScrollbar>
            </div>

            <div class="opencode-input-container">
              <div class="input-main">
                <ElInput
                  ref="inputRef"
                  v-model="inputText"
                  type="textarea"
                  :autosize="{ minRows: 1, maxRows: 4 }"
                  resize="none"
                  placeholder="输入消息，使用 / 调出命令"
                  :disabled="sending"
                  spellcheck="false"
                  @keydown.enter.exact.prevent="handleEnter"
                  @keydown.enter.shift.exact="handleNewLine"
                  @keydown.tab.prevent="handleTab"
                  @keydown.up.prevent="moveCommand(-1)"
                  @keydown.down.prevent="moveCommand(1)"
                  @keydown.esc="hideCommandMenu"
                  @compositionstart="isComposing = true"
                  @compositionend="isComposing = false"
                />
              </div>

              <div class="input-append">
                <div class="input-actions">
                  <div class="action-left">
                    <AiActionButton
                      icon="ri:slash-commands-2"
                      text="命令"
                      :size="28"
                      :icon-size="14"
                      shape="rounded"
                      :radius="10"
                      bordered
                      @click="toggleCommandMenu"
                    />
                  </div>
                  <div class="action-right">
                    <AiActionButton
                      class="send-action-btn"
                      :class="{ disabled: !inputText.trim() || sending, loading: sending }"
                      :icon="sending ? 'ri:loader-4-line' : 'ri:send-plane-line'"
                      text="发送"
                      type="primary"
                      :size="28"
                      :icon-size="14"
                      shape="rounded"
                      :radius="10"
                      @click="send"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </main>
    </div>

    <ElDialog v-model="modelsDialogVisible" title="可用模型" width="720px">
      <div v-if="modelsLoading" class="models-state">
        <ElIcon class="is-loading" :size="22"><Loading /></ElIcon>
        <span>正在获取模型列表</span>
      </div>
      <ElAlert v-else-if="modelsError" :title="modelsError" type="error" show-icon />
      <ElScrollbar v-else max-height="460px">
        <div class="model-list">
          <div v-for="model in availableModels" :key="model.key" class="model-item">
            <div class="model-main">
              <span class="model-name">{{ model.name }}</span>
              <span class="model-id">{{ model.providerName }} / {{ model.id }}</span>
            </div>
            <div class="model-meta">
              <span v-if="model.status">{{ model.status }}</span>
              <span v-if="model.context">上下文 {{ formatModelLimit(model.context) }}</span>
              <span v-if="model.output">输出 {{ formatModelLimit(model.output) }}</span>
            </div>
          </div>
          <ElEmpty v-if="availableModels.length === 0" description="暂无可用模型" />
        </div>
      </ElScrollbar>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  Connection,
  ChatLineSquare,
  Loading,
  WarningFilled,
  FolderOpened,
  ChatDotRound
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import {
  setAuth,
  testConnection,
  createSession,
  sendMessage,
  executeSlashCommand,
  getMessages,
  fetchOpenCodeModels,
  connectSSE,
  listSessions,
  type OpenCodeModelItem,
  type OpenCodeSessionItem
} from './useOpenCodeAi'
import NuistFileTree from '../nuist-file-tree/index.vue'
import NuistMdRender from './components/NuistMdRender.vue'
import ExpandableSegment from './components/ExpandableSegment.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import AiActionButton from '@/components/core/ai/ai-action-button.vue'

interface Props {
  rootPath?: string
  projectId?: string
  showFileTree?: boolean
  showLogout?: boolean
  serverUrl?: string
  password?: string
}

interface Segment {
  type: 'text' | 'thinking' | 'tool'
  text: string
  label?: string
  id?: string
  duration?: string
  startedAt?: number
  finishedAt?: number
}

interface SlashCommand {
  name: string
  description: string
  insertText: string
}

interface ChatMsg {
  role: string
  text: string
  segments: Segment[]
  isStreaming?: boolean
}

type OpenCodeSession = OpenCodeSessionItem

interface OpenCodePart {
  id?: string
  callID?: string
  type?: string
  text?: string
  tool?: string
  time?: {
    start?: number
    end?: number
    created?: number
    updated?: number
    completed?: number
    duration?: number
  }
  duration?: number
  elapsed?: number
  state?: {
    input?: {
      filePath?: string
      command?: string
      query?: string
    }
    output?: string
    metadata?: unknown
    time?: {
      start?: number
      end?: number
      created?: number
      updated?: number
      completed?: number
      duration?: number
    }
  }
}

interface OpenCodeMessage {
  role?: string
  info?: {
    role?: string
  }
  parts?: OpenCodePart[]
}

const props = withDefaults(defineProps<Props>(), { showFileTree: true, showLogout: false })
const emit = defineEmits<{ (e: 'connect'): void }>()

const connected = ref(false)
const treeCollapsed = ref(false)
const sessionCollapsed = ref(false)
const autoStarting = ref(false)
const testingConnection = ref(false)
const connectError = ref('')
const sessions = ref<OpenCodeSession[]>([])
const loadingSessions = ref(false)
const creating = ref(false)
const sessionId = ref('')
const messages = ref<ChatMsg[]>([])
const inputText = ref('')
const inputRef = ref<{ focus?: () => void }>()
const commandScrollbar = ref<{ setScrollTop: (top: number) => void; wrapRef?: HTMLElement }>()
const isComposing = ref(false)
const commandIndex = ref(0)
const commandMenuDismissed = ref(false)
const sending = ref(false)
const modelsDialogVisible = ref(false)
const modelsLoading = ref(false)
const modelsError = ref('')
const availableModels = ref<OpenCodeModelItem[]>([])
const streamingSegments = ref<Segment[]>([])
const cursorVisible = ref(false)
const messagesRef = ref<{ setScrollTop: (top: number) => void; wrapRef?: HTMLElement }>()
let abortSSE: (() => void) | null = null
let segTypeCache = new Map<string, string>()

const slashCommands: SlashCommand[] = [
  {
    name: 'agents',
    description: '查看、选择或配置可用 agents',
    insertText: '/agents'
  },
  {
    name: 'compact',
    description: '压缩当前上下文，保留关键任务信息',
    insertText: '/compact'
  },
  {
    name: 'connect',
    description: '连接或切换当前项目上下文',
    insertText: '/connect'
  },
  {
    name: 'copy',
    description: '复制最近一次回复或指定内容',
    insertText: '/copy'
  },
  {
    name: 'diff',
    description: '查看当前项目改动差异',
    insertText: '/diff'
  },
  {
    name: 'editor',
    description: '打开或配置编辑器联动',
    insertText: '/editor'
  },
  {
    name: 'export',
    description: '导出当前会话内容',
    insertText: '/export'
  },
  {
    name: 'fork',
    description: '从当前上下文分叉出新会话',
    insertText: '/fork'
  },
  {
    name: 'help',
    description: '查看 OpenCode 命令帮助',
    insertText: '/help'
  },
  {
    name: 'init',
    description: '引导生成或更新项目 AGENTS.md 配置',
    insertText: '/init'
  },
  {
    name: 'mcps',
    description: '查看和管理 MCP 服务',
    insertText: '/mcps'
  },
  {
    name: 'models',
    description: '查看或切换可用模型',
    insertText: '/models'
  },
  {
    name: 'new',
    description: '创建一个新的会话',
    insertText: '/new'
  },
  {
    name: 'rename',
    description: '重命名当前会话',
    insertText: '/rename '
  },
  {
    name: 'review',
    description: '检查当前改动并给出审查意见',
    insertText: '/review'
  },
  {
    name: 'share',
    description: '分享当前会话或上下文',
    insertText: '/share'
  },
  {
    name: 'skills',
    description: '查看或管理可用技能',
    insertText: '/skills'
  },
  {
    name: 'status',
    description: '查看 OpenCode 当前状态',
    insertText: '/status'
  },
  {
    name: 'thinking',
    description: '切换或配置思考显示方式',
    insertText: '/thinking'
  }
]

const isConnecting = computed(() => testingConnection.value || autoStarting.value)

const projectName = computed(() => {
  if (!props.rootPath) return '未选择项目'
  return props.rootPath.replace(/\\/g, '/').replace(/\/+$/, '').split('/').pop() || '未命名项目'
})

const statusText = computed(() => {
  if (connected.value) return '已连接'
  if (autoStarting.value) return '正在启动服务'
  if (testingConnection.value) return '正在连接服务'
  if (connectError.value) return '连接异常'
  return '等待连接'
})

const commandQuery = computed(() => {
  const text = inputText.value
  const match = text.match(/(?:^|\n)\/([\w-]*)$/)
  return match ? match[1].toLowerCase() : ''
})

const showCommandMenu = computed(() => {
  const text = inputText.value
  return (
    !commandMenuDismissed.value &&
    /(?:^|\n)\/[\w-]*$/.test(text) &&
    filteredCommands.value.length > 0
  )
})

const filteredCommands = computed(() => {
  const query = commandQuery.value
  if (!query) return slashCommands
  return slashCommands.filter((command) => command.name.includes(query))
})

async function connectService(): Promise<void> {
  if (connected.value || isConnecting.value) return
  connectError.value = ''
  testingConnection.value = true
  setAuth('opencode', props.password || '')

  if (await testConnection()) {
    finishConnected()
    testingConnection.value = false
    return
  }

  testingConnection.value = false
  autoStarting.value = true
  try {
    const result = await window.api?.opencodeStartService?.()
    if (result && result.success === false) {
      connectError.value = result.error || 'OpenCode 服务启动失败'
      return
    }

    for (let index = 0; index < 30; index++) {
      await wait(1000)
      setAuth('opencode', props.password || '')
      if (await testConnection()) {
        finishConnected()
        return
      }
    }
    connectError.value = 'OpenCode 服务未响应'
  } catch (error: unknown) {
    connectError.value = 'OpenCode 服务启动失败：' + getErrorMessage(error)
  } finally {
    autoStarting.value = false
  }
}

function finishConnected(): void {
  connected.value = true
  connectError.value = ''
  emit('connect')
  if (props.rootPath) loadSessions()
}

function wait(ms: number): Promise<unknown> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function moveCommand(offset: number): void {
  if (!showCommandMenu.value) return
  const length = filteredCommands.value.length
  commandIndex.value = (commandIndex.value + offset + length) % length
  scrollActiveCommandIntoView()
}

function selectCommand(command: SlashCommand): void {
  if (command.name === 'models') {
    hideCommandMenu()
    inputText.value = inputText.value.replace(/(^|\n)\/[\w-]*$/, '$1')
    openModelsDialog()
    return
  }
  const immediate = !command.insertText.endsWith(' ')
  inputText.value = inputText.value.replace(/(^|\n)\/[\w-]*$/, `$1${command.insertText}`)
  commandMenuDismissed.value = true
  if (immediate) {
    void send(true)
    return
  }
  nextTick(() => inputRef.value?.focus?.())
}

function scrollActiveCommandIntoView(): void {
  nextTick(() => {
    const wrap = commandScrollbar.value?.wrapRef
    if (!wrap) return
    const active = wrap.querySelector('.command-item.active') as HTMLElement | null
    if (!active) return
    const activeTop = active.offsetTop
    const activeBottom = activeTop + active.offsetHeight
    if (activeTop < wrap.scrollTop) {
      commandScrollbar.value?.setScrollTop(activeTop)
    } else if (activeBottom > wrap.scrollTop + wrap.clientHeight) {
      commandScrollbar.value?.setScrollTop(activeBottom - wrap.clientHeight)
    }
  })
}

async function openModelsDialog(): Promise<void> {
  modelsDialogVisible.value = true
  modelsLoading.value = true
  modelsError.value = ''
  try {
    availableModels.value = await fetchOpenCodeModels()
  } catch (error: unknown) {
    modelsError.value = '获取模型列表失败：' + getErrorMessage(error)
  } finally {
    modelsLoading.value = false
  }
}

function formatModelLimit(value: number): string {
  if (value >= 1000000) return (value / 1000000).toFixed(value % 1000000 === 0 ? 0 : 1) + 'M'
  if (value >= 1000) return Math.round(value / 1000) + 'K'
  return String(value)
}

function toggleCommandMenu(): void {
  if (showCommandMenu.value) {
    hideCommandMenu()
    return
  }
  if (!/(^|\n)\/[\w-]*$/.test(inputText.value)) {
    inputText.value = inputText.value.trimEnd() ? inputText.value + '\n/' : '/'
  }
  commandMenuDismissed.value = false
  commandIndex.value = 0
  nextTick(() => inputRef.value?.focus?.())
}

function hideCommandMenu(): void {
  commandMenuDismissed.value = true
}

function handleEnter(): void {
  if (isComposing.value) return
  if (showCommandMenu.value) {
    selectCommand(filteredCommands.value[commandIndex.value])
    return
  }
  send()
}

function handleTab(): void {
  if (!showCommandMenu.value) return
  selectCommand(filteredCommands.value[commandIndex.value])
}

function handleNewLine(): void {
  inputText.value += '\n'
}

function backToSessions(): void {
  abortSSE?.()
  sessionId.value = ''
  messages.value = []
  streamingSegments.value = []
  cursorVisible.value = false
}

async function loadSessions(): Promise<void> {
  if (!props.rootPath || !connected.value) return
  loadingSessions.value = true
  try {
    sessions.value = await listSessions(props.rootPath)
  } catch (error: unknown) {
    ElMessage.error('加载会话失败：' + getErrorMessage(error))
  } finally {
    loadingSessions.value = false
  }
}

function parseMsgs(msgs: OpenCodeMessage[]): ChatMsg[] {
  const result: ChatMsg[] = []
  for (const msg of msgs) {
    const role = msg.info?.role || msg.role || ''
    const parts = msg.parts || []
    if (role === 'user') {
      const text = parts
        .filter((part) => part.type === 'text')
        .map((part) => part.text || '')
        .join('')
      if (text) result.push({ role: 'user', text, segments: [{ type: 'text', text }] })
    } else if (role === 'assistant') {
      const segments: Segment[] = []
      for (const part of parts) {
        if (part.type === 'text' && part.text) {
          segments.push({ type: 'text', text: part.text })
        } else if (part.type === 'reasoning' && part.text) {
          segments.push({
            type: 'thinking',
            text: part.text,
            label: '思考过程',
            id: part.id,
            duration: formatPartDuration(part)
          })
        } else if (part.type && ['tool', 'tool-call', 'tool-invocation'].includes(part.type)) {
          segments.push({
            type: 'tool',
            text: summarizeTool(part),
            label: toolLabel(part),
            id: part.callID || part.id,
            duration: formatPartDuration(part)
          })
        }
      }
      if (segments.length) {
        const last = result[result.length - 1]
        if (last?.role === 'assistant') {
          last.segments.push(...segments)
        } else {
          result.push({ role: 'assistant', text: '', segments })
        }
      }
    }
  }
  return result
}

function toolLabel(part: OpenCodePart): string {
  const tool = part.tool || ''
  const input = part.state?.input
  const filePath = input?.filePath || ''
  const command = input?.command || ''
  if (tool === 'edit' && filePath) return '编辑 ' + getFileName(filePath)
  if (tool === 'read' && filePath) return '读取 ' + getFileName(filePath)
  if (tool === 'write' && filePath) return '写入 ' + getFileName(filePath)
  if (tool === 'bash' && command) return '命令 ' + command.slice(0, 50)
  if (tool === 'grep') return '搜索'
  if (tool === 'glob') return '匹配文件'
  return tool || '工具调用'
}

function summarizeTool(part: OpenCodePart): string {
  const state = part.state
  const lines: string[] = []
  if (state?.input) {
    const input = state.input
    if (input.filePath) lines.push('文件：' + input.filePath)
    if (input.command) lines.push('$ ' + input.command)
    if (input.query) lines.push('搜索：' + input.query)
  }
  if (state?.output) lines.push('---\n' + state.output.slice(0, 2000))
  if (state?.metadata) lines.push('元数据：' + JSON.stringify(state.metadata).slice(0, 200))
  return lines.join('\n\n')
}

function formatPartDuration(part: OpenCodePart): string {
  const time = part.time || part.state?.time
  const direct = normalizeDuration(part.duration ?? part.elapsed ?? time?.duration)
  if (direct) return direct
  const start = normalizeTimestamp(time?.start ?? time?.created)
  const end = normalizeTimestamp(time?.end ?? time?.completed ?? time?.updated)
  if (!start || !end || end <= start) return ''
  return formatDuration(end - start)
}

function normalizeTimestamp(value?: number): number {
  if (!value) return 0
  return value < 1e12 ? value * 1000 : value
}

function normalizeDuration(value?: number): string {
  if (!value || value <= 0) return ''
  return formatDuration(value < 1000 ? value * 1000 : value)
}

function formatDuration(ms: number): string {
  if (ms < 1000) return Math.max(1, Math.round(ms)) + 'ms'
  if (ms < 60000) return (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + 's'
  const minutes = Math.floor(ms / 60000)
  const seconds = Math.round((ms % 60000) / 1000)
  return seconds ? `${minutes}m ${seconds}s` : `${minutes}m`
}

function getLiveDuration(segment: Segment): string {
  if (!segment.startedAt) return ''
  return formatDuration((segment.finishedAt || Date.now()) - segment.startedAt)
}

function isFirstExpandableSegment(segments: Segment[], index: number): boolean {
  return segments.findIndex((seg) => seg.type === 'thinking' || seg.type === 'tool') === index
}

function getFileName(path: string): string {
  return path.split('\\').pop()?.split('/').pop() || path
}

function getSessionTitle(session?: OpenCodeSession): string {
  if (!session) return '新会话'
  return session.title || session.slug || shortId(session.id)
}

function shortId(id?: string): string {
  if (!id) return ''
  return id.length > 12 ? id.slice(0, 12) + '...' : id
}

async function newSession(): Promise<void> {
  if (creating.value || !connected.value || !props.rootPath) return
  creating.value = true
  abortSSE?.()
  sessionId.value = ''
  messages.value = []
  streamingSegments.value = []
  try {
    const session = await createSession(props.rootPath)
    sessionId.value = session.id
    await loadSessions()
    const msgs = await getMessages<OpenCodeMessage>(session.id, props.rootPath)
    messages.value = parseMsgs(msgs)
    scrollToBottom()
  } catch (error: unknown) {
    ElMessage.error('创建会话失败：' + getErrorMessage(error))
  } finally {
    creating.value = false
  }
}

async function openSession(session: OpenCodeSession): Promise<void> {
  abortSSE?.()
  sessionId.value = session.id
  messages.value = []
  streamingSegments.value = []
  try {
    const msgs = await getMessages<OpenCodeMessage>(session.id, props.rootPath || undefined)
    messages.value = parseMsgs(msgs)
    scrollToBottom()
  } catch (error: unknown) {
    ElMessage.error('加载会话失败：' + getErrorMessage(error))
  }
}

async function send(asCommand = false): Promise<void> {
  const text = inputText.value.trim()
  if (!text || !sessionId.value || sending.value) return
  inputText.value = ''
  commandMenuDismissed.value = false
  const slashMatch = text.match(/(?:^|\n)\/([\w-]+)(?:\s+([\s\S]*))?$/)
  const isSlashCommand = !!slashMatch
  if (!asCommand && !isSlashCommand) {
    messages.value.push({ role: 'user', text, segments: [{ type: 'text', text }] })
  }
  sending.value = true
  streamingSegments.value = []
  cursorVisible.value = true
  segTypeCache = new Map()
  abortSSE?.()
  scrollToBottom()

  try {
    if (isSlashCommand && slashMatch) {
      const commandName = slashMatch[1]
      const commandArgs = (slashMatch[2] || '').trim()
      await executeSlashCommand(
        sessionId.value,
        commandName,
        commandArgs,
        props.rootPath || undefined
      )
      messages.value = parseMsgs(await getMessages(sessionId.value, props.rootPath || undefined))
      cursorVisible.value = false
      streamingSegments.value = []
      sending.value = false
      abortSSE = null
      loadSessions()
      scrollToBottom()
      return
    }

    abortSSE = connectSSE(sessionId.value, props.rootPath || undefined, {
      onDelta: (delta, info) => {
        const segType =
          info?.field === 'reasoning' ? 'thinking' : segTypeCache.get(info?.partID || '') || 'text'
        if (info?.partID) segTypeCache.set(info.partID, segType)
        const last = streamingSegments.value[streamingSegments.value.length - 1]
        if (last && last.type === segType && last.id === info?.partID) {
          last.text += delta
        } else {
          streamingSegments.value.push({
            type: segType as 'text' | 'thinking' | 'tool',
            text: delta,
            label: segType === 'thinking' ? '思考中' : undefined,
            id: info?.partID,
            startedAt: Date.now()
          })
        }
        scrollToBottom()
      },
      onPartUpdated: (part) => {
        const id = part.id || ''
        if (part.type === 'reasoning') segTypeCache.set(id, 'thinking')
        streamingSegments.value = streamingSegments.value.map((segment) =>
          segment.id === id
            ? { ...segment, type: part.type === 'reasoning' ? 'thinking' : segment.type }
            : segment
        )
      },
      onDone: async () => {
        cursorVisible.value = false
        if (streamingSegments.value.length > 0) {
          const finishedAt = Date.now()
          messages.value.push({
            role: 'assistant',
            text: '',
            segments: streamingSegments.value.map((segment) =>
              segment.startedAt && !segment.duration
                ? {
                    ...segment,
                    finishedAt,
                    duration: formatDuration(finishedAt - segment.startedAt)
                  }
                : segment
            ),
            isStreaming: false
          })
        }
        streamingSegments.value = []
        sending.value = false
        abortSSE?.()
        abortSSE = null

        // 回退：从服务端加载完整消息以确保内容完整
        try {
          const serverMsgs = await getMessages<OpenCodeMessage>(
            sessionId.value,
            props.rootPath || undefined
          )
          if (serverMsgs && Array.isArray(serverMsgs)) {
            const parsed = parseMsgs(serverMsgs)
            if (parsed.length > 0) {
              // 优先使用服务端消息，保留用户消息
              messages.value = parsed
            }
          }
        } catch (e) {
          console.warn('[opencode] fallback getMessages failed:', e)
          // 如果回退失败，保留本地 streamingSegments 组装的消息
        }

        loadSessions()
        scrollToBottom()
      },
      onError: (error) => {
        ElMessage.error('接收回复失败：' + error.message)
        abortSSE?.()
        sending.value = false
      }
    })
    await sendMessage(sessionId.value, text, props.rootPath || undefined)
  } catch (error: unknown) {
    ElMessage.error('发送失败：' + getErrorMessage(error))
    abortSSE?.()
    sending.value = false
  }
}

function scrollToBottom(): void {
  nextTick(() => {
    const scrollbar = messagesRef.value
    if (scrollbar?.wrapRef) {
      scrollbar.setScrollTop(scrollbar.wrapRef.scrollHeight)
    }
  })
}

function fmtTime(timestamp: number): string {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  const diff = Date.now() - date.getTime()
  if (diff < 3600000) return Math.max(1, Math.floor(diff / 60000)) + '分钟前'
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前'
  return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '未知错误'
}

watch(
  () => props.rootPath,
  () => {
    backToSessions()
    sessions.value = []
    if (connected.value && props.rootPath) loadSessions()
  }
)

watch(inputText, (value, oldValue) => {
  if (value !== oldValue && !/(?:^|\n)\/[\w-]*$/.test(value)) {
    commandMenuDismissed.value = false
  }
  commandIndex.value = 0
})

watch(filteredCommands, () => {
  if (commandIndex.value >= filteredCommands.value.length) {
    commandIndex.value = Math.max(0, filteredCommands.value.length - 1)
  }
  scrollActiveCommandIntoView()
})

onMounted(() => {
  connectService()
})

onUnmounted(() => {
  abortSSE?.()
})
</script>

<style scoped lang="scss">
.nuist-opencode-ui {
  display: flex;
  height: 100%;
  min-height: 0;
  background: var(--el-bg-color);
}

.tree-sidebar {
  position: relative;
  width: 260px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-right: 1px solid var(--nuist-card-border);
  transition:
    width 0.25s,
    border-color 0.25s;
}

.tree-sidebar.collapsed {
  width: 0;
  border-right: none;
}

.tree-sidebar:hover .sidebar-collapse-btn,
.session-pane:hover .sidebar-collapse-btn {
  opacity: 1;
}

.sidebar-content-wrapper {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.sidebar-collapse-btn {
  position: absolute;
  top: 50%;
  right: -11px;
  z-index: 20;
  width: 11px;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--nuist-card-border);
  border-left: none;
  border-radius: 0 15px 15px 0;
  background-color: #fff;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s;
  transform: translateY(-50%);
}

.sidebar-collapse-btn:hover :deep(.nuist-svg-icon) {
  color: var(--el-text-color-primary) !important;
}

.sidebar-collapse-btn :deep(.nuist-svg-icon) {
  position: absolute;
  left: -1px;
  font-size: 14px;
  color: var(--el-text-color-secondary);
  transition: color 0.3s;
}

.tree-collapse-btn {
  top: calc(50% - 28px);
}

.session-collapse-btn {
  top: calc(50% + 28px);
}

.tree-sidebar.collapsed .sidebar-collapse-btn,
.session-pane.collapsed .sidebar-collapse-btn {
  opacity: 1;
}

.tree-header {
  height: 48px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--nuist-card-border);
}

.tree-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tree-body {
  flex: 1;
  min-height: 0;
  padding-top: 5px;
}

.workspace {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  transition: grid-template-columns 0.25s;
}

.workspace.session-collapsed {
  grid-template-columns: 0 minmax(0, 1fr);
}

.session-pane {
  position: relative;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-right: 1px solid var(--nuist-card-border);
  transition:
    width 0.25s,
    border-color 0.25s;
}

.session-pane.collapsed {
  border-right: none;
}

.session-header {
  height: 48px;
  padding: 0 12px 0 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border-bottom: 1px solid var(--nuist-card-border);
}

.session-title {
  min-width: 0;
  padding: 2px 8px;
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  background: #f7f8fa;
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}

.session-title.connected {
  border-color: var(--el-color-success-light-7);
  background: var(--el-color-success-light-9);
  color: var(--el-color-success);
}

.new-session-btn {
  flex-shrink: 0;
  color: var(--el-color-primary);
}

.new-session-btn.disabled {
  pointer-events: none;
  opacity: 0.45;
}

.new-session-btn.loading :deep(.nuist-svg-icon) {
  animation: spin 1s linear infinite;
}

.session-list {
  flex: 1;
  min-height: 0;
  padding: 10px 10px 12px;
  overflow-y: auto;
}

.state-block {
  height: 100%;
  min-height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-align: center;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.state-block.error {
  color: var(--el-color-danger);
}

.session-item {
  width: 100%;
  border: 1px solid #edf0f5;
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 8px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.18s,
    border-color 0.18s,
    box-shadow 0.18s;
}

.session-item:hover {
  background: var(--nuist-gray-100);
  border-color: #e5e9f2;
}

.session-item.active {
  background: #f2f6ff;
  border-color: var(--el-color-primary-light-7);
  box-shadow: none;
}

.session-item:last-child {
  margin-bottom: 0;
}

.session-status {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--el-color-success);
}

.session-status.done {
  background: var(--el-text-color-placeholder);
}

.session-main {
  min-width: 0;
}

.session-name,
.session-id {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.session-id {
  margin-top: 3px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.session-time {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.chat-pane {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
}

.chat-empty {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--el-text-color-secondary);
  font-size: 14px;
}

.message-scrollbar {
  flex: 1;
  min-height: 0;
  background: #fff;
}

.message-list {
  min-height: 100%;
}

.message-list-inner {
  padding: 18px 24px 10px;
}

.message-row {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
}

.message-row.is-user {
  flex-direction: row-reverse;
}

.message-avatar {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #edf2ff;
  color: var(--el-color-primary);
  font-size: 12px;
  font-weight: 700;
}

.message-row.is-user .message-avatar {
  background: var(--el-color-primary);
  color: #fff;
}

.message-bubble {
  max-width: min(760px, 78%);
  padding: 0;
  color: var(--el-text-color-primary);
  font-size: 14px;
  line-height: 1.65;
}

.message-row.is-user .message-bubble,
.segment-wrap.is-final-text {
  padding: 10px 12px;
  border: 1px solid #e8edf5;
  border-radius: 8px;
  background: #fafbfc;
  box-shadow: none;
}

.message-row.is-user .message-bubble {
  border-color: var(--el-color-primary-light-7);
  background: #f5f8ff;
  box-shadow: none;
}

.user-text {
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--el-text-color-primary);
}

.assistant-content,
.segment-wrap {
  min-width: 0;
}

.assistant-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.message-bubble.streaming {
  min-width: 180px;
}

.stream-cursor {
  display: inline-block;
  width: 2px;
  height: 16px;
  margin-left: 2px;
  background: var(--el-color-primary);
  vertical-align: text-bottom;
  animation: blink 1s step-end infinite;
}

.opencode-input-wrapper {
  position: relative;
  flex-shrink: 0;
  padding: 12px 24px 18px;
  border-top: 1px solid var(--nuist-card-border);
  background: #fff;
}

.opencode-input-container {
  width: 90%;
  margin: 0 auto;
  border: 1px solid var(--el-border-color);
  border-radius: 16px;
  background: transparent;
  overflow: hidden;
}

.input-main {
  padding: 4px 12px 0;
}

.input-main :deep(.el-textarea__inner) {
  padding: 8px 10px;
  border: none;
  background: transparent;
  box-shadow: none;
  font-size: 14px;
  line-height: 1.5;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.input-main :deep(.el-textarea__inner::-webkit-scrollbar) {
  display: none;
}

.input-main :deep(.el-textarea__inner:focus) {
  box-shadow: none;
}

.input-append {
  padding: 0 12px 8px;
}

.input-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.action-left,
.action-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.send-action-btn.disabled {
  pointer-events: none;
  cursor: not-allowed;
  opacity: 0.45;
}

.send-action-btn.loading :deep(.nuist-svg-icon) {
  animation: spin 1s linear infinite;
}

.command-menu {
  position: absolute;
  left: 50%;
  bottom: calc(100% - 10px);
  z-index: 10;
  width: min(720px, calc(90% - 48px));
  padding: 6px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 12px 28px rgba(24, 35, 56, 0.12);
  transform: translateX(-50%);
}

.command-scrollbar {
  max-height: 280px;
}

.command-item {
  width: 100%;
  height: 34px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 10px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.command-item.active,
.command-item:hover {
  border-color: var(--el-color-primary-light-7);
  background: #f5f8ff;
}

.command-name {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.command-desc {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.models-state {
  min-height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.model-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.model-item {
  padding: 10px 12px;
  border: 1px solid #edf0f5;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.model-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.model-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.model-id,
.model-meta {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.model-id {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-meta {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}
</style>
