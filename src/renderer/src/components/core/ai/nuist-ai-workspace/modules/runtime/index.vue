<template>
  <div
    ref="chatRootRef"
    class="nuist-ai-runtime"
    :class="{
      'is-window': isWindowMode,
      'is-panel': isPanelMode
    }"
  >
    <template v-if="isPanelMode">
      <div
        class="resize-handle"
        :class="{ hovering: isHovering }"
        @mouseenter="isHovering = true"
        @mouseleave="isHovering = false"
        @mousedown="startResize"
      />

      <Teleport to="body">
        <div v-if="isDragging" class="resize-overlay" />
        <div v-if="isDragging" ref="ghostRef" class="resize-ghost-area" />
      </Teleport>

      <AiWorkspaceHeader
        :conversations="conversations"
        :current-conv-id="currentConvId"
        :selected-text="activeSelectedText"
        @update:current-conv-id="handleSelectConversation"
        @delete-conversation="handleDeleteConversation"
        @rename-conversation="handleRenameConversation"
        @export-conversation="handleExportConversation"
        @new-conversation="handleNewConversation"
        @settings="showSettingsDialog = true"
        @close="handleClose"
      />
    </template>

    <div class="nuist-ai-runtime-workspace">
      <ChatSidebar
        v-if="isWindowMode"
        :conversations="conversations"
        :active-id="currentConvId"
        @new="handleNewConversation"
        @select="handleSelectConversation"
        @delete="handleDeleteConversation"
        @delete-project="handleDeleteProject"
        @rename="handleRenameConversation"
        @export="handleExportConversation"
        @settings="showSettingsDialog = true"
      />

      <div ref="chatMainRef" class="nuist-ai-runtime-content">
        <AiMessageList
          :messages="messages"
          :streaming-id="streamingId"
          :streaming-chunk-count="streamingChunkCount"
          :stream-health="streamHealth"
          :loading="messagesLoading"
          :conversation-title="conversationTitle"
          :focus-message-id="focusMessageId"
          :context-type="props.contextType"
          :compact="isPanelMode"
          :custom-id="isPanelMode ? 'assistant' : 'chat'"
          @regenerate="handleRegenerate"
          @delete="handleDeleteMessage"
          @compact-from="handleCompactFrom"
          @compact-upto="handleCompactUpto"
          @rerun-terminal="handleRerunTerminal"
          @diagnose-terminal="handleDiagnoseTerminal"
          @message-action="handleMessageAction"
          @recover-stream="handleRecoverStream"
          @stop-stream="stopGeneration"
        >
          <template v-if="isWindowMode" #empty>
            <ChatWelcome @select="handleSelectSuggestion" />
          </template>
        </AiMessageList>

        <div v-if="isWindowMode && showSideFloatingStack" class="ai-side-floating-stack">
          <TodoPanel :todos="latestTodos" />
          <ContextUsagePanel :debug="localAgentDebug" :messages="messages">
            <template #wallet>
              <ProviderBalanceWallet />
            </template>
          </ContextUsagePanel>
        </div>

        <div ref="inputDockRef" class="nuist-ai-runtime-input-dock">
          <AiApprovalPanel
            :approvals="pendingToolApprovals"
            :compact="isPanelMode"
            @resolve-approval="handleResolveApproval"
          />
          <AiAskPanel
            :asks="pendingToolAsks"
            :compact="isPanelMode"
            @resolve-ask="handleResolveAsk"
          />
          <MarkdownAiResultPanel
            v-if="activeMarkdownAiResult"
            :action="activeMarkdownAiResult.action"
            :result="activeMarkdownAiResult.resultText"
            :compact="isPanelMode"
            :regenerating="markdownAiRegenerating"
            @apply="handleApplyMarkdownAiResult"
            @regenerate="handleRegenerateMarkdownAiResult"
            @cancel="activeMarkdownAiResult = null"
          />
          <AiInput
            ref="inputRef"
            :disabled="isGenerating"
            :show-stop="isGenerating"
            :compact="isPanelMode"
            :context-type="props.contextType"
            :runtime-policy="currentInputRuntimePolicy"
            :context-usage="localAgentDebug"
            :show-workspace-selector="showWorkspaceSelector"
            @send="handleSend"
            @stop="stopGeneration"
            @workspace-change="handleWorkspaceChange"
          >
            <template #prepend>
              <AiWorkspaceQuickActions :actions="quickActions" @action="handleQuickAction" />
              <AttachmentPreview
                v-if="isWindowMode"
                :files="attachments"
                @remove="removeAttachment"
              />
            </template>
          </AiInput>
        </div>
      </div>
    </div>

    <RenameDialog
      v-model:visible="renameDialogVisible"
      :title="renamingConv?.title"
      @confirm="handleConfirmRename"
    />

    <AiSettingsDialog v-model:visible="showSettingsDialog" :context-type="props.contextType" />
  </div>
