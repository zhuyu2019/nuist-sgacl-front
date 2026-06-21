<template>
  <section class="assistant-panel panel-frame">
    <div class="assistant-tabs">
      <button class="assistant-tab active">AI 助手</button>
      <button class="assistant-tab" disabled>{{ activeTitle }}</button>
      <button class="panel-icon-btn" title="清空对话" @click="clearMessages">
        <NuistSvgIcon icon="ri:delete-bin-6-line" />
      </button>
    </div>

    <AiMessageList
      class="assistant-body"
      :messages="messages"
      :streaming-id="streamingMessageId"
      :streaming-chunk-count="streamingChunkCount"
      context-type="ssh"
      compact
      custom-id="ssh-assistant"
      @rerun-terminal="handleRerunTerminal"
      @diagnose-terminal="handleDiagnoseTerminal"
      @message-action="handleMessageAction"
      @delete="handleDeleteMessage"
      @regenerate="handleRegenerateMessage"
      @stop-stream="stopCurrentRun"
    >
      <template #empty>
        <div class="assistant-empty">
          <span class="empty-icon">
            <NuistSvgIcon icon="ri:terminal-box-line" />
          </span>
          <div class="empty-content">
            <strong>连接上下文</strong>
            <p>{{ assistantContextText }}</p>
            <span>{{ contextPreview }}</span>
          </div>
        </div>
      </template>
    </AiMessageList>

    <AiApprovalPanel :approvals="pendingApprovals" compact @resolve-approval="resolveApproval" />

    <AiInput
      class="assistant-composer"
      :disabled="isGenerating"
      :show-stop="isGenerating"
      compact
      context-type="ssh"
      :runtime-policy="sshRuntimePolicy"
      :context-usage="sshContextUsage"
      :show-workspace-selector="false"
      @send="sendTextMessage"
      @stop="stopCurrentRun"
    >
      <template #prepend>
        <AiWorkspaceQuickActions :actions="quickActions" @action="handleQuickAction" />
      </template>
      <template #append>
        <ElDropdown
          trigger="click"
          placement="top-start"
          popper-class="ai-tool-dropdown ssh-permission-dropdown"
          @command="handlePermissionMenuCommand"
        >
          <NuistActionButton
            icon="ri:add-line"
            :size="26"
            :icon-size="14"
            :active="allowLocalRead || allowLocalUpload"
            bordered
            shape="circle"
            title="本机文件权限"
          />
          <template #dropdown>
            <ElDropdownMenu class="ai-tool-dropdown-menu ssh-permission-menu">
              <ElDropdownItem command="local-read">
                <div class="compact-menu-item ssh-permission-menu-item">
                  <span class="compact-menu-icon">
                    <NuistSvgIcon icon="ri:folder-open-line" :size="14" />
                  </span>
                  <span class="compact-menu-title">本机读取</span>
                  <span class="ssh-permission-state" :class="{ active: allowLocalRead }">
                    {{ allowLocalRead ? '开' : '关' }}
                  </span>
                </div>
              </ElDropdownItem>
              <ElDropdownItem command="local-upload">
                <div class="compact-menu-item ssh-permission-menu-item">
                  <span class="compact-menu-icon">
                    <NuistSvgIcon icon="ri:upload-cloud-2-line" :size="14" />
                  </span>
                  <span class="compact-menu-title">本机上传</span>
                  <span class="ssh-permission-state" :class="{ active: allowLocalUpload }">
                    {{ allowLocalUpload ? '开' : '关' }}
                  </span>
                </div>
              </ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </template>
    </AiInput>
  </section>
</template>

<script setup lang="ts">
import AiInput from '@/components/core/ai/nuist-ai-workspace/modules/composer/AiComposer.vue'
import AiMessageList from '@/components/core/ai/nuist-ai-workspace/modules/message/AiMessageList.vue'
import AiApprovalPanel from '@/components/core/ai/nuist-ai-workspace/modules/tools/AiApprovalPanel.vue'
import AiWorkspaceQuickActions from '@/components/core/ai/nuist-ai-workspace/modules/workspace/AiWorkspaceQuickActions.vue'
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import type {
  ActiveToolApprovalItem,
  MessageEventItem
} from '@/components/core/ai/nuist-ai-workspace/composables/infra/message-events'
import {
  aggregateUsageRounds,
  getContextUsedTokens,
  getContextWindowTokens,
  mergeContextSnapshot,
  normalizeUsagePayload
} from '@/components/core/ai/nuist-ai-workspace/composables/infra/run-usage'
import type { ChatControllerDebugState } from '@/components/core/ai/nuist-ai-workspace/composables/infra/chat-controller-types'
import type { AiQuickActionItem } from '@/components/core/ai/nuist-ai-workspace/constants/quick-actions'
import type { AiRuntimePolicy } from '@/components/core/ai/nuist-ai-workspace/types'
import type { ToolCallItem } from '@/components/core/ai/nuist-ai-workspace/types/tools'
import { useLocalAgentStream } from '@/hooks/useLocalAgentStream'
import {
  getSshToolLabel,
  getSshToolResultStatus,
  toSshTerminalEvent,
  toSshToolGroupCall,
  type SshAssistantToolCallView,
  type SshAssistantToolStatus
} from './ssh-assistant-timeline'
import { useAiSettingsStore } from '@/store/modules/aiSettings'

