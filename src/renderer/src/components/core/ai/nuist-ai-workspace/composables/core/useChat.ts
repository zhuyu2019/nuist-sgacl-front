import { useAiSettingsStore } from '@/store/modules/aiSettings'
import { useUserStore } from '@/store/modules/user'
import { useLocalAgentStream } from '@/hooks/useLocalAgentStream'
import {
  fetchCreateLocalAiConversation,
  fetchDeleteLocalAiConversation,
  fetchLocalAiConversations,
  fetchLocalAiEvents,
  fetchLocalAiMessages,
  fetchSaveLocalAiEvents,
  fetchUpdateLocalAiConversationMeta,
  fetchUpdateLocalAiConversationTitle
} from '@/api/local-ai-chat'
import { fetchSyncTokenConsumption } from '@/api/ai-chat'
import {
  cleanupEmptyLocalAiConversations,
  isEmptyAiConversationEvents,
  isEmptyAiConversationMessages
} from './empty-conversation'
import {
  collectPendingToolApprovals,
  collectPendingToolAsks,
  findToolApprovalMessageId,
  findToolAskMessageId,
  patchToolApprovalInMessages,
  patchToolAskInMessages,
  syncAssistantMessageEvents
} from '../../composables/infra/message-events'
import { isPlaceholderAssistantContent } from '../../composables/infra/assistant-content'
import {
  generateAiConversationTitle,
  isDefaultAiConversationTitle
} from '../../composables/infra/conversation-title'
import { createChatController } from '../infra/create-chat-controller'
import {
  createLocalAiChatEvent,
  projectLocalAiEventsToMessages,
  type LocalAiChatEvent
} from './chat-events'
import { buildContextManagedHistory, buildEstimatedContextSnapshot } from '../infra/context-history'
import { mergeContextSnapshot } from '../infra/run-usage'
import { getMessageTokenUsage } from '../infra/message-usage'
import {
  buildPromptWithSelection,
  normalizeSendOptions,
  resolveMaybe,
  resolveConversationRuntimePolicy,
  resolveRuntimeMetadata,
  resolveRuntimePolicy,
  resolveRuntimeTools,
  type AiChatContextType,
  type AiChatRuntimePolicy,
  type SendMessageOptions,
  type UseChatOptions
} from '../infra/runtime-policy'
import type { TodoPanelItem } from '../features/todo-items'
import {
  buildApprovalRule,
  isApprovalRemembered as isApprovalRememberedInMemory,
  rememberApproval as rememberApprovalInMemory,
  shouldRememberApproval as shouldRememberApprovalInWorkspace
} from '../features/approval-memory'
import {
  LOCAL_TOOL_CATEGORY_MAP,
  LOCAL_TOOL_ICON_MAP,
  isTerminalToolName,
  normalizeExitCode
} from '../infra/tool-metadata'
import { createTracePreview, synthesizeTraceEventsFromSegments } from '../infra/trace-events'
import { getWorkspaceName, normalizeWorkspacePath } from '../infra/workspace-path'

type ToolAskAnswer = {
  questionId: string
  selected: string[]
}

const DEFAULT_AGENT_CONTEXT_WINDOW_TOKENS = 64000