</template>

<script setup lang="ts">
import { setCustomComponents, MarkdownCodeBlockNode } from 'markstream-vue'
import ChatSidebar from '../workspace/ChatSidebar.vue'
import ChatWelcome from '../workspace/ChatWelcome.vue'
import AiWorkspaceHeader from '../workspace/AiWorkspaceHeader.vue'
import AttachmentPreview from '../composer/AiAttachmentPreview.vue'
import AiMessageList from '../message/AiMessageList.vue'
import AiInput from '../composer/AiComposer.vue'
import AiApprovalPanel from '../tools/AiApprovalPanel.vue'
import AiAskPanel from '../tools/AiAskPanel.vue'
import MarkdownAiResultPanel from '../tools/MarkdownAiResultPanel.vue'
import AiSettingsDialog from '../settings/AiSettingsDialog.vue'
import RenameDialog from '../workspace/RenameDialog.vue'
import TodoPanel from '../todo/TodoPanel.vue'
import ContextUsagePanel from '../debug/ContextUsagePanel.vue'
import ProviderBalanceWallet from '../debug/ProviderBalanceWallet.vue'
import AiWorkspaceQuickActions from '../workspace/AiWorkspaceQuickActions.vue'
import CitationRef from '../message/CitationRef.vue'
import AiMarkdownHardBreak from '../message/markdown/AiMarkdownHardBreak.vue'
import { useChat } from '../../composables/core/useChat'
import { useChatInputDock } from '../../composables/interaction/useChatInputDock'
import { useAiWorkspaceResize } from '../../composables/interaction/useAiWorkspaceResize'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import mittBus from '@/utils/sys/mittBus'
import { exportAiConversationMarkdown } from '../../composables/features/export-conversation'
import {
  DEFAULT_AI_QUICK_ACTIONS,
  getAiQuickActionPrompt,
  type AiQuickActionItem
} from '../../constants/quick-actions'
import type {
  MarkdownAiAction,
  MarkdownAiApplyMode,
  MarkdownAiApplyPayload,
  MarkdownSelectionPayload
} from '@/types/markdown-ai'
import type { WatchStopHandle } from 'vue'
import type {
  AiDebugActionPayload,
  AiDebugAgentDebug,
  AiDebugSaveDebug,
  AiDebugSnapshot
} from '../../types/debug'
import type { AiRuntimePolicy } from '../../types'
import '../../styles/index.scss'

setCustomComponents('chat', {
  code_block: MarkdownCodeBlockNode,
  hardbreak: AiMarkdownHardBreak,
  'citation-ref': CitationRef
})

setCustomComponents('assistant', {
  code_block: MarkdownCodeBlockNode,
  hardbreak: AiMarkdownHardBreak,
  'citation-ref': CitationRef
})

defineOptions({ name: 'NuistAiRuntime' })

interface Props {
  mode?: 'window' | 'panel'
  contextType?: 'global' | 'pdf' | 'markdown' | 'latex' | 'ssh'
  contextId?: string
  contextTitle?: string
  selectedText?: string
  runtimePolicy?: AiRuntimePolicy
  quickActions?: AiQuickActionItem[]
  defaultWidth?: number
  initialConvId?: string
  initialMessageId?: string
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'window',
  contextType: 'global',
  contextId: '',
  contextTitle: '',
  selectedText: '',
  runtimePolicy: undefined,
  quickActions: undefined,
  defaultWidth: 320,
  initialConvId: '',
  initialMessageId: ''
})

const emit = defineEmits<{
  close: []
  'insert-text': [text: string]
  'apply-markdown-ai-result': [payload: MarkdownAiApplyPayload]
  resize: [delta: number]
}>()