defineOptions({ name: 'NuistSshAssistantPanel' })

interface SshAssistantMonitorSummary {
  cpuUsage?: number
  memoryUsage?: number
  diskUsage?: number
  load1?: number
  uptime?: string
  networkRxRate?: number
  networkTxRate?: number
}

interface SshAssistantProcessSummary {
  pid: string
  name: string
  cpu: string
  memoryPercent: string
  user: string
  command: string
}

interface Props {
  sessionId: string
  connected: boolean
  assistantContextText: string
  activeTitle: string
  currentPath: string
  terminalSummary: string
  monitorSummary: SshAssistantMonitorSummary
  processSummary: SshAssistantProcessSummary[]
}

type MessageActionType =
  | 'copy'
  | 'regenerate'
  | 'delete'
  | 'export'
  | 'compactFrom'
  | 'compactUpto'
  | 'continue'
  | 'retryFailed'
  | 'viewTrace'
  | 'addToNote'
  | 'insertToEditor'
  | 'replaceSelection'
  | 'insertAfterSelection'
  | 'previewDiff'
  | 'compileCheck'
  | 'quote'
  | 'editResend'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content?: string
  createdAt?: string
  events?: MessageEventItem[]
  showThinking?: boolean
  showToolCalls?: boolean
}

interface ApprovalView {
  approvalId: string
  callId: string
  name: string
  args: Record<string, unknown>
  risk: string
  readOnly?: boolean
}

const props = defineProps<Props>()
const aiSettings = useAiSettingsStore()

const {
  isGenerating,
  currentRunId,
  sendMessage,
  resolveApproval: postApproval,
  stopGeneration
} = useLocalAgentStream()

const messages = ref<ChatMessage[]>([])
const approvals = ref<ApprovalView[]>([])
const streamingMessageId = ref('')
const streamingChunkCount = ref(0)
const allowLocalRead = ref(false)
const allowLocalUpload = ref(false)
const allowedLocalRoots = ref<string[]>([])
const sshContextSnapshot = ref<Record<string, any>>({})
const sshUsageRounds = ref<Record<string, any>[]>([])

const sshContextUsage = reactive<ChatControllerDebugState>({
  lastEventType: '',
  promptTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
  totalTokens: 0,
  cacheHitTokens: 0,
  cacheMissTokens: 0,
  cacheWriteTokens: 0,
  contextUsedTokens: 0,
  contextWindowTokens: 0,
  contextSource: '',
  contextSnapshotStatus: '',
  estimatedContextTokens: 0,
  contextRatio: 0,
  runDurationMs: 0,
  reasoningEffort: ''
})

type SshQuickActionItem = AiQuickActionItem & { prompt: string }

const quickActions: SshQuickActionItem[] = [
  {
    key: 'security',
    label: '安全审计',
    icon: 'ri:shield-check-line',
    type: 'primary',
    prompt:
      '请对当前服务器进行安全审计：检查 SSH 配置风险、最近登录、开放端口、防火墙状态和可疑进程，并给出加固建议。'
  },
  {
    key: 'performance',
    label: '性能分析',
    icon: 'ri:pulse-line',
    type: 'success',
    prompt:
      '请分析当前服务器性能状态，重点关注 CPU、内存、磁盘、网络和高资源进程，说明可能的瓶颈和下一步排查命令。'
  },
  {
    key: 'disk',
    label: '磁盘排查',
    icon: 'ri:hard-drive-3-line',
    type: 'warning',
    prompt:
      '请排查当前服务器磁盘空间问题：查看分区使用率、可能的大目录、日志和缓存清理建议。执行模式下可以先读取系统状态再决定命令。'
  },
  {
    key: 'report',
    label: '运维报告',
    icon: 'ri:file-list-3-line',
    type: 'info',
    prompt: '请生成当前服务器运维报告，包含系统概况、资源使用、进程状态、文件路径上下文和风险建议。'
  }
]

const quickActionPrompts = new Map(quickActions.map((item) => [item.key, item.prompt || '']))