export function useChat(
  contextType: AiChatContextType = 'global',
  contextId?: string,
  initialConvId?: string,
  options: UseChatOptions = {}
) {
  const aiSettings = useAiSettingsStore()
  const userStore = useUserStore()
  const conversations = ref<any[]>([])
  const currentConvId = ref<string>('')
  const messages = ref<any[]>([])
  const latestTodos = ref<TodoPanelItem[]>([])
  const localSavedMessages = ref<any[]>([])
  const localEventLog = ref<LocalAiChatEvent[]>([])
  const localAgentEvents = ref<any[]>([])
  const localAgentDebug = reactive({
    chunkCount: 0,
    chunkChars: 0,
    completedChars: 0,
    lastEventType: '',
    lastCompletedMessage: '',
    historyMessages: 0,
    historyChars: 0,
    historyRounds: 0,
    promptTokens: 0,
    completionTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
    contextUsedTokens: 0,
    contextWindowTokens: 0,
    contextSource: '',
    contextSnapshotStatus: '',
    estimatedContextTokens: 0,
    contextRatio: 0,
    runDurationMs: 0,
    reasoningEffort: ''
  })
  const localSaveDebug = reactive({
    attempt: 0,
    running: false,
    reason: '',
    payloadCount: 0,
    payloadSummary: '',
    resultCount: 0,
    resultSummary: '',
    error: '',
    finishedAt: ''
  })
  const streamingId = ref<string>('')
  const streamingChunkCount = ref(0)
  const messagesLoading = ref(false)
  const streamHealth = reactive({
    status: 'idle' as 'idle' | 'streaming' | 'stalled' | 'recovering' | 'recovered',
    lastActivityAt: 0,
    idleSeconds: 0,
    message: '',
    autoRecovered: false
  })
  let streamSaveTimer: ReturnType<typeof setTimeout> | null = null
  let streamHealthTimer: ReturnType<typeof setInterval> | null = null
  let saveQueue: Promise<void> = Promise.resolve()
  let saveAttemptSeq = 0
  let selectConversationSeq = 0
  let initialConversationSelected = false
  let cleanupQueue: Promise<void> = Promise.resolve()
  const conversationEventCache = new Map<string, LocalAiChatEvent[]>()
  const sessionApprovalMemory = new Set<string>()
  const pendingApprovals = new Map<
    string,
    {
      callId: string
      name: string
      args?: Record<string, any>
      risk?: string
      previewChange?: Record<string, any>
      previewError?: string
      readOnly?: boolean
    }
  >()
  const pendingAsks = new Map<
    string,
    {
      callId: string
      name: string
      questions?: any[]
    }
  >()
  const pendingToolAsks = computed(() => collectPendingToolAsks(messages.value))
  const pendingToolApprovals = computed(() => collectPendingToolApprovals(messages.value))

  const isAgentProcessing = ref(false)

  const {
    sendMessage: streamSendMessage,
    fetchRunEvents,
    stopGeneration,
    isGenerating,
    resolveApproval,
    resolveAsk
  } = useLocalAgentStream()

  const chatController = createChatController({
    messages,
    streamingId,
    localAgentEvents,
    latestTodos,
    localAgentDebug,
    aiSettings
  })

  const findConversation = (conversationId = currentConvId.value) =>
    conversations.value.find((item) => String(item?.id || '') === String(conversationId || ''))

  const getEffectiveRuntimePolicy = (
    conversation?: any,
    draftWorkspace = ''
  ): AiChatRuntimePolicy => {
    return resolveConversationRuntimePolicy({
      contextType,
      runtimePolicy: resolveMaybe(options.runtimePolicy),
      conversation,
      draftWorkspace,
      fallbackExecutionMode: aiSettings.executionMode
    })
  }

  const getRuntimePolicy = (conversation?: any, draftWorkspace = '') => {
    return resolveRuntimePolicy(contextType, getEffectiveRuntimePolicy(conversation, draftWorkspace))
  }

  const getRuntimeTools = (
    ctxSettings: ReturnType<typeof aiSettings.getContextSettings>,
    conversation?: any,
    draftWorkspace = ''
  ) => {
    return resolveRuntimeTools(
      contextType,
      getEffectiveRuntimePolicy(conversation, draftWorkspace),
      ctxSettings
    )
  }

  const getRuntimeMetadata = (
    runtimeSelectedText?: string,
    conversation?: any,
    draftWorkspace = ''
  ) => {
    const runtimePolicy = getEffectiveRuntimePolicy(conversation, draftWorkspace)
    return resolveRuntimeMetadata({
      contextType,
      contextId,
      contextTitle: resolveMaybe(options.contextTitle),
      selectedText: runtimeSelectedText || resolveMaybe(options.selectedText),
      apiBaseUrl:
        import.meta.env.VITE_API_PROXY_URL ||
        import.meta.env.VITE_API_URL ||
        window.location.origin,
      accessToken: userStore.accessToken,
      runtimePolicy,
      metadata: {
        executionMode: runtimePolicy.executionMode,
        ...resolveMaybe(options.metadata)
      }
    })
  }

  const getConversationMeta = (options: { mode?: 'chat' | 'project'; workspace?: string } = {}) => {
    const workspace = normalizeWorkspacePath(options.workspace || '')
    const mode: 'chat' | 'project' = options.mode === 'project' && workspace ? 'project' : 'chat'
    return {
      mode,
      ...(mode === 'project'
        ? {
            workspace,
            workspaceName: getWorkspaceName(workspace)
          }
        : {})
    }
  }

  const syncConversationProjectMeta = async (conversationId: string, workspace: string) => {
    const normalizedWorkspace = normalizeWorkspacePath(workspace)
    if (!conversationId || !normalizedWorkspace) return
    const current = conversations.value.find((item) => item.id === conversationId)
    if (
      normalizeWorkspacePath(String(current?.workspace || '')) === normalizedWorkspace &&
      current?.mode === 'project'
    ) {
      return
    }
    try {
      const next = await fetchUpdateLocalAiConversationMeta(conversationId, {
        mode: 'project',
        workspace: normalizedWorkspace,
        workspaceName: getWorkspaceName(normalizedWorkspace)
      })
      if (next) {
        const index = conversations.value.findIndex((item) => item.id === conversationId)
        if (index >= 0) {
          conversations.value[index] = next
        } else {
          conversations.value = [next, ...conversations.value]
        }
        await refreshConversationList()
      }
    } catch (error) {
      console.error('更新本地 AI 会话项目归属失败:', error)
    }
  }

  const updateConversationProject = async (conversationId: string, workspace: string) => {
    await syncConversationProjectMeta(conversationId, workspace)
  }

  const summarizeLocalEvents = (records: any[]) => {
    return (
      records
        .map((event) => {
          const data = event?.data && typeof event.data === 'object' ? event.data : {}
          const messageId = String((data as any).messageId || (data as any).id || '-')
          return `${event?.type || '-'}:${messageId}`
        })
        .join(' | ') || '-'
    )
  }

  const clonePlain = <T>(value: T): T => {
    try {
      return JSON.parse(JSON.stringify(value)) as T
    } catch {
      return value
    }
  }

  const mergeLocalEventRecords = (...sources: LocalAiChatEvent[][]): LocalAiChatEvent[] => {
    const eventMap = new Map<string, LocalAiChatEvent>()
    for (const records of sources) {
      for (const event of records || []) {
        if (event?.id) eventMap.set(String(event.id), event)
      }
    }
    return Array.from(eventMap.values()).sort((a, b) =>
      String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
    )
  }

  const syncConversationEventCache = (
    conversationId: string,
    records: LocalAiChatEvent[],
    syncCurrent = currentConvId.value === conversationId
  ) => {
    const nextRecords = mergeLocalEventRecords(records)
    conversationEventCache.set(conversationId, nextRecords)
    if (syncCurrent) {
      localEventLog.value = nextRecords
      localSavedMessages.value = nextRecords
    }
    return nextRecords
  }

  const buildLocalEventPayload = (conversationId: string) => {
    const cachedRecords = conversationEventCache.get(conversationId)
    if (cachedRecords) return [...cachedRecords]
    return localEventLog.value.filter((event) => event.conversationId === conversationId)
  }

  const mergeConversationEventRecords = (
    conversationId: string,
    records: LocalAiChatEvent[]
  ): LocalAiChatEvent[] => {
    return mergeLocalEventRecords(records, buildLocalEventPayload(conversationId))
  }

  const hasSameEventIds = (left: LocalAiChatEvent[], right: LocalAiChatEvent[]) => {
    if (left.length !== right.length) return false
    const rightIds = new Set(right.map((event) => String(event.id || '')))
    return left.every((event) => rightIds.has(String(event.id || '')))
  }

  const isLatestConversationSelection = (seq: number, conversationId: string) =>
    selectConversationSeq === seq && currentConvId.value === conversationId

  const appendConversationEvent = async (
    conversationId: string,
    type: string,
    data: Record<string, any> = {},
    options: { awaitPersist?: boolean; refreshList?: boolean; deferPersist?: boolean } = {}
  ) => {
    if (!conversationId) return null
    const event = createLocalAiChatEvent(conversationId, type, clonePlain(data))
    syncConversationEventCache(conversationId, [...buildLocalEventPayload(conversationId), event])

    if (options.deferPersist) {
      scheduleSaveConversationLocal(conversationId)
      if (options.refreshList) {
        void refreshConversationList()
      }
      return event
    }

    if (streamSaveTimer) {
      clearTimeout(streamSaveTimer)
      streamSaveTimer = null
    }
    const persist = saveConversationLocal(conversationId, `event:${type}`, {
      refreshList: options.refreshList ?? false,
      payload: buildLocalEventPayload(conversationId)
    })
    if (options.awaitPersist) {
      await persist
    }
    return event
  }

  const shouldAutoRenameConversation = (conversationId: string) => {
    const conversation = conversations.value.find((item) => item.id === conversationId)
    const title = String(conversation?.title || '').trim()
    return isDefaultAiConversationTitle(title)
  }

  const getConversationMessageCount = (conversationId: string) => {
    return messages.value.filter(
      (message) =>
        message.conversationId === conversationId &&
        (message.role === 'user' || message.role === 'assistant')
    ).length
  }

  const refreshConversationList = async () => {
    try {
      const res = await fetchLocalAiConversations({
        contextType,
        contextId,
        sortOrder: aiSettings.sortOrder
      })
      conversations.value = res.records || []
    } catch (error) {
      console.error('获取会话列表失败:', error)
    }
  }

  const cleanupEmptyConversations = async (protectedIds: string[] = []) => {
    const runCleanup = async () => {
      if (isGenerating.value || streamingId.value) return
      const res = await fetchLocalAiConversations({
        contextType,
        contextId,
        sortOrder: aiSettings.sortOrder
      })
      await cleanupEmptyLocalAiConversations(res.records || [], { protectedIds })
    }

    cleanupQueue = cleanupQueue.then(runCleanup, runCleanup)
    await cleanupQueue
  }

  const cleanupCurrentEmptyConversation = async () => {
    const conversationId = currentConvId.value
    if (!conversationId || isGenerating.value || streamingId.value) return false
    if (!isEmptyAiConversationMessages(messages.value)) return false
    if (!isEmptyAiConversationEvents(buildLocalEventPayload(conversationId))) return false

    try {
      const eventRes = await fetchLocalAiEvents(conversationId)
      if (!isEmptyAiConversationEvents(eventRes.records || [])) return false

      const messageRes = await fetchLocalAiMessages(conversationId)
      if (!isEmptyAiConversationMessages(messageRes.records || [])) return false
    } catch (error) {
      console.error('妫€鏌ュ綋鍓?AI 浼氳瘽鏄惁涓虹┖澶辫触:', error)
      return false
    }

    if (currentConvId.value !== conversationId) return false
    await fetchDeleteLocalAiConversation(conversationId)
    conversationEventCache.delete(conversationId)
    conversations.value = conversations.value.filter((item) => item.id !== conversationId)
    if (currentConvId.value === conversationId) {
      currentConvId.value = ''
      messages.value = []
      latestTodos.value = []
      localEventLog.value = []
      localSavedMessages.value = []
    }
    await refreshConversationList()
    return true
  }

  const loadConversations = async (skipCleanup = false) => {
    if (!skipCleanup) {
      await cleanupEmptyConversations(currentConvId.value ? [currentConvId.value] : [])
    }
    await refreshConversationList()
    try {
      if (
        !initialConversationSelected &&
        !currentConvId.value &&
        initialConvId &&
        conversations.value.some((c: any) => c.id === initialConvId)
      ) {
        initialConversationSelected = true
        await selectConversation(initialConvId)
      }
    } catch (error) {
      console.error('加载初始会话失败:', error)
    }
  }

  watch(
    () => useAiSettingsStore().sortOrder,
    () => {
      loadConversations()
    }
  )

  const selectConversation = async (convId: string) => {
    const selectSeq = ++selectConversationSeq
    if (convId !== currentConvId.value) {
      await cleanupCurrentEmptyConversation()
      if (selectConversationSeq !== selectSeq && currentConvId.value) return
    }
    currentConvId.value = convId
    messages.value = []
    latestTodos.value = []
    localAgentEvents.value = []
    messagesLoading.value = true
    try {
      const eventRes = await fetchLocalAiEvents(convId)
      if (!isLatestConversationSelection(selectSeq, convId)) return
      const eventRecords = (eventRes.records || []) as LocalAiChatEvent[]
      const currentEventRecords = syncConversationEventCache(convId, eventRecords)
      if (currentEventRecords.length) {
        const projected = projectLocalAiEventsToMessages(currentEventRecords, {
          reasoningEffort: aiSettings.reasoningEffort
        })
        if (!isLatestConversationSelection(selectSeq, convId)) return
        if (projected.messages.length) {
          messages.value = projected.messages
          latestTodos.value = projected.latestTodos
          localAgentEvents.value = projected.latestAgentEvents
          chatController.dispatch({ type: 'trace.sync' })
          void hydrateLatestRunTrace()
          void syncPendingLocalAgentTokenStats()
          return
        }
        console.warn(
          'Local AI events exist but projected no messages; fallback to legacy messages.'
        )
      }

      const res = await fetchLocalAiMessages(convId)
      if (!isLatestConversationSelection(selectSeq, convId)) return
      const grouped: any[] = []
      let currentGroup: any = null
      const records: any[] = (res as any).records || []
      localSavedMessages.value = records
      for (const m of records) {
        if (m.role === 'user') {
          currentGroup = null
          grouped.push({
            ...m,
            conversationId: m.conversationId || convId,
            segments: [],
            events: []
          })
          continue
        }
        if (m.parentId) continue // 子 Agent 消息由父消息的 agent segment 渲染
        if (m.role === 'assistant') {
          if (!currentGroup) {
            currentGroup = {
              ...m,
              id: m.id,
              conversationId: m.conversationId || convId,
              role: 'assistant',
              content: '',
              createdAt: m.createdAt,
              segments: Array.isArray(m.segments) ? [...m.segments] : [],
              events: Array.isArray(m.events) ? [...m.events] : [],
              runId: m.runId,
              runMeta: m.runMeta,
              usage: m.usage
            }
            grouped.push(currentGroup)
          }
          if (Array.isArray(m.segments) && m.segments.length) {
            currentGroup.segments = [...m.segments]
          }
          if (Array.isArray(m.agentEvents)) currentGroup.agentEvents = [...m.agentEvents]
          if (m.runTrace) currentGroup.runTrace = m.runTrace
          if (m.runMeta) currentGroup.runMeta = { ...(currentGroup.runMeta || {}), ...m.runMeta }
          if (m.usage) currentGroup.usage = m.usage
          if (m.runId) currentGroup.runId = m.runId
          if (Array.isArray(m.citations)) currentGroup.citations = m.citations
          if (m.content) currentGroup.content = m.content
          if (m.tokens) currentGroup.total_tokens = m.tokens
          if (m.promptTokens) currentGroup.prompt_tokens = m.promptTokens
          if (m.completionTokens) currentGroup.completion_tokens = m.completionTokens
          if (m.reasoningTokens) currentGroup.reasoning_tokens = m.reasoningTokens
          if (m.durationMs) currentGroup.duration_ms = m.durationMs
          if (m.citations) currentGroup.citations = m.citations

          const hasAgentSeg = currentGroup.segments?.some((s: any) => s.type === 'agent')

          if (m.thinkingContent) {
            if (hasAgentSeg) {
              currentGroup.segments.push({
                _id: Date.now() + Math.random(),
                type: 'thinking',
                thinkingContent: m.thinkingContent,
                showThinking: false
              })
            } else {
              currentGroup.segments.push({
                _id: Date.now() + Math.random(),
                type: 'thinking',
                thinkingContent: m.thinkingContent,
                showThinking: false
              })
            }
          }

          if (m.toolCalls && typeof m.toolCalls === 'string') {
            try {
              const rawCalls: any[] = JSON.parse(m.toolCalls)

              const terminalCalls = rawCalls.filter((c: any) =>
                isTerminalToolName(String(c.function?.name || c.name || ''))
              )
              const toolCalls = rawCalls.filter(
                (c: any) =>
                  !c.is_agent && !isTerminalToolName(String(c.function?.name || c.name || ''))
              )
              const agentCalls = rawCalls.filter((c: any) => c.is_agent)

              if (toolCalls.length) {
                const calls = toolCalls.map((c: any) => {
                  let args = c.function?.arguments
                  if (typeof args === 'string') {
                    try {
                      args = JSON.parse(args)
                    } catch {
                      args = {}
                    }
                  }
                  return { ...c, arguments: args || {} }
                })
                currentGroup.segments.push({
                  _id: Date.now() + Math.random(),
                  type: 'tool',
                  calls,
                  showToolCalls: false
                })
              }

              for (const tc of terminalCalls) {
                let args = {}
                try {
                  args =
                    typeof tc.function?.arguments === 'string'
                      ? JSON.parse(tc.function.arguments)
                      : tc.function?.arguments || {}
                } catch {}

                let resultData: {
                  stdout?: string
                  stderr?: string
                  exit_code?: number
                  exitCode?: number
                  duration_ms?: number
                  durationMs?: number
                } | null = null
                if (tc.result) {
                  try {
                    resultData = JSON.parse(tc.result)
                  } catch {}
                }

                currentGroup.segments.push({
                  _id: Date.now() + Math.random(),
                  type: 'terminal',
                  toolCallId: tc.id,
                  command: (args as any).command || '',
                  description: (args as any).description || '',
                  workdir: (args as any).workdir || '',
                  output: resultData?.stdout || '',
                  stderr: resultData?.stderr || '',
                  exitCode: normalizeExitCode(resultData?.exit_code ?? resultData?.exitCode),
                  status: tc.result
                    ? normalizeExitCode(resultData?.exit_code ?? resultData?.exitCode) === 0
                      ? 'done'
                      : 'error'
                    : 'pending',
                  duration:
                    (resultData?.duration_ms ?? resultData?.durationMs)
                      ? (resultData?.duration_ms ?? resultData?.durationMs)! / 1000
                      : undefined,
                  showTerminal: false
                })
              }

              for (const ac of agentCalls) {
                const childMsg = records.find((r: any) => r.parentId === m.id)
                let agentMessages: any[] = []
                let tokenUsage: any = null
                let totalTime = 0
                if (childMsg?.toolCalls) {
                  try {
                    agentMessages = JSON.parse(childMsg.toolCalls)
                  } catch {}
                  tokenUsage = {
                    total_tokens: childMsg.tokens || 0,
                    prompt_tokens: childMsg.promptTokens || 0,
                    completion_tokens: childMsg.completionTokens || 0,
                    reasoning_tokens: childMsg.reasoningTokens || 0
                  }
                  totalTime = (childMsg.durationMs || 0) / 1000
                }
                currentGroup.segments.push({
                  _id: Date.now() + Math.random(),
                  type: 'agent',
                  agentName: ac.agent_name,
                  label: ac.label || ac.agent_name,
                  icon: ac.icon || 'robot',
                  result: ac.result || '',
                  agentMessages,
                  tokenUsage,
                  totalTime,
                  showAgentDetail: false
                })
              }
            } catch {}
          }
        }
      }
      grouped.forEach((message) => {
        if (message.role === 'assistant') syncAssistantMessageEvents(message)
      })
      if (!isLatestConversationSelection(selectSeq, convId)) return
      messages.value = grouped
      chatController.dispatch({ type: 'trace.sync' })
      void hydrateLatestRunTrace()
      void syncPendingLocalAgentTokenStats()
    } catch (error) {
      console.error('获取消息失败:', error)
    } finally {
      if (isLatestConversationSelection(selectSeq, convId)) {
        messagesLoading.value = false
      }
    }
  }

  const createConversation = async (options: { mode?: 'chat' | 'project'; workspace?: string } = {}) => {
    try {
      selectConversationSeq++
      await cleanupCurrentEmptyConversation()
      await cleanupEmptyConversations()
      const res: any = await fetchCreateLocalAiConversation({
        contextType,
        contextId,
        ...getConversationMeta(options)
      })
      currentConvId.value = res.id
      messages.value = []
      latestTodos.value = []
      localAgentEvents.value = []
      localEventLog.value = []
      localSavedMessages.value = []
      conversationEventCache.set(res.id, [])
      await loadConversations(true)
      return res
    } catch (error) {
      console.error('创建会话失败:', error)
      return null
    }
  }

  const startNewConversation = async () => {
    selectConversationSeq++
    await cleanupCurrentEmptyConversation()
    if (isGenerating.value || streamingId.value) return
    currentConvId.value = ''
    messages.value = []
    latestTodos.value = []
    localAgentEvents.value = []
    localEventLog.value = []
    localSavedMessages.value = []
  }

  const saveConversationLocal = async (
    conversationId = currentConvId.value,
    reason = 'manual',
    options: { refreshList?: boolean; payload?: LocalAiChatEvent[] } = {}
  ) => {
    if (!conversationId) return

    const attempt = ++saveAttemptSeq
    const queuedPayload = clonePlain(options.payload || buildLocalEventPayload(conversationId))
    const runSave = async () => {
      localSaveDebug.attempt = attempt
      localSaveDebug.running = true
      localSaveDebug.reason = reason
      localSaveDebug.error = ''
      try {
        const existingResult = await fetchLocalAiEvents(conversationId)
        const existingRecords = (existingResult.records || []) as LocalAiChatEvent[]
        const payload = mergeLocalEventRecords(
          existingRecords,
          buildLocalEventPayload(conversationId),
          queuedPayload
        )
        localSaveDebug.payloadCount = payload.length
        localSaveDebug.payloadSummary = summarizeLocalEvents(payload)
        const result = await fetchSaveLocalAiEvents(conversationId, payload)
        const records = (result.records || []) as LocalAiChatEvent[]
        const mergedRecords = mergeConversationEventRecords(conversationId, records)
        const persistedRecords = hasSameEventIds(records, mergedRecords)
          ? records
          : (((await fetchSaveLocalAiEvents(conversationId, mergedRecords)).records ||
              mergedRecords) as LocalAiChatEvent[])
        localSaveDebug.resultCount = mergedRecords.length
        localSaveDebug.resultSummary = summarizeLocalEvents(persistedRecords)
        syncConversationEventCache(
          conversationId,
          mergeConversationEventRecords(conversationId, persistedRecords)
        )
        if (options.refreshList !== false) {
          await refreshConversationList()
        }
      } catch (error) {
        localSaveDebug.error = error instanceof Error ? error.message : String(error)
        console.error('保存本地 AI 会话失败:', error)
      } finally {
        localSaveDebug.running = false
        localSaveDebug.finishedAt = new Date().toLocaleTimeString()
      }
    }

    saveQueue = saveQueue.then(runSave, runSave)
    await saveQueue
  }

  const refreshLocalSavedMessages = async () => {
    const conversationId = currentConvId.value
    if (!conversationId) {
      localEventLog.value = []
      localSavedMessages.value = []
      return
    }
    try {
      const result = await fetchLocalAiEvents(conversationId)
      const records = (result.records || []) as LocalAiChatEvent[]
      syncConversationEventCache(conversationId, records)
    } catch (error) {
      console.error('刷新本地 AI 消息失败:', error)
    }
  }

  const refreshDebugTrace = async () => {
    const hydrated = await hydrateRunTrace()
    if (!hydrated) {
      await refreshLocalSavedMessages()
    }
  }

  const scheduleSaveConversationLocal = (conversationId = currentConvId.value) => {
    if (streamSaveTimer) {
      clearTimeout(streamSaveTimer)
    }
    const payload = buildLocalEventPayload(conversationId)
    streamSaveTimer = setTimeout(() => {
      void saveConversationLocal(conversationId, 'stream', { refreshList: false, payload })
      streamSaveTimer = null
    }, 600)
  }

  const getStreamingMessage = () => {
    const idx = messages.value.findIndex((m) => m.id === streamingId.value)
    return idx === -1 ? null : messages.value[idx]
  }

  const markStreamActivity = () => {
    streamHealth.lastActivityAt = Date.now()
    streamHealth.idleSeconds = 0
    if (streamHealth.status === 'idle' || streamHealth.status === 'stalled') {
      streamHealth.status = 'streaming'
    }
    if (streamHealth.status !== 'recovering') {
      streamHealth.message = ''
    }
  }

  const resetStreamHealth = () => {
    streamHealth.status = 'idle'
    streamHealth.lastActivityAt = 0
    streamHealth.idleSeconds = 0
    streamHealth.message = ''
    streamHealth.autoRecovered = false
    if (streamHealthTimer) {
      clearInterval(streamHealthTimer)
      streamHealthTimer = null
    }
  }

  const setCurrentTraceFromMessages = () => {
    const latestAssistant = [...messages.value]
      .reverse()
      .find(
        (message) =>
          message.role === 'assistant' &&
          (Array.isArray(message.agentEvents) || Array.isArray(message.segments))
      )
    localAgentEvents.value = latestAssistant?.agentEvents?.length
      ? [...latestAssistant.agentEvents]
      : synthesizeTraceEventsFromSegments(latestAssistant)
    localAgentDebug.lastEventType =
      localAgentEvents.value[localAgentEvents.value.length - 1]?.type || ''
    const runMeta = latestAssistant?.runMeta || {}
    const usage = runMeta.usageTotal || latestAssistant?.usage || runMeta.usage || {}
    localAgentDebug.promptTokens =
      Number(usage.prompt_tokens ?? runMeta.totalPromptTokens ?? runMeta.promptTokens) || 0
    localAgentDebug.completionTokens =
      Number(
        usage.completion_tokens ?? runMeta.totalCompletionTokens ?? runMeta.completionTokens
      ) || 0
    localAgentDebug.reasoningTokens =
      Number(usage.reasoning_tokens ?? runMeta.totalReasoningTokens ?? runMeta.reasoningTokens) || 0
    localAgentDebug.totalTokens =
      Number(usage.total_tokens ?? runMeta.totalRunTokens ?? runMeta.totalTokens) || 0
    syncLocalDebugContext(runMeta.context, latestAssistant?.usage || runMeta.usage)
    localAgentDebug.runDurationMs = Number(runMeta.durationMs) || 0
    localAgentDebug.reasoningEffort = String(runMeta.reasoningEffort || '')
  }

  const appendCurrentTraceEvent = (event: { type: string; data: any }) => {
    const item = {
      type: event.type,
      data: event.data,
      preview: createTracePreview(event.data),
      createdAt: new Date().toISOString()
    }
    localAgentEvents.value.push(item)

    const msg = getStreamingMessage()
    if (msg) {
      msg.agentEvents = [...localAgentEvents.value]
      msg.runTrace = {
        version: 1,
        events: [...localAgentEvents.value],
        updatedAt: item.createdAt
      }
      updateRunMetaFromEvent(msg, event)
    }
  }

  const getUsageReasoningTokens = (usage: Record<string, any>) =>
    Number(usage.reasoning_tokens) || Number(usage.completion_tokens_details?.reasoning_tokens) || 0

  const getContextWindowTokens = (context: Record<string, any> = {}) =>
    Number(context.maxContextTokens ?? context.contextWindowTokens ?? context.window) || 0

  const getContextUsedTokens = (
    context: Record<string, any> = {},
    usage: Record<string, any> = {}
  ) =>
    Number(
      context.measuredPromptTokens ??
        context.contextUsedTokens ??
        context.used ??
        usage.prompt_tokens ??
        usage.input_tokens ??
        context.estimatedTokens
    ) || 0

  const syncLocalDebugContext = (
    context: Record<string, any> = {},
    usage: Record<string, any> = {}
  ) => {
    const usedTokens = getContextUsedTokens(context, usage)
    const windowTokens = getContextWindowTokens(context)
    const ratio =
      windowTokens > 0
        ? usedTokens / windowTokens
        : Number(context.estimatedContextRatio ?? context.contextRatio) || 0
    localAgentDebug.contextUsedTokens = usedTokens
    localAgentDebug.contextWindowTokens = windowTokens
    localAgentDebug.contextSource =
      String(
        context.tokenSource ||
          (Number(context.measuredPromptTokens) || Number(usage.prompt_tokens ?? usage.input_tokens)
            ? 'usage'
            : 'estimate')
      ) || 'estimate'
    localAgentDebug.contextSnapshotStatus = String(
      context.contextSnapshotStatus ||
        context.snapshotStatus ||
        (localAgentDebug.contextSource === 'usage' ? 'measured' : 'estimated')
    )
    localAgentDebug.estimatedContextTokens = usedTokens
    localAgentDebug.contextRatio = ratio
  }

  const applyUsageToMessage = (
    msg: any,
    usage: Record<string, any>,
    context?: Record<string, any>,
    meta: Record<string, any> = {}
  ) => {
    const parentCallId = String(meta.parentCallId || usage.parentCallId || '').trim()
    const isChildAgentUsage = Boolean(parentCallId)
    const reasoningTokens = getUsageReasoningTokens(usage)
    const nextUsage: Record<string, any> = {
      ...usage,
      reasoning_tokens: reasoningTokens || usage.reasoning_tokens,
      parentCallId: parentCallId || usage.parentCallId
    }
    const usageList = Array.isArray(msg.runMeta?.usageRounds) ? [...msg.runMeta.usageRounds] : []
    usageList.push(nextUsage)
    const usageTotal = usageList.reduce(
      (sum, item) => ({
        prompt_tokens: sum.prompt_tokens + (Number(item.prompt_tokens) || 0),
        completion_tokens: sum.completion_tokens + (Number(item.completion_tokens) || 0),
        total_tokens: sum.total_tokens + (Number(item.total_tokens) || 0),
        reasoning_tokens: sum.reasoning_tokens + getUsageReasoningTokens(item)
      }),
      { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, reasoning_tokens: 0 }
    )
    msg.usage = nextUsage
    msg.total_tokens = usage.total_tokens
    msg.prompt_tokens = usage.prompt_tokens
    msg.completion_tokens = usage.completion_tokens
    msg.reasoning_tokens = nextUsage.reasoning_tokens
    const nextContext =
      !isChildAgentUsage && context
        ? mergeContextSnapshot(msg.runMeta?.context || {}, context, nextUsage)
        : msg.runMeta?.context
    if (nextContext) {
      const usedTokens = getContextUsedTokens(nextContext, nextUsage)
      const windowTokens = getContextWindowTokens(nextContext)
      nextContext.estimatedContextRatio =
        windowTokens > 0
          ? usedTokens / windowTokens
          : Number(nextContext.estimatedContextRatio) || undefined
      nextContext.tokenSource =
        nextContext.tokenSource || (Number(nextContext.measuredPromptTokens) ? 'usage' : 'estimate')
    }
    if (msg.runMeta) {
      msg.runMeta = {
        ...msg.runMeta,
        usage: nextUsage,
        usageRounds: usageList,
        usageTotal,
        context: nextContext,
        promptTokens: usage.prompt_tokens,
        completionTokens: usage.completion_tokens,
        reasoningTokens: nextUsage.reasoning_tokens,
        totalTokens: usage.total_tokens,
        totalPromptTokens: usageTotal.prompt_tokens,
        totalCompletionTokens: usageTotal.completion_tokens,
        totalReasoningTokens: usageTotal.reasoning_tokens,
        totalRunTokens: usageTotal.total_tokens
      }
    }
    localAgentDebug.promptTokens = Number(usage.prompt_tokens) || 0
    localAgentDebug.completionTokens = Number(usage.completion_tokens) || 0
    localAgentDebug.reasoningTokens = Number(nextUsage.reasoning_tokens) || 0
    localAgentDebug.totalTokens = Number(usage.total_tokens) || 0
    if (!isChildAgentUsage) {
      syncLocalDebugContext(nextContext || {}, nextUsage)
    }
  }

  const updateRunMetaFromEvent = (msg: any, event: { type: string; data: any }) => {
    const data = event.data || {}
    if (event.type === 'run.metadata') {
      msg.runId = data.runId || msg.runId
      const context = mergeContextSnapshot(msg.runMeta?.context || {}, data.context || {})
      msg.runMeta = {
        ...(msg.runMeta || {}),
        runId: data.runId,
        provider: data.provider,
        tools: data.tools || [],
        toolPermissionMode: data.toolPermissionMode,
        terminalPermission: data.terminalPermission,
        workspace: data.workspace,
        sandboxWorkspace: data.sandboxWorkspace,
        reasoningEffort: data.reasoningEffort || aiSettings.reasoningEffort,
        context,
        startedAt: data.createdAt
      }
      syncLocalDebugContext(context)
      localAgentDebug.reasoningEffort = data.reasoningEffort || aiSettings.reasoningEffort
    } else if (event.type === 'model.usage') {
      applyUsageToMessage(msg, data.usage || {}, data.context, {
        parentCallId: data.parentCallId
      })
    } else if (event.type === 'run.completed') {
      const startedAt = msg.runMeta?.startedAt ? Date.parse(msg.runMeta.startedAt) : 0
      const completedAt = data.completedAt || new Date().toISOString()
      const durationMs = startedAt ? Math.max(0, Date.parse(completedAt) - startedAt) : undefined
      msg.runMeta = {
        ...(msg.runMeta || {}),
        status: 'completed',
        completedAt,
        durationMs
      }
      msg.duration_ms = durationMs
      localAgentDebug.runDurationMs = durationMs || 0
    } else if (event.type === 'run.failed') {
      msg.runMeta = {
        ...(msg.runMeta || {}),
        status: 'failed',
        failedAt: data.failedAt,
        error: data.error
      }
    } else if (event.type === 'run.cancelled') {
      msg.runMeta = {
        ...(msg.runMeta || {}),
        status: 'cancelled',
        cancelledAt: data.cancelledAt
      }
    }
  }

  const syncLocalAgentTokenStats = async (msg: any) => {
    let runMeta = msg?.runMeta || {}
    if (runMeta.executionMode !== 'agent') return
    const runId = String(runMeta.runId || msg?.runId || '').trim()
    if (!runId || runMeta.tokenStatsSynced) return
    let usage = getMessageTokenUsage(msg, { includeChildAgentUsage: true })
    if (!usage.totalTokens && (await hydrateRunTrace(msg.id, true))) {
      runMeta = msg?.runMeta || runMeta
      usage = getMessageTokenUsage(msg, { includeChildAgentUsage: true })
    }
    if (!usage.totalTokens) {
      console.warn('跳过同步本地 Agent Token 统计：未获取到 Token 用量', { runId })
      return
    }
    const provider = runMeta.provider || {}
    const model = String(runMeta.model || provider.model || '').trim()
    const keyName = [provider.profileName || provider.name || '本地 Agent', model]
      .map((item) => String(item || '').trim())
      .filter(Boolean)
      .join(' ')
    try {
      await fetchSyncTokenConsumption({
        source: 'local_agent',
        sourceRunId: runId,
        sourceRound: 0,
        sourceConversationId: String(msg.conversationId || currentConvId.value || ''),
        sourceConversationTitle:
          conversations.value.find((item) => item.id === (msg.conversationId || currentConvId.value))?.title ||
          '本地 Agent 会话',
        sourceKeyName: keyName || '本地 Agent',
        model: model || undefined,
        promptTokens: usage.promptTokens,
        completionTokens: usage.completionTokens,
        reasoningTokens: usage.reasoningTokens,
        totalTokens: usage.totalTokens,
        durationMs: Number(runMeta.durationMs ?? msg.duration_ms) || 0
      })
      msg.runMeta = {
        ...runMeta,
        tokenStatsSynced: true
      }
      await saveConversationLocal(msg.conversationId || currentConvId.value, 'token-stats-sync', {
        refreshList: false
      })
    } catch (error) {
      console.warn('同步本地 Agent Token 统计失败:', {
        runId,
        totalTokens: usage.totalTokens,
        error
      })
    }
  }

  const getMessageRunId = (msg: any) => {
    const direct = String(msg?.runMeta?.runId || msg?.runId || '').trim()
    if (direct) return direct
    const events = Array.isArray(msg?.agentEvents)
      ? msg.agentEvents
      : Array.isArray(msg?.runTrace?.events)
        ? msg.runTrace.events
        : []
    const event = events.find((item: any) => item?.data?.runId || item?.runId)
    return String(event?.data?.runId || event?.runId || '').trim()
  }

  const normalizeFetchedRunEvent = (event: { type: string; data: any }) => {
    const data = event.data || {}
    return {
      type: event.type || data.type,
      data,
      preview: JSON.stringify(data).slice(0, 500),
      createdAt:
        data.createdAt ||
        data.completedAt ||
        data.failedAt ||
        data.cancelledAt ||
        new Date().toISOString()
    }
  }

  const buildContentFromEvents = (events: any[]) =>
    events
      .filter((event) => event.type === 'model.delta')
      .map((event) => String(event.data?.content || event.content || ''))
      .filter((content) => !isPlaceholderAssistantContent(content))
      .join('')

  const buildAnswerSegmentsFromEvents = (events: any[]) => {
    const roundEvents = events.filter((event) => event.type === 'model.round.completed')
    if (roundEvents.length) {
      return roundEvents
        .map((event, index) => ({
          _id: Date.now() + Math.random() + index,
          type: 'answer',
          content: String(event.data?.content || ''),
          label: event.data?.hasToolCalls ? '过程回复' : '最终回复'
        }))
        .filter((segment) => {
          const content = segment.content.trim()
          return content && !isPlaceholderAssistantContent(content)
        })
    }

    const content = buildContentFromEvents(events)
    return content
      ? [
          {
            _id: Date.now() + Math.random(),
            type: 'answer',
            content,
            label: '回复'
          }
        ]
      : []
  }

  const isRunTraceComplete = (msg: any) => {
    const events = Array.isArray(msg?.agentEvents)
      ? msg.agentEvents
      : Array.isArray(msg?.runTrace?.events)
        ? msg.runTrace.events
        : []
    return (
      events.some((event: any) => event.type === 'run.metadata') && Boolean(msg?.runMeta?.context)
    )
  }

  const hydrateRunTrace = async (messageId?: string, force = false) => {
    const candidates = [...messages.value].reverse().filter((msg) => msg.role === 'assistant')
    const msg = messageId
      ? messages.value.find((item) => item.id === messageId)
      : candidates.find((item) => chatController.getMessageRunId(item))
    if (!msg) return false
    const runId = chatController.getMessageRunId(msg)
    if (!runId) return false
    if (!force && chatController.isRunTraceComplete(msg)) return true
    const expectedConversationId = String(msg.conversationId || currentConvId.value || '')
    const expectedMessageId = String(msg.id || '')

    try {
      const events = (await fetchRunEvents(runId)).map(chatController.normalizeFetchedRunEvent)
      if (!events.length) return false
      const stillCurrentConversation =
        !expectedConversationId || expectedConversationId === currentConvId.value
      const stillVisibleMessage = messages.value.some(
        (item) => item.id === expectedMessageId && item.conversationId === expectedConversationId
      )
      if (!stillCurrentConversation || !stillVisibleMessage) return false
      chatController.hydrateMessageTrace(msg, events)
      if (msg.id === streamingId.value || msg.id === candidates[0]?.id) {
        chatController.dispatch({ type: 'trace.sync' })
      }
      for (const event of events) {
        const eventKey = JSON.stringify({ messageId: msg.id, event })
        const exists = localEventLog.value.some(
          (item) =>
            item.type === 'assistant.trace.event' &&
            JSON.stringify({ messageId: item.data?.messageId, event: item.data?.event }) ===
              eventKey
        )
        if (exists) continue
        await appendConversationEvent(
          msg.conversationId || currentConvId.value,
          'assistant.trace.event',
          { messageId: msg.id, event },
          { awaitPersist: true }
        )
      }
      await saveConversationLocal(msg.conversationId || currentConvId.value, 'hydrate-run-trace')
      return true
    } catch (error) {
      console.warn('补拉 Agent 运行事件失败:', error)
      return false
    }
  }

  const hydrateLatestRunTrace = async () => {
    await hydrateRunTrace()
  }

  const syncPendingLocalAgentTokenStats = async () => {
    const conversationId = currentConvId.value
    if (!conversationId) return
    const candidates = messages.value.filter((msg) => {
      const runMeta = msg?.runMeta || {}
      const runId = String(runMeta.runId || msg?.runId || '').trim()
      return (
        msg?.role === 'assistant' &&
        runMeta.executionMode === 'agent' &&
        runId &&
        !runMeta.tokenStatsSynced &&
        (runMeta.status === 'completed' || String(msg.content || '').trim())
      )
    })
    for (const msg of candidates) {
      if (currentConvId.value !== conversationId) return
      await syncLocalAgentTokenStats(msg)
    }
  }

  const recoverStreamingRun = async (manual = false) => {
    const messageId = streamingId.value
    if (!messageId || streamHealth.status === 'recovering') return false
    streamHealth.status = 'recovering'
    streamHealth.message = manual
      ? '正在补拉当前运行结果...'
      : '响应较久没有更新，正在尝试补拉结果...'
    const hydrated = await hydrateRunTrace(messageId, true)
    if (hydrated) {
      const msg = messages.value.find((item) => item.id === messageId)
      if (
        msg?.runMeta?.status === 'completed' ||
        msg?.runMeta?.status === 'failed' ||
        msg?.runMeta?.status === 'cancelled'
      ) {
        streamingId.value = ''
        stopGeneration()
        resetStreamHealth()
        return true
      }
      streamHealth.status = 'recovered'
      streamHealth.message = '已补拉到最新运行结果'
      streamHealth.autoRecovered = !manual
      return true
    }

    streamHealth.status = 'stalled'
    streamHealth.message = manual
      ? '暂未补拉到新结果，可以稍后再试'
      : '响应可能卡住，可手动补拉或停止生成'
    return false
  }

  const startStreamHealthWatch = () => {
    if (streamHealthTimer) {
      clearInterval(streamHealthTimer)
    }
    markStreamActivity()
    streamHealth.status = 'streaming'
    streamHealth.autoRecovered = false
    streamHealthTimer = setInterval(() => {
      if (!streamingId.value) {
        resetStreamHealth()
        return
      }
      const idleSeconds = Math.floor((Date.now() - streamHealth.lastActivityAt) / 1000)
      streamHealth.idleSeconds = idleSeconds
      if (idleSeconds < 20 || streamHealth.status === 'recovering') return
      streamHealth.status = 'stalled'
      streamHealth.message = `已 ${idleSeconds}s 没有收到新内容`
      if (!streamHealth.autoRecovered) {
        streamHealth.autoRecovered = true
        void recoverStreamingRun(false)
      }
    }, 1000)
  }

  const isTerminalTool = (name: string) => isTerminalToolName(name)

  const normalizeToolCall = (call: any) => ({
    ...call,
    id: call.id || call.callId || `tool-${Date.now()}-${Math.random()}`,
    name: call.name,
    label: call.label || call.name,
    icon: call.icon || LOCAL_TOOL_ICON_MAP[call.name] || 'tools',
    category: call.category || LOCAL_TOOL_CATEGORY_MAP[call.name] || 'other',
    arguments: call.arguments || call.args || {},
    status: call.status || 'running'
  })

  const upsertToolSegment = (call: any) => {
    const msg = getStreamingMessage()
    if (!msg) return null

    const normalized = normalizeToolCall(call)
    const segs = msg.segments || []

    for (const item of segs) {
      if (item.type !== 'tool') continue
      const calls = item.calls || []
      const existIndex = calls.findIndex((existing: any) => existing.id === normalized.id)
      if (existIndex === -1) continue
      calls[existIndex] = { ...calls[existIndex], ...normalized }
      item.calls = [...calls]
      msg.segments = [...segs]
      return normalized
    }

    let seg = segs.length > 0 ? segs[segs.length - 1] : null
    if (!seg || seg.type !== 'tool' || seg.source !== 'local-agent') {
      const previousToolCount = segs.filter((item: any) => item.type === 'tool').length
      const lastAnswer = [...segs].reverse().find((item: any) => item.type === 'answer')
      if (!seg) {
        seg = null
      }
      seg = {
        _id: Date.now() + Math.random(),
        type: 'tool',
        source: 'local-agent',
        label:
          previousToolCount > 0 || lastAnswer?.content
            ? `工具调用 ${previousToolCount + 1}`
            : '工具调用',
        calls: [],
        showToolCalls: true
      }
      segs.push(seg)
    }

    const calls = seg.calls || []
    calls.push(normalized)
    seg.calls = [...calls]
    msg.segments = [...segs]
    return normalized
  }

  const updateToolCall = (callId: string, patch: Record<string, any>) => {
    const msg = getStreamingMessage()
    if (!msg) return

    const segs = msg.segments || []
    for (const seg of segs) {
      if (seg.type !== 'tool') continue
      const calls = seg.calls || []
      const callIndex = calls.findIndex((item: any) => item.id === callId)
      if (callIndex === -1) continue

      calls[callIndex] = { ...calls[callIndex], ...patch }
      seg.calls = [...calls]
      msg.segments = [...segs]
      return
    }
  }

  const updateApprovalStatus = (
    approvalId: string,
    patch: Record<string, any>,
    callId?: string
  ) => {
    const msg = getStreamingMessage()
    if (!msg) return

    const segs = msg.segments || []
    for (const seg of segs) {
      if (seg.type === 'terminal' && (seg.approvalId === approvalId || seg.toolCallId === callId)) {
        Object.assign(seg, patch)
        msg.segments = [...segs]
        return
      }

      if (seg.type !== 'tool') continue
      const calls = seg.calls || []
      const callIndex = calls.findIndex(
        (item: any) => item.approvalId === approvalId || item.id === callId
      )
      if (callIndex === -1) continue

      calls[callIndex] = { ...calls[callIndex], ...patch }
      seg.calls = [...calls]
      msg.segments = [...segs]
      return
    }
  }

  const ensureApprovalTarget = (approval: {
    callId: string
    name: string
    args?: Record<string, any>
    approvalId: string
    risk: string
    previewChange?: Record<string, any>
    previewError?: string
  }) => {
    if (isTerminalTool(approval.name)) {
      upsertTerminalSegment({
        id: approval.callId,
        name: approval.name,
        arguments: approval.args || {},
        status: 'approval_required',
        approvalId: approval.approvalId,
        risk: approval.risk,
        previewChange: approval.previewChange,
        previewError: approval.previewError
      })
      return
    }

    upsertToolSegment({
      id: approval.callId,
      name: approval.name,
      arguments: approval.args || {},
      status: 'approval_required',
      approvalId: approval.approvalId,
      risk: approval.risk,
      previewChange: approval.previewChange,
      previewError: approval.previewError
    })
  }

  const updateTerminalCall = (callId: string, patch: Record<string, any>) => {
    const msg = getStreamingMessage()
    if (!msg) return

    const segs = msg.segments || []
    const segIndex = segs.findIndex(
      (item: any) => item.type === 'terminal' && item.toolCallId === callId
    )
    if (segIndex === -1) return

    segs[segIndex] = { ...segs[segIndex], ...patch }
    msg.segments = [...segs]
  }

  const resolveToolApproval = async (approvalId: string, approved: boolean, remember = false) => {
    const approval = pendingApprovals.get(approvalId)
    if (approved && remember && approval && shouldRememberApproval(approval)) {
      rememberApproval(approval)
    }
    const messageId =
      findToolApprovalMessageId(messages.value, approvalId, approval?.callId) || streamingId.value
    const action = {
      type: 'approval.patch',
      approvalId,
      callId: approval?.callId,
      patch: {
        status: approved ? 'running' : 'rejected',
        approved,
        approvalRemembered: approved && remember
      }
    } as const
    chatController.dispatch(action)
    if (patchToolApprovalInMessages(messages.value, approvalId, action.patch, approval?.callId)) {
      messages.value = [...messages.value]
    }
    void appendConversationEvent(currentConvId.value, 'assistant.action', {
      messageId,
      action
    })
    try {
      await resolveApproval(approvalId, approved)
      pendingApprovals.delete(approvalId)
    } catch (error) {
      const rollbackAction = {
        type: 'approval.patch',
        approvalId,
        callId: approval?.callId,
        patch: {
          status: 'approval_required',
          approved: undefined,
          error: error instanceof Error ? error.message : String(error)
        }
      } as const
      chatController.dispatch(rollbackAction)
      if (
        patchToolApprovalInMessages(
          messages.value,
          approvalId,
          rollbackAction.patch,
          approval?.callId
        )
      ) {
        messages.value = [...messages.value]
      }
      void appendConversationEvent(currentConvId.value, 'assistant.action', {
        messageId,
        action: rollbackAction
      })
      ElMessage.error(error instanceof Error ? error.message : '审批处理失败')
    }
  }

  const resolveToolAsk = async (askId: string, answers: ToolAskAnswer[]) => {
    const ask = pendingAsks.get(askId)
    const messageId = findToolAskMessageId(messages.value, askId) || streamingId.value
    const action = {
      type: 'ask.patch',
      askId,
      callId: ask?.callId,
      patch: {
        answers,
        status: 'done'
      }
    } as const
    chatController.dispatch(action)
    if (patchToolAskInMessages(messages.value, askId, action.patch)) {
      messages.value = [...messages.value]
    }
    void appendConversationEvent(currentConvId.value, 'assistant.action', {
      messageId,
      action
    })

    try {
      await resolveAsk(askId, answers)
      pendingAsks.delete(askId)
    } catch (error) {
      const rollbackAction = {
        type: 'ask.patch',
        askId,
        callId: ask?.callId,
        patch: {
          answers: [],
          status: 'ask_required',
          error: error instanceof Error ? error.message : String(error)
        }
      } as const
      chatController.dispatch(rollbackAction)
      if (patchToolAskInMessages(messages.value, askId, rollbackAction.patch)) {
        messages.value = [...messages.value]
      }
      void appendConversationEvent(currentConvId.value, 'assistant.action', {
        messageId,
        action: rollbackAction
      })
      ElMessage.error(error instanceof Error ? error.message : '问询提交失败')
    }
  }

  const shouldRememberApproval = (approval: {
    name: string
    args?: Record<string, any>
    risk?: string
    readOnly?: boolean
  }) => shouldRememberApprovalInWorkspace(approval)

  const rememberApproval = (approval: {
    name: string
    args?: Record<string, any>
    risk?: string
    readOnly?: boolean
  }) => {
    const rule = buildApprovalRule(approval)
    if (!rule) return
    rememberApprovalInMemory(approval, sessionApprovalMemory)
    aiSettings.addToolPermissionRule('allow', rule)
  }

  const isApprovalRemembered = (approval: {
    name: string
    args?: Record<string, any>
    risk?: string
    readOnly?: boolean
  }) => {
    const rule = buildApprovalRule(approval)
    if (!rule) return false
    return (
      aiSettings.toolPermissionRules.allow.includes(rule) ||
      isApprovalRememberedInMemory(approval, sessionApprovalMemory)
    )
  }

  const upsertTerminalSegment = (call: any) => {
    const msg = getStreamingMessage()
    if (!msg) return

    const args = call.arguments || call.args || {}
    const segs = msg.segments || []
    const toolCallId = call.id || call.callId
    const existIndex = segs.findIndex(
      (item: any) => item.type === 'terminal' && item.toolCallId === toolCallId
    )
    const nextSeg = {
      _id: existIndex >= 0 ? segs[existIndex]._id : Date.now() + Math.random(),
      ...(existIndex >= 0 ? segs[existIndex] : {}),
      type: 'terminal',
      toolCallId,
      command: args.command || '',
      description: args.description || args.command || call.name,
      workdir: args.workdir || '',
      output: '',
      stderr: '',
      exitCode: null,
      status: 'running',
      showTerminal: true
    }

    if (existIndex >= 0) {
      segs[existIndex] = nextSeg
    } else {
      segs.push(nextSeg)
    }
    msg.segments = [...segs]
  }

  const updateTerminalSegment = (callId: string, result: any) => {
    const msg = getStreamingMessage()
    if (!msg) return false

    const data = result?.raw || result
    const exitCode = normalizeExitCode(data?.exit_code ?? data?.exitCode)
    const durationMs = data?.duration_ms ?? data?.durationMs
    const segs = msg.segments || []
    const segIndex = segs.findIndex(
      (item: any) => item.type === 'terminal' && item.toolCallId === callId
    )
    if (segIndex === -1) return false

    segs[segIndex] = {
      ...segs[segIndex],
      status: data?.ok === false || (exitCode !== null && exitCode !== 0) ? 'error' : 'done',
      output: data?.stdout || data?.output || '',
      stderr: data?.stderr || data?.error || '',
      exitCode,
      duration: durationMs ? durationMs / 1000 : undefined
    }
    msg.segments = [...segs]
    return true
  }

  // 迁移到 controller 期间，先保留旧 helper 作为兼容兜底，后续再整体清理。
  void [
    setCurrentTraceFromMessages,
    appendCurrentTraceEvent,
    getMessageRunId,
    normalizeFetchedRunEvent,
    buildAnswerSegmentsFromEvents,
    isRunTraceComplete,
    updateToolCall,
    updateApprovalStatus,
    ensureApprovalTarget,
    scheduleSaveConversationLocal,
    updateTerminalCall,
    updateTerminalSegment
  ]

  const deleteConversation = async (convId: string) => {
    try {
      await fetchDeleteLocalAiConversation(convId)
      conversationEventCache.delete(convId)
      if (currentConvId.value === convId) {
        selectConversationSeq++
        currentConvId.value = ''
        messages.value = []
        latestTodos.value = []
        localAgentEvents.value = []
        localEventLog.value = []
        localSavedMessages.value = []
      }
      await loadConversations(true)
    } catch (error) {
      console.error('删除会话失败:', error)
    }
  }

  const deleteProjectConversations = async (workspace: string) => {
    const workspaceKey = normalizeWorkspacePath(workspace).toLowerCase()
    if (!workspaceKey) return true
    const matchedIds = Array.from(
      new Set(
        conversations.value
          .filter(
            (item) =>
              normalizeWorkspacePath(String(item?.workspace || '')).toLowerCase() === workspaceKey
          )
          .map((item) => String(item?.id || '').trim())
          .filter(Boolean)
      )
    )

    if (!matchedIds.length) return true

    try {
      await Promise.all(
        matchedIds.map(async (conversationId) => {
          await fetchDeleteLocalAiConversation(conversationId)
          conversationEventCache.delete(conversationId)
        })
      )
      if (matchedIds.includes(currentConvId.value)) {
        selectConversationSeq++
        currentConvId.value = ''
        messages.value = []
        latestTodos.value = []
        localAgentEvents.value = []
        localEventLog.value = []
        localSavedMessages.value = []
      }
      conversations.value = conversations.value.filter(
        (item) => !matchedIds.includes(String(item?.id || ''))
      )
      await loadConversations(true)
      return true
    } catch (error) {
      console.error('删除项目会话失败:', error)
      return false
    }
  }

  const renameConversation = async (convId: string, title: string) => {
    try {
      await fetchUpdateLocalAiConversationTitle(convId, title)
      await loadConversations(true)
    } catch (error) {
      console.error('重命名会话失败:', error)
    }
  }

  const sendMessage = async (text: string, sendOptionsValue?: boolean | SendMessageOptions) => {
    const sendOptions = normalizeSendOptions(sendOptionsValue)
    const runtimeSelectedText =
      sendOptions.selectedText !== undefined
        ? sendOptions.selectedText
        : resolveMaybe(options.selectedText)
    const prompt = buildPromptWithSelection(text, runtimeSelectedText)
    let convId = currentConvId.value
    let createdConversation: any = null
    if (!convId) {
      const workspace =
        contextType === 'global' && aiSettings.executionMode === 'agent'
          ? normalizeWorkspacePath(aiSettings.agentWorkspace)
          : ''
      const conv = await createConversation(
        workspace ? { mode: 'project', workspace } : { mode: 'chat' }
      )
      if (!conv) return
      createdConversation = conv
      convId = conv.id
    }
    const currentConversation = findConversation(convId) || createdConversation
    const effectiveWorkspace = normalizeWorkspacePath(String(currentConversation?.workspace || ''))
    const effectiveRuntimePolicy = getEffectiveRuntimePolicy(
      currentConversation,
      effectiveWorkspace
    )

    const ctxSettings = aiSettings.getContextSettings(contextType)
    const { history: localAgentHistory, stats: historyStats } = buildContextManagedHistory(
      messages.value,
      convId,
      ctxSettings.maxHistoryRounds
    )
    const previousContextSnapshot = {
      contextUsedTokens: localAgentDebug.contextUsedTokens,
      contextWindowTokens: localAgentDebug.contextWindowTokens,
      estimatedTokens: localAgentDebug.estimatedContextTokens,
      estimatedContextRatio: localAgentDebug.contextRatio,
      tokenSource: localAgentDebug.contextSource,
      contextSnapshotStatus: localAgentDebug.contextSnapshotStatus
    }
    const estimatedContext = buildEstimatedContextSnapshot({
      history: localAgentHistory,
      prompt,
      systemPrompt: ctxSettings.customPrompt,
      contextWindowTokens:
        localAgentDebug.contextWindowTokens || DEFAULT_AGENT_CONTEXT_WINDOW_TOKENS,
      previousContext: previousContextSnapshot
    })
    const shouldGenerateTitle =
      getConversationMessageCount(convId) === 0 && shouldAutoRenameConversation(convId)

    const userDisplayContent = prompt || text
    const userMsg: any = {
      id: 'user-' + Date.now(),
      conversationId: convId,
      role: 'user',
      content: userDisplayContent,
      createdAt: new Date().toISOString()
    }
    messages.value = [...messages.value, userMsg]
    await appendConversationEvent(
      convId,
      'user.message',
      {
        messageId: userMsg.id,
        content: userDisplayContent,
        createdAt: userMsg.createdAt
      },
      { awaitPersist: true, refreshList: true }
    )
    if (shouldGenerateTitle) {
      await renameConversation(
        convId,
        generateAiConversationTitle(text || runtimeSelectedText || sendOptions.action || '新会话')
      )
    }

    const msgId = Date.now().toString()
    const activeModel = String(
      aiSettings.activeApiKeyId ? aiSettings.activeModelByKey[aiSettings.activeApiKeyId] : ''
    ).trim()
    const assistantRunMeta = {
      executionMode: effectiveRuntimePolicy.executionMode,
      apiKeyId: aiSettings.activeApiKeyId,
      model: activeModel || undefined,
      reasoningEffort: aiSettings.reasoningEffort,
      maxHistoryRounds: ctxSettings.maxHistoryRounds,
      historyMessages: historyStats.messages,
      historyChars: historyStats.chars,
      compactedHistory: historyStats.compacted,
      compactedMessages: historyStats.compactedMessages,
      compactedSummaryChars: historyStats.compactedSummaryChars,
      context: estimatedContext
    }
    const aiMsg: any = {
      id: msgId,
      conversationId: convId,
      role: 'assistant',
      content: '',
      citations: [],
      segments: [],
      events: [],
      agentEvents: [],
      runTrace: {
        version: 1,
        events: [],
        updatedAt: new Date().toISOString()
      },
      runMeta: assistantRunMeta,
      createdAt: new Date().toISOString()
    }
    messages.value = [...messages.value, aiMsg]
    latestTodos.value = []
    await appendConversationEvent(
      convId,
      'assistant.message.created',
      {
        messageId: msgId,
        runMeta: assistantRunMeta,
        createdAt: aiMsg.createdAt
      },
      { awaitPersist: true }
    )
    streamingId.value = msgId
    startStreamHealthWatch()
    localAgentEvents.value = []
    localAgentDebug.chunkCount = 0
    localAgentDebug.chunkChars = 0
    localAgentDebug.completedChars = 0
    localAgentDebug.lastEventType = ''
    localAgentDebug.lastCompletedMessage = ''
    localAgentDebug.historyMessages = historyStats.messages
    localAgentDebug.historyChars = historyStats.chars
    localAgentDebug.historyRounds = ctxSettings.maxHistoryRounds
    localAgentDebug.promptTokens = 0
    localAgentDebug.completionTokens = 0
    localAgentDebug.reasoningTokens = 0
    localAgentDebug.totalTokens = 0
    localAgentDebug.contextUsedTokens = Number(estimatedContext.contextUsedTokens) || 0
    localAgentDebug.contextWindowTokens = Number(estimatedContext.maxContextTokens) || 0
    localAgentDebug.contextSource = String(estimatedContext.tokenSource || 'estimate')
    localAgentDebug.contextSnapshotStatus = String(
      estimatedContext.contextSnapshotStatus || 'pending'
    )
    localAgentDebug.estimatedContextTokens = Number(estimatedContext.estimatedTokens) || 0
    localAgentDebug.contextRatio = Number(estimatedContext.estimatedContextRatio) || 0
    localAgentDebug.runDurationMs = 0
    localAgentDebug.reasoningEffort = aiSettings.reasoningEffort

    const appendAssistantAction = (
      action: any,
      options: { awaitPersist?: boolean; refreshList?: boolean; deferPersist?: boolean } = {}
    ) => appendConversationEvent(convId, 'assistant.action', { messageId: msgId, action }, options)

    let pendingAnswerChunk = ''
    let pendingAnswerChunkCount = 0
    let pendingAnswerRafId: number | null = null

    const flushPendingAnswerChunk = () => {
      if (pendingAnswerRafId !== null) {
        cancelAnimationFrame(pendingAnswerRafId)
        pendingAnswerRafId = null
      }
      const chunk = pendingAnswerChunk
      const chunkCount = pendingAnswerChunkCount
      pendingAnswerChunk = ''
      pendingAnswerChunkCount = 0
      if (!chunk || isPlaceholderAssistantContent(chunk)) return
      streamingChunkCount.value += Math.max(1, chunkCount)
      const action = { type: 'answer.chunk' as const, chunk }
      chatController.dispatch(action)
      void appendAssistantAction(action, { deferPersist: true })
    }

    const scheduleAnswerChunkFlush = () => {
      if (pendingAnswerRafId !== null) return
      pendingAnswerRafId = requestAnimationFrame(() => {
        pendingAnswerRafId = null
        flushPendingAnswerChunk()
      })
    }

    const enqueueAnswerChunk = (chunk: string) => {
      pendingAnswerChunk += chunk
      pendingAnswerChunkCount += 1
      scheduleAnswerChunkFlush()
    }

    await streamSendMessage(
      {
        conversationId: convId,
        message: prompt,
        apiKeyId: aiSettings.activeApiKeyId || undefined,
        model: activeModel || undefined,
        history: localAgentHistory,
        contextType,
        contextId,
        enableThinking: sendOptions.enableThinking ?? ctxSettings.defaultThinking,
        temperature: ctxSettings.temperature,
        maxHistoryRounds: ctxSettings.maxHistoryRounds,
        systemPrompt: ctxSettings.customPrompt || undefined,
        customPrompt: ctxSettings.customPrompt,
        proxyEnabled: aiSettings.proxyEnabled,
        proxyUrl: aiSettings.proxyUrl,
        proxyTools: aiSettings.proxyTools,
        agentKeys: aiSettings.agentKeys,
        tools: getRuntimeTools(ctxSettings, currentConversation, effectiveWorkspace),
        enabledAgents: ctxSettings.toolsEnabled ? ctxSettings.enabledAgents : [],
        agentTools: ctxSettings.toolsEnabled ? ctxSettings.agentTools : {},
        ragEnabled: ctxSettings.ragEnabled,
        ragKnowledgeId: ctxSettings.ragKnowledgeId,
        ragKnowledgeMode: ctxSettings.ragKnowledgeMode,
        ragTopK: ctxSettings.ragTopK,
        ragMinScore: ctxSettings.ragMinScore,
        runtimePolicy: getRuntimePolicy(currentConversation, effectiveWorkspace),
        metadata: {
          ...getRuntimeMetadata(runtimeSelectedText, currentConversation, effectiveWorkspace),
          workspace: effectiveWorkspace || undefined
        }
      },
      {
        onChunk: (chunk) => {
          markStreamActivity()
          if (!chunk || isPlaceholderAssistantContent(chunk)) return
          localAgentDebug.chunkCount++
          localAgentDebug.chunkChars += chunk.length
          enqueueAnswerChunk(chunk)
          sendOptions.onChunk?.(chunk)
        },
        onCitations: (citations) => {
          markStreamActivity()
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].citations = citations
          }
          void appendConversationEvent(convId, 'assistant.message.patch', {
            messageId: msgId,
            patch: { citations }
          })
        },
        onDone: async (data) => {
          markStreamActivity()
          flushPendingAnswerChunk()
          localAgentDebug.completedChars = (data.message || '').length
          localAgentDebug.lastCompletedMessage = data.message || ''
          if (streamSaveTimer) {
            clearTimeout(streamSaveTimer)
            streamSaveTimer = null
          }
          const action = { type: 'run.completed' as const, data }
          if (chatController.getStreamingMessage()) {
            chatController.dispatch(action)
          }
          await appendAssistantAction(action, { awaitPersist: true, refreshList: true })
          const completedMessage = messages.value.find((item) => item.id === msgId)
          if (completedMessage) {
            await syncLocalAgentTokenStats(completedMessage)
          }
          streamingId.value = ''
          resetStreamHealth()
        },
        onError: (error) => {
          console.error('[useChat] AI 响应错误:', error)
          flushPendingAnswerChunk()
          const streamingMessage = chatController.getStreamingMessage()
          if (streamingMessage) {
            const action = { type: 'run.error' as const, error }
            chatController.dispatch(action)
            void appendAssistantAction(action)
            void hydrateRunTrace(streamingMessage.id).then((hydrated) => {
              if (!hydrated) {
                void saveConversationLocal(convId, 'error')
              }
            })
          }
          streamingId.value = ''
          if (streamHealth.status !== 'recovered') {
            streamHealth.status = 'stalled'
            streamHealth.message = '流式连接异常，已尝试补拉结果'
          }
        },
        onEvent: (event) => {
          markStreamActivity()
          if (event.type === 'model.delta' || event.type === 'model.reasoning.delta') {
            return
          }
          if (event.type === 'run.metadata' && effectiveWorkspace) {
            void syncConversationProjectMeta(
              convId,
              String(event.data?.workspace || effectiveWorkspace)
            )
          }
          flushPendingAnswerChunk()
          chatController.dispatch({ type: 'trace.event', event })
          void appendConversationEvent(
            convId,
            'assistant.trace.event',
            { messageId: msgId, event },
            { deferPersist: true }
          )
        },
        onThinking: sendOptions.enableThinking
          ? (thinking) => {
              markStreamActivity()
              if (isAgentProcessing.value) {
                // agent 处理期间：主对话 thinking 不追加到 segments，内容已通过 onAgentChunk 处理
                return
              }
              flushPendingAnswerChunk()
              const action = { type: 'reasoning.chunk' as const, chunk: thinking }
              chatController.dispatch(action)
              void appendAssistantAction(action, { deferPersist: true })
            }
          : undefined,
        onToolCalls: (calls) => {
          markStreamActivity()
          flushPendingAnswerChunk()
          const action = { type: 'tool.calls' as const, calls }
          chatController.dispatch(action)
          void appendAssistantAction(action, { deferPersist: true })
        },
        onToolResult: (result: any) => {
          markStreamActivity()
          flushPendingAnswerChunk()
          const action = { type: 'tool.result' as const, result }
          chatController.dispatch(action)
          void appendAssistantAction(action, { deferPersist: true })
        },
        onApprovalRequired: (approval) => {
          markStreamActivity()
          flushPendingAnswerChunk()
          pendingApprovals.set(approval.approvalId, {
            callId: approval.callId,
            name: approval.name,
            args: approval.args || {},
            risk: approval.risk,
            previewChange: approval.previewChange,
            previewError: approval.previewError,
            readOnly: approval.readOnly
          })
          if (isApprovalRemembered(approval)) {
            const requiredAction = { type: 'tool.approval.required' as const, approval }
            const patchAction = {
              type: 'approval.patch',
              approvalId: approval.approvalId,
              callId: approval.callId,
              patch: {
                status: 'running',
                approved: true,
                approvalRemembered: true,
                risk: approval.risk,
                previewChange: approval.previewChange,
                previewError: approval.previewError
              }
            } as const
            chatController.dispatch(requiredAction)
            chatController.dispatch(patchAction)
            void appendAssistantAction(requiredAction, { deferPersist: true })
            void appendAssistantAction(patchAction, { deferPersist: true })
            void resolveToolApproval(approval.approvalId, true, true)
            return 'pending'
          }
          const action = { type: 'tool.approval.required' as const, approval }
          chatController.dispatch(action)
          void appendAssistantAction(action, { deferPersist: true })
          return 'pending'
        },
        onApprovalResolved: (approval) => {
          markStreamActivity()
          flushPendingAnswerChunk()
          pendingApprovals.delete(approval.approvalId)
          const action = { type: 'tool.approval.resolved' as const, approval }
          chatController.dispatch(action)
          void appendAssistantAction(action, { deferPersist: true })
        },
        onAskRequired: (ask) => {
          markStreamActivity()
          flushPendingAnswerChunk()
          pendingAsks.set(ask.askId, {
            callId: ask.callId,
            name: ask.name,
            questions: ask.questions
          })
          const action = { type: 'tool.ask.required' as const, ask }
          chatController.dispatch(action)
          void appendAssistantAction(action, { deferPersist: true })
        },
        onAskResolved: (ask) => {
          markStreamActivity()
          flushPendingAnswerChunk()
          pendingAsks.delete(ask.askId)
          const action = { type: 'tool.ask.resolved' as const, ask }
          chatController.dispatch(action)
          void appendAssistantAction(action, { deferPersist: true })
        },
        onUsage: (usage, context, meta) => {
          markStreamActivity()
          flushPendingAnswerChunk()
          const action = {
            type: 'usage' as const,
            usage: usage || {},
            context: context || {},
            meta: meta || {}
          }
          chatController.dispatch(action)
          void appendAssistantAction(action, { deferPersist: true })
        },
        onAgentProcessingStart: () => {
          markStreamActivity()
          flushPendingAnswerChunk()
          isAgentProcessing.value = true
        },
        onAgentProcessingEnd: () => {
          markStreamActivity()
          flushPendingAnswerChunk()
          isAgentProcessing.value = false
        },
        onAgentChunk: (ac) => {
          markStreamActivity()
          flushPendingAnswerChunk()
          const action = { type: 'agent.chunk' as const, chunk: ac }
          chatController.dispatch(action)
          void appendAssistantAction(action, { deferPersist: true })
        }
      }
    )
  }

  const regenerateMessage = async (msg: any) => {
    const msgIndex = messages.value.findIndex((m) => m.id === msg.id)
    if (msgIndex === -1) return

    let userMsgIndex = msgIndex - 1
    while (userMsgIndex >= 0 && messages.value[userMsgIndex].role !== 'user') {
      userMsgIndex--
    }
    if (userMsgIndex < 0) return

    const userMsgContent = messages.value[userMsgIndex].content

    messages.value = messages.value.slice(0, userMsgIndex)

    await sendMessage(userMsgContent)
  }

  const deleteMessage = async (msg: any) => {
    try {
      await appendConversationEvent(
        msg.conversationId || currentConvId.value,
        'message.deleted',
        { messageId: msg.id },
        { awaitPersist: true, refreshList: true }
      )
      messages.value = messages.value.filter((m) => m.id !== msg.id)
    } catch (error) {
      console.error('删除消息失败:', error)
    }
  }

  onUnmounted(() => {
    resetStreamHealth()
    void cleanupCurrentEmptyConversation()
  })

  return {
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
    messagesLoading,
    isGenerating,
    isAgentProcessing,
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
    refreshLocalSavedMessages: refreshDebugTrace,
    recoverStreamingRun,
    hydrateRunTrace,
    cleanupCurrentEmptyConversation,
    getEffectiveRuntimePolicy
  }
}