const isWindowMode = computed(() => props.mode !== 'panel')
const isPanelMode = computed(() => props.mode === 'panel')

interface AttachmentFile {
  name: string
  type: string
  url: string
}

const {
  conversations,
  currentConvId,
  messages,
  latestTodos,
  localSavedMessages,
  localAgentEvents,
  localAgentDebug,
  localSaveDebug,
  pendingToolAsks,
  pendingToolApprovals,
  streamingId,
  streamingChunkCount,
  streamHealth,
  isGenerating,
  messagesLoading,
  loadConversations,
  selectConversation,
  createConversation,
  startNewConversation,
  deleteConversation,
  deleteProjectConversations,
  renameConversation,
  updateConversationProject,
  sendMessage,
  stopGeneration,
  resolveToolApproval,
  resolveToolAsk,
  regenerateMessage,
  deleteMessage,
  refreshLocalSavedMessages,
  recoverStreamingRun,
  hydrateRunTrace,
  cleanupCurrentEmptyConversation,
  getEffectiveRuntimePolicy
} = useChat(props.contextType, props.contextId, props.initialConvId, {
  contextTitle: () => props.contextTitle,
  selectedText: () => props.selectedText,
  runtimePolicy: () => props.runtimePolicy
})

const chatMainRef = ref<HTMLElement | null>(null)
const chatRootRef = ref<HTMLElement | null>(null)
const inputDockRef = ref<HTMLElement | null>(null)
const inputRef = ref()
const ghostRef = ref<HTMLElement | null>(null)
const attachments = ref<AttachmentFile[]>([])
const aiSettings = useAiSettingsStore()
const focusMessageId = ref(props.initialMessageId)
const { observeInputDock, cleanupInputDock } = useChatInputDock(chatMainRef, inputDockRef)

const renameDialogVisible = ref(false)
const showSettingsDialog = ref(false)
const renamingConv = ref<any>(null)
const selectedText = ref('')
const activeMarkdownAiPayload = ref<MarkdownSelectionPayload | null>(null)
const activeMarkdownAiResult = ref<(MarkdownSelectionPayload & { resultText: string }) | null>(null)
const markdownAiRegenerating = ref(false)

const { isDragging, isHovering, startResize, cleanupResize } = useAiWorkspaceResize(
  chatRootRef,
  ghostRef,
  (delta) => emit('resize', delta)
)

const activeSelectedText = computed(() => props.selectedText || selectedText.value)
const quickActions = computed(() => props.quickActions || DEFAULT_AI_QUICK_ACTIONS)

const conversationTitle = computed(() => {
  const conv = conversations.value.find((c) => c.id === currentConvId.value)
  return conv?.title || ''
})

const currentConversation = computed(() =>
  conversations.value.find((c) => c.id === currentConvId.value)
)

const currentInputRuntimePolicy = computed(() =>
  getEffectiveRuntimePolicy(currentConversation.value || null)
)

const showWorkspaceSelector = computed(() => {
  if (!isWindowMode.value) return false
  if (!currentConvId.value) {
    return currentInputRuntimePolicy.value.executionMode === 'agent'
  }
  return (
    currentInputRuntimePolicy.value.executionMode === 'agent' &&
    !String(currentConversation.value?.workspace || '').trim()
  )
})

const showSideFloatingStack = computed(() => {
  return messages.value.length > 0 || latestTodos.value.length > 0 || isGenerating.value
})

const handleQuickAction = async (key: string) => {
  const prompt = getAiQuickActionPrompt(key)
  if (activeSelectedText.value) {
    await sendMessage(prompt, {
      enableThinking: true,
      selectedText: activeSelectedText.value,
      action: key
    })
  } else {
    inputRef.value?.setText(prompt)
  }
}

const handleSelectSuggestion = (text: string) => {
  inputRef.value?.setText(text)
}

const handleNewConversation = async (payload?: { workspace?: string }) => {
  const workspace = String(payload?.workspace || '').trim()
  if (workspace) {
    aiSettings.setAgentWorkspace(workspace)
    aiSettings.addAgentWorkspaceHistory(workspace)
    aiSettings.setExecutionMode('agent')
    await createConversation({ mode: 'project', workspace })
    return
  }
  aiSettings.setAgentWorkspace('')
  aiSettings.setExecutionMode('chat')
  await startNewConversation()
}