type SshRuntimePolicy = AiRuntimePolicy & { mode: 'embedded' }

const sshRuntimePolicy = computed<SshRuntimePolicy>(() => {
  const executionMode = props.connected ? 'agent' : 'chat'
  return {
    mode: 'embedded',
    assistantMode: 'embedded',
    executionMode,
    toolPolicy: executionMode === 'agent' ? 'contextual' : 'none',
    skillPolicy: 'none',
    skillOnly: false,
    allowedToolScopes: ['ssh', 'terminal', 'ssh_execute_command'],
    deniedToolScopes: ['filesystem', 'project', 'task'],
    requireUserConfirm: true
  }
})

const commandSshTools = ['ssh_execute_command']

const localReadSshTools = ['ssh_list_local_directory', 'ssh_read_local_file']

const localUploadSshTools = ['ssh_upload_local_file']

const activeSshTools = computed(() => {
  if (!props.connected) return []
  return [
    ...commandSshTools,
    ...(allowLocalRead.value ? localReadSshTools : []),
    ...(allowLocalUpload.value ? localUploadSshTools : [])
  ]
})

const sshToolPermissionMode = computed(() => {
  if (aiSettings.toolPermissionMode === 'off') return 'off'
  if (aiSettings.planMode) return 'ask'
  return aiSettings.toolPermissionMode
})

const sshTerminalPermission = computed<'ask' | 'trust' | 'disabled'>(() => {
  if (sshToolPermissionMode.value === 'off') return 'disabled'
  return 'ask'
})

const activeModel = computed(() =>
  String(
    aiSettings.activeApiKeyId ? aiSettings.activeModelByKey[aiSettings.activeApiKeyId] : ''
  ).trim()
)

const ensureLocalRoot = async () => {
  if (allowedLocalRoots.value.length) return true
  const dir = await window.api?.selectDirectory?.()
  const normalized = String(dir || '').trim()
  if (!normalized) return false
  allowedLocalRoots.value = [normalized]
  return true
}

const toggleLocalRead = async () => {
  if (allowLocalRead.value) {
    allowLocalRead.value = false
    if (!allowLocalUpload.value) allowedLocalRoots.value = []
    return
  }
  if (await ensureLocalRoot()) {
    allowLocalRead.value = true
  }
}

const toggleLocalUpload = async () => {
  if (allowLocalUpload.value) {
    allowLocalUpload.value = false
    if (!allowLocalRead.value) allowedLocalRoots.value = []
    return
  }
  if (await ensureLocalRoot()) {
    allowLocalUpload.value = true
    allowLocalRead.value = true
  }
}

const handlePermissionMenuCommand = async (command: string) => {
  if (command === 'local-read') {
    await toggleLocalRead()
    return
  }
  if (command === 'local-upload') {
    await toggleLocalUpload()
  }
}

const contextPreview = computed(() => {
  const monitor = props.monitorSummary
  const parts = [
    `当前目录：${props.currentPath || '/'}`,
    monitor.cpuUsage !== undefined ? `CPU ${monitor.cpuUsage.toFixed(1)}%` : '',
    monitor.memoryUsage !== undefined ? `内存 ${monitor.memoryUsage.toFixed(1)}%` : '',
    monitor.diskUsage !== undefined ? `磁盘 ${monitor.diskUsage.toFixed(1)}%` : ''
  ].filter(Boolean)
  return parts.join(' · ') || '资源快照会在连接并刷新后显示。'
})

const pendingApprovals = computed<ActiveToolApprovalItem[]>(() =>
  approvals.value.map((approval) => ({
    approvalId: approval.approvalId,
    callId: approval.callId,
    name: approval.name,
    label: getSshToolLabel(approval.name),
    args: approval.args,
    risk: approval.risk,
    readOnly: approval.readOnly
  }))
)

const nowIso = () => new Date().toISOString()

const createId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`

const ensureEvents = (message: ChatMessage): MessageEventItem[] => {
  if (!message.events) message.events = []
  return message.events
}

const patchEvents = (message: ChatMessage, patcher: (events: MessageEventItem[]) => void) => {
  const events = [...ensureEvents(message)]
  patcher(events)
  const index = messages.value.findIndex((item) => item.id === message.id)
  if (index >= 0) {
    messages.value[index] = { ...messages.value[index], events }
    Object.assign(message, messages.value[index])
    return
  }
  message.events = events
}

const appendEvent = (message: ChatMessage, event: MessageEventItem) => {
  patchEvents(message, (events) => {
    events.push(event)
  })
}

const findLastReplyEvent = (message: ChatMessage) => {
  const events = ensureEvents(message)
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]
    if (event.type === 'reply') {
      return { event, index }
    }
  }
  return null
}

const appendReplyChunk = (message: ChatMessage, chunk: string) => {
  if (!chunk) return
  patchEvents(message, (events) => {
    const last = events[events.length - 1]
    if (last?.type === 'reply') {
      last.content += chunk
      return
    }
    events.push({
      id: `${message.id}-reply-${events.length}`,
      type: 'reply',
      content: chunk,
      label: 'SSH AI'
    })
  })
  streamingChunkCount.value += 1
}

const appendThinkingChunk = (message: ChatMessage, chunk: string) => {
  if (!chunk) return
  patchEvents(message, (events) => {
    const last = events[events.length - 1]
    if (last?.type === 'thinking') {
      last.thinkingContent += chunk
      return
    }
    events.push({
      id: `${message.id}-thinking-${events.length}`,
      type: 'thinking',
      thinkingContent: chunk,
      showThinking: true
    })
  })
  streamingChunkCount.value += 1
}

const normalizeToolStatus = (status?: ToolCallItem['status']): SshAssistantToolStatus => {
  if (
    status === 'pending' ||
    status === 'running' ||
    status === 'approval_required' ||
    status === 'rejected' ||
    status === 'done' ||
    status === 'error' ||
    status === 'stopped'
  ) {
    return status
  }
  return 'pending'
}

const makeToolCallView = (
  id: string,
  patch: Partial<SshAssistantToolCallView> & { name: string; args?: Record<string, unknown> }
): SshAssistantToolCallView => ({
  id,
  name: patch.name,
  label: patch.label,
  icon: patch.icon,
  category: patch.category || 'ssh',
  args: patch.args || {},
  status: patch.status || 'running',
  statusText: patch.statusText || '执行中',
  result: patch.result || '',
  rawResult: patch.rawResult,
  readOnly: patch.readOnly,
  risk: patch.risk,
  approvalId: patch.approvalId,
  startedAt: patch.startedAt || Date.now(),
  endedAt: patch.endedAt
})

const upsertToolEvent = (
  message: ChatMessage,
  id: string,
  patch: Partial<SshAssistantToolCallView> & { name: string; args?: Record<string, unknown> }
) => {
  const nextPatch = { ...patch }
  if (
    nextPatch.status &&
    ['done', 'error', 'rejected', 'stopped'].includes(nextPatch.status) &&
    !nextPatch.endedAt
  ) {
    nextPatch.endedAt = Date.now()
  }

  patchEvents(message, (events) => {
    for (let eventIndex = 0; eventIndex < events.length; eventIndex += 1) {
      const event = events[eventIndex]
      if (event.type === 'terminal' && event.toolCallId === id) {
        const current = terminalEventToCallView(event)
        events[eventIndex] = toSshTerminalEvent({
          ...current,
          ...nextPatch,
          id,
          name: nextPatch.name || current.name,
          args: nextPatch.args || current.args,
          status: nextPatch.status || current.status,
          result: nextPatch.result ?? current.result,
          rawResult: nextPatch.rawResult ?? current.rawResult
        })
        return
      }

      if (event.type !== 'tool_group') continue
      const calls = Array.isArray(event.calls) ? [...event.calls] : []
      const callIndex = calls.findIndex((call) => call.id === id)
      if (callIndex < 0) continue
      const current = toolCallToCallView(calls[callIndex])
      const merged = {
        ...current,
        ...nextPatch,
        id,
        name: nextPatch.name || current.name,
        args: nextPatch.args || current.args,
        status: nextPatch.status || current.status,
        result: nextPatch.result ?? current.result,
        rawResult: nextPatch.rawResult ?? current.rawResult
      }
      calls[callIndex] = toSshToolGroupCall(merged)
      events[eventIndex] = { ...event, calls }
      return
    }

    const created = makeToolCallView(id, nextPatch)
    if (created.name === 'ssh_execute_command') {
      events.push(toSshTerminalEvent(created))
      return
    }
    events.push({
      id: `tool-group-${id}`,
      type: 'tool_group',
      label: 'SSH 工具调用',
      calls: [toSshToolGroupCall(created)],
      showToolCalls: true
    })
  })
  streamingChunkCount.value += 1
}

const toolCallToCallView = (tool: ToolCallItem): SshAssistantToolCallView => ({
  id: tool.id,
  name: tool.name,
  label: tool.label,
  icon: tool.icon,
  category: tool.category,
  args: tool.arguments || {},
  status: normalizeToolStatus(tool.status || 'running'),
  statusText: '',
  result: tool.result || '',
  rawResult: (tool as any)._sshRawResult || (tool as any).raw || tool.result,
  readOnly: tool.readOnly,
  risk: tool.risk,
  approvalId: tool.approvalId,
  startedAt: Number((tool as any)._sshStartedAt || Date.now()),
  endedAt: Number((tool as any)._sshEndedAt || 0) || undefined
})

const terminalEventToCallView = (event: any): SshAssistantToolCallView => ({
  id: String(event.toolCallId || event.id),
  name: 'ssh_execute_command',
  label: '执行远端命令',
  icon: 'ri:terminal-box-line',
  category: 'ssh',
  args: {
    command: event.command || '',
    workdir: event.workdir || ''
  },
  status: normalizeToolStatus(event.status || 'running'),
  statusText: '',
  result:
    event.output || event.stdout || event.stderr
      ? JSON.stringify(
          {
            command: event.command || '',
            stdout: event.stdout || event.output || '',
            stderr: event.stderr || '',
            exitCode: event.exitCode ?? null,
            durationMs: event.duration ? Number(event.duration) * 1000 : undefined
          },
          null,
          2
        )
      : '',
  rawResult: {
    command: event.command || '',
    stdout: event.stdout || event.output || '',
    stderr: event.stderr || '',
    exitCode: event.exitCode ?? null,
    durationMs: event.duration ? Number(event.duration) * 1000 : undefined
  },
  approvalId: event.approvalId,
  startedAt: Date.now()
})

const buildSystemPrompt = () => `你是 NUIST SGACL SSH 窗口中的服务器运维助手。
请用中文回答，优先给出可执行但稳妥的排查步骤。
当前连接：${props.assistantContextText}
当前远端目录：${props.currentPath || '/'}
资源快照：${JSON.stringify(props.monitorSummary)}
高资源进程：${JSON.stringify(props.processSummary.slice(0, 8))}
最近终端输出摘要：
${props.terminalSummary || '暂无终端输出。'}