const handleWorkspaceChange = async (workspace: string) => {
  const value = String(workspace || '').trim()
  if (!value) return
  aiSettings.setAgentWorkspace(value)
  aiSettings.addAgentWorkspaceHistory(value)
  if (!currentConvId.value) {
    return
  }
  await updateConversationProject(currentConvId.value, value)
}

const handleSelectConversation = async (convId: string) => {
  await selectConversation(convId)
}

const openConversationFromParams = async (params: { convId?: string; messageId?: string }) => {
  if (params.convId) {
    await selectConversation(params.convId)
  }
  focusMessageId.value = ''
  await nextTick()
  focusMessageId.value = params.messageId || ''
}

const handleDeleteConversation = async (convId: string) => {
  await deleteConversation(convId)
}

const handleDeleteProject = async (payload: { workspace: string; conversationIds: string[] }) => {
  const success = await deleteProjectConversations(payload.workspace)
  if (!success) {
    ElMessage.error('项目删除失败')
    return
  }
  aiSettings.removeAgentWorkspaceHistory(payload.workspace)
  ElMessage.success('项目已删除')
}

const handleRenameConversation = async (convId: string, title?: string) => {
  if (title) {
    await renameConversation(convId, title)
    return
  }
  renamingConv.value = conversations.value.find((c) => c.id === convId)
  renameDialogVisible.value = true
}

const handleConfirmRename = async (title: string) => {
  if (renamingConv.value) {
    await renameConversation(renamingConv.value.id, title)
    renamingConv.value = null
  }
}

const handleExportConversation = async (convId: string) => {
  const conversation = conversations.value.find((item) => item.id === convId)
  if (!conversation) return
  try {
    await exportAiConversationMarkdown({
      conversation,
      contextType: props.contextType,
      contextTitle: props.contextTitle
    })
    window.api?.openDownloadWindow()
    ElMessage.success('已导出 Markdown')
  } catch (error) {
    console.error('导出会话失败:', error)
    ElMessage.error('导出失败')
  }
}

const handleSend = async (text: string) => {
  await sendMessage(text, {
    enableThinking: true,
    selectedText: activeSelectedText.value
  })
}

const MARKDOWN_ACTION_PROMPTS: Record<MarkdownAiAction, string> = {
  expand:
    '请扩写选中内容，保持原意和 Markdown 结构，补充必要细节，让表达更完整。只输出扩写后的正文，不要添加说明或标题。',
  continue:
    '请从选中内容之后自然续写，保持原文语气、主题和 Markdown 风格。只输出续写内容，不要重复原文，不要添加说明或标题。',
  polish:
    '请润色选中内容，使表达更清晰、自然、正式，保留原意和 Markdown 结构。只输出润色后的正文，不要添加说明或标题。',
  explain:
    '请用中文解释选中内容，说明核心含义、关键概念和上下文关系。只输出解释内容，不要添加说明或标题。'
}

const getMarkdownApplyMode = (action: MarkdownAiAction): MarkdownAiApplyMode => {
  return action === 'expand' || action === 'polish' ? 'replace' : 'insertAfter'
}

const getAssistantMessageText = (message: any): string => {
  const content = String(message?.content || '').trim()
  if (content) return content

  const events = Array.isArray(message?.events) ? message.events : []
  const eventContent = events
    .filter((event: any) => event?.type === 'reply')
    .map((event: any) => String(event?.content || ''))
    .join('')
    .trim()
  if (eventContent) return eventContent

  const segments = Array.isArray(message?.segments) ? message.segments : []
  return segments
    .filter((segment: any) => segment?.type === 'answer')
    .map((segment: any) => String(segment?.content || ''))
    .join('')
    .trim()
}

const getLatestAssistantText = (knownAssistantIds: Set<string>): string => {
  const message = [...messages.value]
    .reverse()
    .find(
      (item) =>
        item?.role === 'assistant' &&
        (!knownAssistantIds.size || !knownAssistantIds.has(String(item.id || '')))
    )
  return getAssistantMessageText(message)
}

const sendMarkdownSelectionAction = async (payload: MarkdownSelectionPayload) => {
  if (!payload.selectedText.trim()) return
  if (isGenerating.value) {
    ElMessage.warning('当前回复还在生成中，请稍后再试')
    return
  }

  activeMarkdownAiPayload.value = payload
  activeMarkdownAiResult.value = null
  selectedText.value = payload.selectedText
  markdownAiRegenerating.value = true

  let resultText = ''
  const knownAssistantIds = new Set(
    messages.value
      .filter((message) => message?.role === 'assistant')
      .map((message) => String(message.id || ''))
  )
  try {
    await sendMessage(MARKDOWN_ACTION_PROMPTS[payload.action], {
      enableThinking: true,
      selectedText: payload.selectedText,
      action: `markdown-${payload.action}`,
      onChunk: (chunk) => {
        resultText += chunk
      }
    })

    const text = resultText.trim() || getLatestAssistantText(knownAssistantIds)
    if (!text) {
      ElMessage.warning('本轮没有生成可写回的内容')
      return
    }
    activeMarkdownAiResult.value = {
      ...payload,
      resultText: text
    }
  } finally {
    markdownAiRegenerating.value = false
  }
}

const handleApplyMarkdownAiResult = () => {
  const result = activeMarkdownAiResult.value
  if (!result) return
  emit('apply-markdown-ai-result', {
    ...result,
    applyMode: getMarkdownApplyMode(result.action)
  })
  activeMarkdownAiResult.value = null
}

const handleRegenerateMarkdownAiResult = async () => {
  const payload = activeMarkdownAiPayload.value || activeMarkdownAiResult.value
  if (!payload) return
  await sendMarkdownSelectionAction(payload)
}

const handleRegenerate = async (msg: any) => {
  await regenerateMessage(msg)
}

const handleDeleteMessage = async (msg: any) => {
  await deleteMessage(msg)
}

const getMessageText = (message: any): string => {
  const content = String(message?.content || '').trim()
  if (content) return content

  const events = Array.isArray(message?.events) ? message.events : []
  const eventText = events
    .filter((event: any) => event?.type === 'reply')
    .map((event: any) => String(event?.content || ''))
    .join('')
    .trim()
  if (eventText) return eventText

  const segments = Array.isArray(message?.segments) ? message.segments : []
  return segments
    .filter((segment: any) => segment?.type === 'answer')
    .map((segment: any) => String(segment?.content || ''))
    .join('')
    .trim()
}

const insertMessageTextToEditor = (message: any, mode: 'plain' | 'after' = 'plain') => {
  const text = getMessageText(message)
  if (!text) {
    ElMessage.warning('没有可插入的内容')
    return
  }
  emit('insert-text', mode === 'after' ? `\n\n${text}` : text)
}

const handleMessageAction = async (action: string, message: any) => {
  const text = getMessageText(message)
  switch (action) {
    case 'continue':
      await sendMessage('请基于上一轮结果继续推进。', { enableThinking: true })
      break
    case 'retryFailed':
      await sendMessage('请只重试上一轮中失败的步骤，并说明你将如何避免重复失败。', {
        enableThinking: true
      })
      break
    case 'viewTrace':
      if (message?.id) {
        await hydrateRunTrace(message.id)
        ElMessage.success('已刷新该轮运行轨迹')
      }
      break
    case 'addToNote':
      if (!text) {
        ElMessage.warning('没有可加入笔记的内容')
        return
      }
      await navigator.clipboard?.writeText(text)
      ElMessage.success('已复制，可粘贴到笔记')
      break
    case 'insertToEditor':
    case 'replaceSelection':
      insertMessageTextToEditor(message)
      break
    case 'insertAfterSelection':
      insertMessageTextToEditor(message, 'after')
      break
    case 'previewDiff':
      await sendMessage('请基于上一轮内容生成可审阅的修改 diff，不要直接应用。', {
        enableThinking: true
      })
      break
    case 'compileCheck':
      await sendMessage('请检查当前 LaTeX 项目的编译问题，并给出可执行的修复建议。', {
        enableThinking: true
      })
      break
    case 'quote':
      inputRef.value?.setText(`请基于这段内容继续分析：\n\n${text}`)
      break
    case 'editResend':
      inputRef.value?.setText(text)
      break
  }
}