规则：
1. 当前 SSH 助手只通过 ssh_execute_command 操作远端服务器，命令会写入左侧可见终端。
2. 需要查看目录、读取配置、检查版本、排查进程或统计资源时，都生成并执行对应的远端 shell 命令。
3. 不要使用 ssh_list_directory、ssh_read_file、ssh_get_system_status 等只读 SSH 工具；保持左侧终端有完整命令轨迹。
4. 当前权限按钮为“允许”时，低风险命令可直接执行；执行破坏性、修改系统状态、安装卸载、删除、重启服务、改权限、写文件等敏感命令前必须说明风险，并等待工具审批。
5. 本机文件读取权限：${allowLocalRead.value ? `已开启，只能读取这些目录内的文件：${allowedLocalRoots.value.join('；')}` : '未开启，不要读取本机目录或文件；需要时先请用户打开本机读取开关。'}
6. 本机文件上传权限：${allowLocalUpload.value ? `已开启，只能上传这些目录内的文件：${allowedLocalRoots.value.join('；')}；上传必须等待用户审批。` : '未开启，不要上传本机文件；需要时先请用户打开上传开关。'}
7. 不要使用本地 bash 工具处理远端服务器任务。`

const getMessagePlainText = (message: ChatMessage): string => {
  if (message.content?.trim()) return message.content.trim()
  return (message.events || [])
    .filter((event) => event.type === 'reply')
    .map((event: any) => String(event.content || ''))
    .join('')
    .trim()
}

const buildHistory = () =>
  messages.value
    .map((message) => ({
      role: message.role,
      content: getMessagePlainText(message)
    }))
    .filter((message) => message.content)
    .slice(-8)

const appendAssistantMessage = () => {
  const message: ChatMessage = {
    id: createId('a'),
    role: 'assistant',
    content: '',
    createdAt: nowIso(),
    events: [],
    showThinking: true,
    showToolCalls: true
  }
  messages.value.push(message)
  streamingMessageId.value = message.id
  streamingChunkCount.value = 0
  return message
}

const resetSshContextUsage = () => {
  sshContextSnapshot.value = {}
  sshUsageRounds.value = []
  Object.assign(sshContextUsage, {
    lastEventType: '',
    promptTokens: 0,
    completionTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
    cacheHitTokens: 0,
    cacheMissTokens: 0,
    cacheWriteTokens: 0,
    contextUsedTokens: 0,
    contextWindowTokens: 0,
    contextSource: '',
    contextSnapshotStatus: '',
    estimatedContextTokens: 0,
    contextRatio: 0,
    runDurationMs: 0,
    reasoningEffort: aiSettings.reasoningEffort
  })
}

const syncSshContextSnapshot = (
  context: Record<string, any> = {},
  usage: Record<string, any> = {}
) => {
  const normalizedUsage = normalizeUsagePayload(usage)
  const nextContext = mergeContextSnapshot(
    sshContextSnapshot.value || {},
    context || {},
    normalizedUsage
  )
  sshContextSnapshot.value = nextContext
  const usedTokens = getContextUsedTokens(nextContext, normalizedUsage)
  const windowTokens = getContextWindowTokens(nextContext)
  sshContextUsage.contextUsedTokens = usedTokens
  sshContextUsage.contextWindowTokens = windowTokens
  sshContextUsage.contextSource = String(nextContext.tokenSource || 'estimate')
  sshContextUsage.contextSnapshotStatus = String(
    nextContext.contextSnapshotStatus || nextContext.snapshotStatus || 'estimated'
  )
  sshContextUsage.estimatedContextTokens = usedTokens
  sshContextUsage.contextRatio =
    windowTokens > 0
      ? usedTokens / windowTokens
      : Number(nextContext.estimatedContextRatio || nextContext.contextRatio) || 0
}

const applySshUsage = (
  usage: Record<string, any> = {},
  context: Record<string, any> = {},
  meta: Record<string, any> = {}
) => {
  const normalizedUsage = normalizeUsagePayload(usage || {})
  sshUsageRounds.value = [...sshUsageRounds.value, normalizedUsage]
  const usageTotal = aggregateUsageRounds(sshUsageRounds.value)
  sshContextUsage.promptTokens = Number(usageTotal.prompt_tokens) || 0
  sshContextUsage.completionTokens = Number(usageTotal.completion_tokens) || 0
  sshContextUsage.reasoningTokens = Number(usageTotal.reasoning_tokens) || 0
  sshContextUsage.totalTokens = Number(usageTotal.total_tokens) || 0
  sshContextUsage.cacheHitTokens = Number(usageTotal.prompt_cache_hit_tokens) || 0
  sshContextUsage.cacheMissTokens = Number(usageTotal.prompt_cache_miss_tokens) || 0
  sshContextUsage.cacheWriteTokens = Number(usageTotal.prompt_cache_write_tokens) || 0
  sshContextUsage.reasoningEffort = String(meta.reasoningEffort || aiSettings.reasoningEffort)
  syncSshContextSnapshot(context || {}, usageTotal)
}

const handleSshAgentEvent = (event: { type: string; data: any }, assistantMessage: ChatMessage) => {
  sshContextUsage.lastEventType = event.type
  if (event.type === 'run.metadata') {
    const data = event.data || {}
    ;(assistantMessage as any).runMeta = {
      ...((assistantMessage as any).runMeta || {}),
      runId: data.runId,
      provider: data.provider,
      reasoningEffort: data.reasoningEffort || aiSettings.reasoningEffort,
      context: mergeContextSnapshot(
        (assistantMessage as any).runMeta?.context || {},
        data.context || {}
      ),
      startedAt: data.createdAt
    }
    sshContextUsage.reasoningEffort = data.reasoningEffort || aiSettings.reasoningEffort
    syncSshContextSnapshot(data.context || {})
    return
  }

  if (event.type === 'run.completed') {
    const startedAt = Date.parse(String((assistantMessage as any).runMeta?.startedAt || ''))
    const completedAt = event.data?.completedAt || new Date().toISOString()
    sshContextUsage.runDurationMs = startedAt ? Math.max(0, Date.parse(completedAt) - startedAt) : 0
  }
}

const sendTextMessage = async (rawText: string) => {
  const text = rawText.trim()
  if (!text || isGenerating.value) return

  resetSshContextUsage()
  const priorHistory = buildHistory()
  const userMessage: ChatMessage = {
    id: createId('u'),
    role: 'user',
    content: text,
    createdAt: nowIso()
  }
  messages.value.push(userMessage)
  approvals.value = []
  const assistantMessage = appendAssistantMessage()

  const tools = activeSshTools.value

  await sendMessage(
    {
      message: text,
      apiKeyId: aiSettings.activeApiKeyId || undefined,
      model: activeModel.value || undefined,
      history: priorHistory,
      systemPrompt: buildSystemPrompt(),
      tools,
      runtimePolicy: sshRuntimePolicy.value,
      toolPermissionMode: sshToolPermissionMode.value,
      terminalPermission: sshTerminalPermission.value,
      metadata: {
        source: 'ssh-tool',
        sshSessionId: props.sessionId,
        sessionId: props.sessionId,
        sshVisibleTerminalExecution: true,
        sshCurrentPath: props.currentPath,
        sshTarget: props.activeTitle,
        sshAllowedLocalRoots: allowedLocalRoots.value,
        sshAllowLocalRead: allowLocalRead.value,
        sshAllowLocalUpload: allowLocalUpload.value
      }
    },
    {
      onEvent: (event) => {
        handleSshAgentEvent(event, assistantMessage)
      },
      onUsage: (usage, context, meta) => {
        applySshUsage(usage, context, meta)
      },
      onChunk: (chunk) => {
        appendReplyChunk(assistantMessage, chunk)
      },
      onThinking: (thinking) => {
        appendThinkingChunk(assistantMessage, thinking)
      },
      onToolCalls: (calls) => {
        calls.forEach((call) => {
          upsertToolEvent(assistantMessage, call.id, {
            name: call.name,
            label: call.label,
            icon: call.icon,
            category: call.category || 'ssh',
            args: call.arguments || {},
            status: 'running',
            statusText: call.partial ? '准备中' : '执行中',
            readOnly: call.readOnly
          })
        })
      },
      onToolCall: (call) => {
        upsertToolEvent(assistantMessage, call.id, {
          name: call.name,
          label: call.label,
          icon: call.icon,
          category: call.category || 'ssh',
          args: call.arguments || {},
          status: 'running',
          statusText: call.partial ? '准备中' : '执行中',
          readOnly: call.readOnly
        })
      },
      onToolResult: (result) => {
        const status = getSshToolResultStatus(result.name, result.raw, result.content)
        upsertToolEvent(assistantMessage, result.id, {
          name: result.name,
          status,
          statusText: status === 'error' ? '失败' : '已完成',
          result: result.content,
          rawResult: result.raw,
          readOnly: result.readOnly
        })
      },
      onApprovalRequired: (approval) => {
        approvals.value.push({
          approvalId: approval.approvalId,
          callId: approval.callId,
          name: approval.name,
          args: approval.args || {},
          risk: approval.risk,
          readOnly: approval.readOnly
        })
        upsertToolEvent(assistantMessage, approval.callId, {
          name: approval.name,
          args: approval.args || {},
          status: 'approval_required',
          statusText: '等待确认',
          risk: approval.risk,
          approvalId: approval.approvalId,
          readOnly: approval.readOnly
        })
        return 'pending'
      },
      onApprovalResolved: (approval) => {
        approvals.value = approvals.value.filter((item) => item.approvalId !== approval.approvalId)
        upsertToolEvent(assistantMessage, approval.callId, {
          name: approval.name,
          status: approval.approved ? 'running' : 'rejected',
          statusText: approval.approved ? '已批准，执行中' : '已拒绝',
          readOnly: approval.readOnly
        })
      },
      onDone: (data) => {
        const reply = findLastReplyEvent(assistantMessage)
        if (!reply && data.message) {
          appendEvent(assistantMessage, {
            id: `${assistantMessage.id}-final-reply`,
            type: 'reply',
            content: data.message,
            label: 'SSH AI'
          })
        }
        streamingMessageId.value = ''
      },
      onError: (error) => {
        appendEvent(assistantMessage, {
          id: `${assistantMessage.id}-error-reply`,
          type: 'reply',
          content: error,
          label: 'SSH AI'
        })
        streamingMessageId.value = ''
        ElMessage.error(error)
      }
    }
  )
}

const runQuickAction = (prompt: string) => {
  void sendTextMessage(prompt)
}

const handleQuickAction = (key: string) => {
  const prompt = quickActionPrompts.get(key)
  if (!prompt) return
  runQuickAction(prompt)
}

const resolveApproval = async (approvalId: string, approved: boolean) => {
  await postApproval(approvalId, approved)
}

const stopCurrentRun = async () => {
  const runId = currentRunId.value
  if (runId) {
    try {
      await window.api?.agentCancelRun?.(runId)
    } catch {
      // 停止按钮优先恢复本地交互，取消请求失败时由事件流或超时自然收口。
    }
  }
  streamingMessageId.value = ''
  stopGeneration()
}

const clearMessages = () => {
  messages.value = []
  approvals.value = []
  streamingMessageId.value = ''
  streamingChunkCount.value = 0
}

const handleRerunTerminal = (segment: any) => {
  const command = String(segment.command || segment.arguments?.command || '').trim()
  if (!command) return
  runQuickAction(`请重新执行远端命令并解释结果：${command}`)
}

const handleDiagnoseTerminal = (segment: any) => {
  const command = String(segment.command || segment.arguments?.command || '').trim()
  if (!command) return
  runQuickAction(`请分析这条远端命令的错误原因并给出修复建议：${command}`)
}

const handleDeleteMessage = (message: ChatMessage) => {
  messages.value = messages.value.filter((item) => item.id !== message.id)
}

const handleRegenerateMessage = (message: ChatMessage) => {
  const index = messages.value.findIndex((item) => item.id === message.id)
  if (index <= 0) return
  const previous = messages.value[index - 1]
  if (previous?.role !== 'user' || !previous.content) return
  messages.value.splice(index - 1)
  void sendTextMessage(previous.content)
}

const handleMessageAction = (action: MessageActionType, message: ChatMessage) => {
  if (action === 'delete') {
    handleDeleteMessage(message)
    return
  }
  if (action === 'regenerate' || action === 'retryFailed') {
    handleRegenerateMessage(message)
  }
}

</script>

<style scoped lang="scss">
.assistant-panel {
  grid-area: assistant;
  display: flex;
  min-height: 0;
  flex-direction: column;
}

.assistant-tabs {
  display: flex;
  align-items: center;
  height: 2rem;
  flex-shrink: 0;
  padding: 0;
  background: var(--toolbar-2);
  border-bottom: 1px solid var(--border-default);
}

.assistant-tab {
  height: 2rem;
  padding: 0 0.875rem;
  font-size: 0.75rem;
  color: var(--text-secondary);
  cursor: pointer;
  background: transparent;
  border: none;
  border-right: 1px solid var(--border-subtle);
  border-bottom: 2px solid transparent;

  &.active {
    color: var(--text-primary);
    background: var(--toolbar-4);
    border-bottom-color: var(--accent-primary);
  }

  &:disabled {
    cursor: default;
    opacity: 0.72;
  }
}

.panel-icon-btn {
  margin-right: 0.5rem;
  margin-left: auto;
}

.assistant-body {
  flex: 1 1 auto;
  min-height: 0;
  background: color-mix(in srgb, var(--el-bg-color) 96%, var(--el-fill-color-extra-light));
}

.assistant-empty {
  display: grid;
  grid-template-columns: 2rem minmax(0, 1fr);
  gap: 0.75rem;
  width: min(34rem, calc(100% - 1.5rem));
  padding: 0.875rem;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 70%, transparent);
  border-radius: 0.5rem;
  background: color-mix(in srgb, var(--el-bg-color) 88%, transparent);
}

.empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  border-radius: 0.5rem;
}

.empty-content {
  min-width: 0;

  strong {
    display: block;
    margin-bottom: 0.25rem;
    color: var(--el-text-color-primary);
    font-size: 0.8125rem;
  }

  p,
  span {
    display: block;
    margin: 0;
    color: var(--el-text-color-secondary);
    font-size: 0.75rem;
    line-height: 1.55;
  }

  span {
    margin-top: 0.25rem;
    color: var(--el-text-color-placeholder);
  }
}

:deep(.ai-message-list.compact .messages-inner) {
  padding: 0.75rem 0.875rem 0.875rem;
}

:deep(.ai-message-list.compact .message-item) {
  margin-bottom: 0.875rem;
}

:deep(.ai-message-list.compact .message-item .message-content) {
  max-width: min(87%, calc(100% - 2.25rem));
}

:deep(.ai-message-list.compact .message-item.assistant .message-content) {
  min-width: min(22rem, 100%);
}

:deep(.ai-message-list.compact .message-item.user .message-content) {
  max-width: min(46rem, calc(100% - 2.25rem));
}

:deep(.ai-message-list.compact .message-item .message-content .message-bubble) {
  padding: 0.625rem 0.75rem;
}

:deep(.ai-message-list .message-actions) {
  display: none;
}

:deep(.ai-approval-panel.compact) {
  flex-shrink: 0;
  padding: 0.5rem;
  margin: 0;
  background: var(--toolbar-2);
}

:deep(.ai-approval-panel.compact .ai-approval-card) {
  width: 100%;
  border-radius: 0.5rem;
  box-shadow: none;
}

.assistant-composer {
  flex-shrink: 0;
}

.ssh-permission-state {
  justify-self: end;
  min-width: 1.75rem;
  padding: 0 0.375rem;
  color: var(--el-text-color-placeholder);
  font-size: 0.75rem;
  font-weight: 650;
  line-height: 1.375rem;
  text-align: center;
  background: var(--el-fill-color-lighter);
  border-radius: 999px;
}

.ssh-permission-state.active {
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

:deep(.assistant-composer.ai-input-wrapper.compact) {
  padding: 0.5rem;
  background: transparent;
}

:deep(.assistant-composer.ai-input-wrapper .ai-input-container) {
  border-radius: 0.625rem;
  box-shadow: none;
}

:deep(.assistant-composer.ai-input-wrapper .input-main) {
  padding: 0.25rem 0.625rem 0;
}

:deep(.assistant-composer.ai-input-wrapper .input-main .el-textarea__inner) {
  font-size: 0.75rem;
  line-height: 1.45;
}

:deep(.assistant-composer.ai-input-wrapper .input-append) {
  padding: 0 0.625rem 0.5rem;
}
</style>