const getMessageTurn = (msg: any) => {
  const index = messages.value.findIndex((item) => item.id === msg?.id)
  if (index < 0) return 0
  return messages.value.slice(0, index + 1).filter((item) => item.role === 'user').length
}

const sendCompactCommand = async (msg: any, scope: 'from' | 'upto') => {
  const turn = getMessageTurn(msg)
  if (!turn) {
    ElMessage.warning('未找到可压缩的用户回合')
    return
  }
  const label = scope === 'from' ? '从此处压缩' : '压缩到此处'
  await sendMessage(`/compact ${scope} ${turn}`, { enableThinking: true })
  ElMessage.success(`${label}请求已发送`)
}

const handleCompactFrom = async (msg: any) => {
  await sendCompactCommand(msg, 'from')
}

const handleCompactUpto = async (msg: any) => {
  await sendCompactCommand(msg, 'upto')
}

const handleResolveApproval = async (approvalId: string, approved: boolean, remember = false) => {
  await resolveToolApproval(approvalId, approved, remember)
}

const handleResolveAsk = async (
  askId: string,
  answers: Array<{ questionId: string; selected: string[] }>
) => {
  await resolveToolAsk(askId, answers)
}

const handleRecoverStream = async () => {
  await recoverStreamingRun(true)
}

const handleRerunTerminal = async (segment: any) => {
  const command = String(segment?.command || '').trim()
  if (!command) return
  const workdir = String(segment?.workdir || '').trim()
  await sendMessage(`重新执行这个命令：${command}${workdir ? `\n工作目录：${workdir}` : ''}`, {
    enableThinking: true
  })
}

const getTerminalStreams = (segment: any) => {
  const rawOutput = String(segment?.output || segment?.stdout || '').trim()
  const rawStderr = String(segment?.stderr || '').trim()
  if (!rawStderr && rawOutput) {
    try {
      const parsed = JSON.parse(rawOutput)
      if (parsed && typeof parsed === 'object' && ('stdout' in parsed || 'stderr' in parsed)) {
        return {
          stdout: String(parsed.stdout || '').trim(),
          stderr: String(parsed.stderr || parsed.error || '').trim()
        }
      }
    } catch {}
  }

  return {
    stdout: rawOutput,
    stderr: rawStderr
  }
}

async function handleDiagnoseTerminal(segment: any) {
  const command = String(segment?.command || '').trim()
  if (!command) return
  const workdir = String(segment?.workdir || '').trim()
  const exitCode = segment?.exitCode ?? '未知'
  const { stdout, stderr } = getTerminalStreams(segment)

  await sendMessage(
    [
      '请分析这个终端命令为什么失败，并给出修复建议。',
      '',
      `命令：${command}`,
      workdir ? `工作目录：${workdir}` : '',
      `退出码：${exitCode}`,
      stdout ? `stdout：\n${stdout}` : '',
      stderr ? `stderr：\n${stderr}` : ''
    ]
      .filter(Boolean)
      .join('\n'),
    { enableThinking: true }
  )
}

const handleTraceAction = async (payload: { prompt: string }) => {
  const prompt = String(payload?.prompt || '').trim()
  if (!prompt) return
  await sendMessage(prompt, { enableThinking: true })
}

const isAiDebugWindowOpen = ref(false)
let publishDebugSnapshotStop: WatchStopHandle | null = null
let publishDebugSnapshotTimer: number | null = null

const cloneDebugSnapshotValue = <T,>(value: T): T => {
  const raw = toRaw(value)
  try {
    return JSON.parse(JSON.stringify(raw)) as T
  } catch {
    return raw as T
  }
}

const buildDebugSnapshot = (): AiDebugSnapshot => ({
  currentConvId: currentConvId.value,
  streamingId: streamingId.value,
  conversationTitle: conversationTitle.value,
  messages: cloneDebugSnapshotValue(messages.value),
  localMessages: cloneDebugSnapshotValue(localSavedMessages.value),
  agentEvents: cloneDebugSnapshotValue(localAgentEvents.value),
  agentDebug: cloneDebugSnapshotValue(localAgentDebug) as AiDebugAgentDebug,
  saveDebug: cloneDebugSnapshotValue(localSaveDebug) as AiDebugSaveDebug,
  updatedAt: new Date().toISOString()
})

const publishDebugSnapshotNow = () => {
  if (!isWindowMode.value || !isAiDebugWindowOpen.value) return
  window.api?.publishAiDebugSnapshot?.(buildDebugSnapshot())
}

const scheduleDebugSnapshotPublish = () => {
  if (!isWindowMode.value || !isAiDebugWindowOpen.value) return
  if (publishDebugSnapshotTimer) return
  publishDebugSnapshotTimer = window.setTimeout(() => {
    publishDebugSnapshotTimer = null
    publishDebugSnapshotNow()
  }, 350)
}

const stopDebugSnapshotPublisher = () => {
  publishDebugSnapshotStop?.()
  publishDebugSnapshotStop = null
  if (publishDebugSnapshotTimer) {
    window.clearTimeout(publishDebugSnapshotTimer)
    publishDebugSnapshotTimer = null
  }
}

const startDebugSnapshotPublisher = () => {
  if (!isWindowMode.value || publishDebugSnapshotStop) return
  publishDebugSnapshotStop = watch(
    [
      currentConvId,
      streamingId,
      messages,
      localSavedMessages,
      localAgentEvents,
      latestTodos,
      () => ({ ...toRaw(localAgentDebug) }),
      () => ({ ...toRaw(localSaveDebug) })
    ],
    scheduleDebugSnapshotPublish,
    { deep: true, flush: 'post' }
  )
  scheduleDebugSnapshotPublish()
}

const handleAiDebugWindowState = (visible: boolean) => {
  isAiDebugWindowOpen.value = visible
  if (visible) {
    startDebugSnapshotPublisher()
    publishDebugSnapshotNow()
  } else {
    stopDebugSnapshotPublisher()
  }
}

const handleAiDebugAction = async (action: unknown) => {
  if (!isWindowMode.value || !action || typeof action !== 'object') return
  const payload = action as AiDebugActionPayload
  if (payload.type === 'refresh') {
    await refreshLocalSavedMessages()
    publishDebugSnapshotNow()
    return
  }
  if (payload.type === 'hydrate-run' && payload.messageId) {
    await hydrateRunTrace(payload.messageId)
    publishDebugSnapshotNow()
    return
  }
  if (payload.type === 'retry-tool' || payload.type === 'continue-from-trace') {
    await handleTraceAction({ prompt: payload.prompt || '' })
  }
}

const removeAttachment = (index: number) => {
  attachments.value.splice(index, 1)
}

const handleClose = async () => {
  await cleanupCurrentEmptyConversation()
  emit('close')
}

const handlePdfAiAction = async (payload: { action: string; text: string } | undefined) => {
  if (!payload) return
  if (!currentConvId.value && conversations.value.length > 0) {
    await selectConversation(conversations.value[0].id)
  }
  const prompt = getAiQuickActionPrompt(payload.action)
  if (!prompt) return
  await sendMessage(prompt, {
    enableThinking: true,
    selectedText: payload.text,
    action: payload.action
  })
}

defineExpose({
  cleanupCurrentEmptyConversation,
  sendMarkdownSelectionAction
})

onMounted(() => {
  loadConversations()
  if (isWindowMode.value) {
    observeInputDock()
    window.api?.onAiAssistantOpenParams?.((params) => {
      void openConversationFromParams({
        convId: params.convId,
        messageId: params.messageId
      })
    })
    window.api?.onAiDebugWindowState?.(handleAiDebugWindowState)
    window.api?.onAiDebugAction?.((action) => {
      void handleAiDebugAction(action)
    })
    window.api
      ?.getAiDebugWindowState?.()
      .then(handleAiDebugWindowState)
      .catch(() => {})
  }
  if (isPanelMode.value && props.contextType === 'pdf') {
    mittBus.on('pdf-ai-action', handlePdfAiAction)
  }
})

onUnmounted(() => {
  stopDebugSnapshotPublisher()
  cleanupInputDock()
  cleanupResize()
  if (isPanelMode.value && props.contextType === 'pdf') {
    mittBus.off('pdf-ai-action', handlePdfAiAction)
  }
  if (isWindowMode.value) {
    window.api?.removeAiAssistantOpenParamsListeners?.()
    window.api?.removeAiDebugListeners?.()
  }
})

onErrorCaptured((err) => {
  console.error('[NuistAiRuntime] 渲染错误:', err)
  return false
})
</script>
