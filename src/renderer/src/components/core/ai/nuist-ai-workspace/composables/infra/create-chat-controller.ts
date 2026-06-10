import { syncAssistantMessageEvents } from '../../composables/infra/message-events'
import type { ChatControllerAction, ChatControllerBindings } from './chat-controller-types'
import { isInternalTimelineTool } from '../../composables/infra/message-events'
import { collectLatestTodos } from '../features/todo-items'
import { createAiAnswerSegmentHelpers } from '../../composables/infra/answer-segments'
import { isPlaceholderAssistantContent } from '../../composables/infra/assistant-content'
import {
  LOCAL_TOOL_CATEGORY_MAP,
  LOCAL_TOOL_ICON_MAP,
  isAskToolName,
  isTaskToolName,
  isTerminalToolName,
  normalizeExitCode
} from './tool-metadata'
import { createTracePreview, synthesizeTraceEventsFromSegments } from './trace-events'
import {
  aggregateUsageRounds,
  getContextUsedTokens,
  getContextWindowTokens,
  mergeContextSnapshot,
  normalizeUsagePayload
} from './run-usage'

export { isPlaceholderAssistantContent } from '../../composables/infra/assistant-content'
export { isTerminalToolName } from './tool-metadata'

export function createChatController(bindings: ChatControllerBindings) {
  let forceNewAnswerSegment = false

  const getStreamingMessage = () => {
    const idx = bindings.messages.value.findIndex(
      (message) => message.id === bindings.streamingId.value
    )
    return idx === -1 ? null : bindings.messages.value[idx]
  }

  const syncMessageEvents = (message: any) => {
    syncAssistantMessageEvents(message)
  }

  const setMessageSegments = (message: any, segments: any[]) => {
    message.segments = [...segments]
    syncMessageEvents(message)
  }

  const { appendAnswerChunk, buildContentFromAnswerSegments } = createAiAnswerSegmentHelpers({
    forceNew: () => forceNewAnswerSegment,
    consumeForceNew: () => {
      forceNewAnswerSegment = false
    },
    setSegments: setMessageSegments,
    isIgnoredContent: isPlaceholderAssistantContent
  })

  const setCurrentTraceFromMessages = () => {
    const latestAssistant = [...bindings.messages.value]
      .reverse()
      .find(
        (message) =>
          message.role === 'assistant' &&
          (Array.isArray(message.agentEvents) || Array.isArray(message.segments))
      )
    bindings.localAgentEvents.value = latestAssistant?.agentEvents?.length
      ? [...latestAssistant.agentEvents]
      : synthesizeTraceEventsFromSegments(latestAssistant)
    bindings.localAgentDebug.lastEventType =
      bindings.localAgentEvents.value[bindings.localAgentEvents.value.length - 1]?.type || ''
    const runMeta = latestAssistant?.runMeta || {}
    const usage = runMeta.usageTotal || latestAssistant?.usage || runMeta.usage || {}
    bindings.localAgentDebug.promptTokens =
      Number(usage.prompt_tokens ?? runMeta.totalPromptTokens ?? runMeta.promptTokens) || 0
    bindings.localAgentDebug.completionTokens =
      Number(
        usage.completion_tokens ?? runMeta.totalCompletionTokens ?? runMeta.completionTokens
      ) || 0
    bindings.localAgentDebug.reasoningTokens =
      Number(usage.reasoning_tokens ?? runMeta.totalReasoningTokens ?? runMeta.reasoningTokens) || 0
    bindings.localAgentDebug.totalTokens =
      Number(usage.total_tokens ?? runMeta.totalRunTokens ?? runMeta.totalTokens) || 0
    syncDebugContext(runMeta.context, latestAssistant?.usage || runMeta.usage)
    bindings.localAgentDebug.runDurationMs = Number(runMeta.durationMs) || 0
    bindings.localAgentDebug.reasoningEffort = String(runMeta.reasoningEffort || '')
  }

  const syncDebugContext = (context: Record<string, any> = {}, usage: Record<string, any> = {}) => {
    const usedTokens = getContextUsedTokens(context, usage)
    const windowTokens = getContextWindowTokens(context)
    const ratio =
      windowTokens > 0
        ? usedTokens / windowTokens
        : Number(context.estimatedContextRatio ?? context.contextRatio) || 0
    bindings.localAgentDebug.contextUsedTokens = usedTokens
    bindings.localAgentDebug.contextWindowTokens = windowTokens
    bindings.localAgentDebug.contextSource =
      String(
        context.tokenSource ||
          (Number(context.measuredPromptTokens) || Number(usage.prompt_tokens ?? usage.input_tokens)
            ? 'usage'
            : 'estimate')
      ) || 'estimate'
    bindings.localAgentDebug.contextSnapshotStatus = String(
      context.contextSnapshotStatus ||
        context.snapshotStatus ||
        (bindings.localAgentDebug.contextSource === 'usage' ? 'measured' : 'estimated')
    )
    bindings.localAgentDebug.estimatedContextTokens = usedTokens
    bindings.localAgentDebug.contextRatio = ratio
  }

  const getUsageRecordKey = (
    usage: Record<string, any>,
    context: Record<string, any> | undefined,
    meta: Record<string, any> = {}
  ) => {
    const runId = String(meta.runId || usage.runId || '').trim()
    const round = meta.round ?? usage.round
    const parentCallId = String(meta.parentCallId || usage.parentCallId || '').trim()
    if (runId && round !== undefined && round !== null) {
      return [runId, round, parentCallId].filter((item) => item !== '').join(':')
    }
    return JSON.stringify({
      usage,
      context,
      parentCallId
    })
  }

  const refreshDebugUsage = (usageTotal: Record<string, any>) => {
    bindings.localAgentDebug.promptTokens = Number(usageTotal.prompt_tokens) || 0
    bindings.localAgentDebug.completionTokens = Number(usageTotal.completion_tokens) || 0
    bindings.localAgentDebug.reasoningTokens = Number(usageTotal.reasoning_tokens) || 0
    bindings.localAgentDebug.totalTokens = Number(usageTotal.total_tokens) || 0
    bindings.localAgentDebug.cacheHitTokens = Number(usageTotal.prompt_cache_hit_tokens) || 0
    bindings.localAgentDebug.cacheMissTokens = Number(usageTotal.prompt_cache_miss_tokens) || 0
    bindings.localAgentDebug.cacheWriteTokens = Number(usageTotal.prompt_cache_write_tokens) || 0
  }

  const applyUsageToMessage = (
    message: any,
    usage: Record<string, any>,
    context?: Record<string, any>,
    meta: Record<string, any> = {}
  ) => {
    message.runMeta = message.runMeta || {}
    const parentCallId = String(meta.parentCallId || usage.parentCallId || '').trim()
    const isChildAgentUsage = Boolean(parentCallId)
    const usageKey = getUsageRecordKey(usage, context, meta)
    const usageList = Array.isArray(message.runMeta?.usageRounds)
      ? [...message.runMeta.usageRounds]
      : []
    const existingIndex = usageList.findIndex((item: any) => item?._usageKey === usageKey)
    const nextUsage = {
      ...normalizeUsagePayload(usage),
      _usageKey: usageKey,
      runId: meta.runId ?? usage.runId,
      round: meta.round ?? usage.round,
      parentCallId: parentCallId || undefined
    }
    if (existingIndex >= 0) {
      usageList[existingIndex] = {
        ...usageList[existingIndex],
        ...nextUsage
      }
    } else {
      usageList.push(nextUsage)
    }
    const usageTotal = aggregateUsageRounds(usageList)
    message.usage = nextUsage
    message.total_tokens = usageTotal.total_tokens
    message.prompt_tokens = usageTotal.prompt_tokens
    message.completion_tokens = usageTotal.completion_tokens
    message.reasoning_tokens = usageTotal.reasoning_tokens
    const nextContext =
      !isChildAgentUsage && context
        ? mergeContextSnapshot(message.runMeta?.context || {}, context, nextUsage)
        : message.runMeta?.context
    if (nextContext) {
      const usedTokens = getContextUsedTokens(nextContext, nextUsage)
      const windowTokens = getContextWindowTokens(nextContext)
      nextContext.estimatedContextRatio =
        windowTokens > 0
          ? usedTokens / windowTokens
          : Number(nextContext.estimatedContextRatio) || undefined
      nextContext.tokenSource =
        nextContext.tokenSource || (Number(nextContext.measuredPromptTokens) ? 'usage' : 'estimate')
      nextContext.contextSnapshotStatus = Number(nextContext.measuredPromptTokens)
        ? 'measured'
        : nextContext.contextSnapshotStatus || nextContext.snapshotStatus || 'estimated'
    }
    message.runMeta = {
      ...message.runMeta,
      usage: nextUsage,
      usageRounds: usageList,
      usageTotal,
      context: nextContext || message.runMeta.context,
      promptTokens: usageTotal.prompt_tokens,
      completionTokens: usageTotal.completion_tokens,
      reasoningTokens: usageTotal.reasoning_tokens,
      totalTokens: usageTotal.total_tokens,
      totalPromptTokens: usageTotal.prompt_tokens,
      totalCompletionTokens: usageTotal.completion_tokens,
      totalReasoningTokens: usageTotal.reasoning_tokens,
      totalRunTokens: usageTotal.total_tokens,
      totalCacheHitTokens: usageTotal.prompt_cache_hit_tokens,
      totalCacheMissTokens: usageTotal.prompt_cache_miss_tokens,
      totalCacheWriteTokens: usageTotal.prompt_cache_write_tokens,
      cacheHitRatio: usageTotal.prompt_cache_hit_ratio
    }
    refreshDebugUsage(usageTotal)
    if (!isChildAgentUsage) {
      syncDebugContext(nextContext || {}, nextUsage)
    }
  }

  const updateRunMetaFromEvent = (message: any, event: { type: string; data: any }) => {
    const data = event.data || {}
    if (event.type === 'run.metadata') {
      message.runId = data.runId || message.runId
      const context = mergeContextSnapshot(message.runMeta?.context || {}, data.context || {})
      message.runMeta = {
        ...(message.runMeta || {}),
        runId: data.runId,
        planMode: data.planMode,
        provider: data.provider,
        tools: data.tools || [],
        toolPermissionMode: data.toolPermissionMode,
        terminalPermission: data.terminalPermission,
        workspace: data.workspace,
        sandboxWorkspace: data.sandboxWorkspace,
        reasoningEffort: data.reasoningEffort || bindings.aiSettings.reasoningEffort,
        context,
        startedAt: data.createdAt
      }
      syncDebugContext(context)
      bindings.localAgentDebug.reasoningEffort =
        data.reasoningEffort || bindings.aiSettings.reasoningEffort
      return
    }
    if (event.type === 'model.usage') {
      applyUsageToMessage(message, data.usage || {}, data.context, {
        runId: data.runId || message.runMeta?.runId,
        round: data.round,
        parentCallId: data.parentCallId
      })
      return
    }
    if (event.type === 'context.compaction.done') {
      const compactions = Array.isArray(message.runMeta?.compactions)
        ? [...message.runMeta.compactions]
        : []
      compactions.push(data)
      message.runMeta = {
        ...(message.runMeta || {}),
        compactions,
        latestCompaction: data,
        context: data.after || message.runMeta?.context
      }
      syncDebugContext(data.after || message.runMeta?.context)
      return
    }
    if (event.type === 'run.notice') {
      const notices = Array.isArray(message.runMeta?.notices) ? [...message.runMeta.notices] : []
      notices.push(data)
      message.runMeta = {
        ...(message.runMeta || {}),
        notices
      }
      return
    }
    if (event.type === 'run.completed') {
      const startedAt = message.runMeta?.startedAt ? Date.parse(message.runMeta.startedAt) : 0
      const completedAt = data.completedAt || new Date().toISOString()
      const durationMs = startedAt ? Math.max(0, Date.parse(completedAt) - startedAt) : undefined
      message.runMeta = {
        ...(message.runMeta || {}),
        status: 'completed',
        completedAt,
        durationMs
      }
      message.duration_ms = durationMs
      bindings.localAgentDebug.runDurationMs = durationMs || 0
      return
    }
    if (event.type === 'run.failed') {
      message.runMeta = {
        ...(message.runMeta || {}),
        status: 'failed',
        failedAt: data.failedAt,
        error: data.error
      }
      return
    }
    if (event.type === 'run.cancelled') {
      message.runMeta = {
        ...(message.runMeta || {}),
        status: 'cancelled',
        cancelledAt: data.cancelledAt
      }
    }
  }

  const normalizeToolCall = (call: any) => {
    const name = String(call?.name || call?.modelName || call?.function?.name || 'tool')
    return {
      ...call,
      id: call.id || call.callId || `tool-${Date.now()}-${Math.random()}`,
      name,
      label: call.label || name,
      icon: call.icon || LOCAL_TOOL_ICON_MAP[name] || 'tools',
      category: call.category || LOCAL_TOOL_CATEGORY_MAP[name] || 'other',
      arguments: call.arguments || call.args || {},
      status: call.status || 'running',
      readOnly: call.readOnly,
      parentCallId: call.parentCallId,
      askId: call.askId,
      questions: Array.isArray(call.questions) ? call.questions : undefined,
      answers: Array.isArray(call.answers) ? call.answers : undefined,
      agentName: call.agentName || call.agent_name,
      agentResult: call.agentResult,
      agentMessages: Array.isArray(call.agentMessages) ? call.agentMessages : undefined,
      thinkingTime: call.thinkingTime ?? call.thinking_time,
      toolDuration: call.toolDuration ?? call.tool_duration,
      totalTime: call.totalTime ?? call.total_time,
      toolCallsDetail: Array.isArray(call.toolCallsDetail)
        ? call.toolCallsDetail
        : Array.isArray(call.tool_calls_detail)
          ? call.tool_calls_detail
          : undefined,
      tokenUsage: call.tokenUsage || call.token_usage,
      jobId: call.jobId || call.job_id,
      background: call.background,
      subCalls: Array.isArray(call.subCalls)
        ? call.subCalls.map((item: any) => normalizeToolCall(item))
        : undefined,
      _expanded: call._expanded ?? (isAskToolName(name) || isTaskToolName(name))
    }
  }

  const findToolCallRef = (
    calls: any[],
    callId: string
  ): { calls: any[]; index: number; call: any } | null => {
    for (let index = 0; index < calls.length; index += 1) {
      const call = calls[index]
      if (String(call?.id || '') === callId) {
        return { calls, index, call }
      }
      const subCalls = Array.isArray(call?.subCalls) ? call.subCalls : []
      const nested = findToolCallRef(subCalls, callId)
      if (nested) return nested
    }
    return null
  }

  const findToolCallRefByApproval = (
    calls: any[],
    approvalId: string
  ): { calls: any[]; index: number; call: any } | null => {
    for (let index = 0; index < calls.length; index += 1) {
      const call = calls[index]
      if (String(call?.approvalId || '') === approvalId) {
        return { calls, index, call }
      }
      const subCalls = Array.isArray(call?.subCalls) ? call.subCalls : []
      const nested = findToolCallRefByApproval(subCalls, approvalId)
      if (nested) return nested
    }
    return null
  }

  const findToolCallRefByAsk = (
    calls: any[],
    askId: string
  ): { calls: any[]; index: number; call: any } | null => {
    for (let index = 0; index < calls.length; index += 1) {
      const call = calls[index]
      if (String(call?.askId || '') === askId) {
        return { calls, index, call }
      }
      const subCalls = Array.isArray(call?.subCalls) ? call.subCalls : []
      const nested = findToolCallRefByAsk(subCalls, askId)
      if (nested) return nested
    }
    return null
  }

  const findToolCallInSegments = (
    segments: any[],
    callId: string
  ): { segment: any; calls: any[]; index: number; call: any } | null => {
    for (const segment of segments) {
      if (segment.type !== 'tool') continue
      const result = findToolCallRef(segment.calls || [], callId)
      if (result) return { segment, ...result }
    }
    return null
  }

  const upsertSubToolCall = (parentCallId: string, call: any) => {
    const message = getStreamingMessage()
    if (!message) return null
    const normalized = normalizeToolCall(call)
    if (isInternalTimelineTool(normalized.name)) return null

    const segments = message.segments || []
    const parentRef = findToolCallInSegments(segments, parentCallId)
    if (!parentRef) return null

    const subCalls = Array.isArray(parentRef.call.subCalls) ? [...parentRef.call.subCalls] : []
    const existingIndex = subCalls.findIndex((item: any) => item.id === normalized.id)
    if (existingIndex >= 0) {
      subCalls[existingIndex] = { ...subCalls[existingIndex], ...normalized }
    } else {
      subCalls.push(normalized)
    }
    parentRef.call.subCalls = subCalls
    parentRef.call._expanded = true
    parentRef.call.status =
      parentRef.call.status === 'done' || parentRef.call.status === 'error'
        ? parentRef.call.status
        : 'running'
    parentRef.calls[parentRef.index] = { ...parentRef.call }
    parentRef.segment.calls = [...parentRef.segment.calls]
    setMessageSegments(message, segments)
    return normalized
  }

  const syncLatestTodosFromMessage = (message: any) => {
    if (!message) return
    const nextTodos = collectLatestTodos([message])
    if (nextTodos.length || !bindings.latestTodos.value.length) {
      bindings.latestTodos.value = nextTodos
    }
  }

  const upsertToolSegment = (call: any) => {
    if (isInternalTimelineTool(call?.name)) return null
    const message = getStreamingMessage()
    if (!message) return null

    const normalized = normalizeToolCall(call)
    if (normalized.parentCallId) {
      const subCall = upsertSubToolCall(String(normalized.parentCallId), normalized)
      if (subCall) return subCall
    }
    const segments = message.segments || []
    for (const segment of segments) {
      if (segment.type !== 'tool') continue
      const calls = segment.calls || []
      const existIndex = calls.findIndex((item: any) => item.id === normalized.id)
      if (existIndex === -1) continue
      calls[existIndex] = { ...calls[existIndex], ...normalized }
      segment.calls = [...calls]
      setMessageSegments(message, segments)
      return normalized
    }

    let segment = segments.length > 0 ? segments[segments.length - 1] : null
    if (!segment || segment.type !== 'tool' || segment.source !== 'local-agent') {
      const previousToolCount = segments.filter((item: any) => item.type === 'tool').length
      const lastAnswer = [...segments].reverse().find((item: any) => item.type === 'answer')
      segment = {
        _id: Date.now() + Math.random(),
        type: 'tool',
        source: 'local-agent',
        label:
          previousToolCount > 0 || lastAnswer?.content
            ? `宸ュ叿璋冪敤 ${previousToolCount + 1}`
            : '宸ュ叿璋冪敤',
        calls: [],
        showToolCalls: true
      }
      segments.push(segment)
    }

    const calls = segment.calls || []
    calls.push(normalized)
    segment.calls = [...calls]
    setMessageSegments(message, segments)
    return normalized
  }

  const updateToolCall = (callId: string, patch: Record<string, any>) => {
    const message = getStreamingMessage()
    if (!message) return

    const segments = message.segments || []
    const ref = findToolCallInSegments(segments, callId)
    if (ref) {
      ref.calls[ref.index] = { ...ref.call, ...patch }
      ref.segment.calls = [...ref.segment.calls]
      setMessageSegments(message, segments)
    }
  }

  const patchToolCall = (callId: string, patch: Record<string, any>): boolean => {
    const message = getStreamingMessage()
    if (!message) return false

    const segments = message.segments || []
    const ref = findToolCallInSegments(segments, callId)
    if (!ref) return false

    ref.calls[ref.index] = { ...ref.call, ...patch }
    ref.segment.calls = [...ref.segment.calls]
    setMessageSegments(message, segments)
    return true
  }

  const findLatestTaskCall = (): any | null => {
    const message = getStreamingMessage()
    if (!message) return null
    const segments = message.segments || []
    for (let segmentIndex = segments.length - 1; segmentIndex >= 0; segmentIndex -= 1) {
      const segment = segments[segmentIndex]
      if (segment?.type !== 'tool') continue
      const calls = segment.calls || []
      for (let callIndex = calls.length - 1; callIndex >= 0; callIndex -= 1) {
        const call = calls[callIndex]
        if (isTaskToolName(call?.name)) return call
      }
    }
    return null
  }

  const getAgentParentCallId = (payload: any): string => {
    const direct = String(payload?.parentCallId || payload?.parent_call_id || '').trim()
    if (direct) return direct
    const latestTask = findLatestTaskCall()
    return String(latestTask?.id || '').trim()
  }

  const patchTaskAgentCall = (parentCallId: string, patch: Record<string, any>): boolean => {
    if (!parentCallId) return false
    const nextPatch = {
      ...patch,
      status:
        patch.status ||
        (patch.agentResult || patch.result || patch.background === true ? 'done' : 'running'),
      _expanded: patch._expanded ?? false
    }
    return patchToolCall(parentCallId, nextPatch)
  }

  const appendAgentMessageToTask = (parentCallId: string, chunk: any): boolean => {
    if (!parentCallId) return false
    const message = getStreamingMessage()
    if (!message) return false
    const segments = message.segments || []
    const ref = findToolCallInSegments(segments, parentCallId)
    if (!ref) return false

    const agentMessages = Array.isArray(ref.call.agentMessages) ? [...ref.call.agentMessages] : []
    if (chunk.type === 'thinking') {
      const last = agentMessages.length > 0 ? agentMessages[agentMessages.length - 1] : null
      if (last && last.role === 'assistant' && last.reasoning_content !== undefined) {
        last.reasoning_content = (last.reasoning_content || '') + chunk.data
      } else {
        agentMessages.push({
          role: 'assistant',
          reasoning_content: chunk.data,
          content: '',
          isAgentThinking: true
        })
      }
    } else if (chunk.type === 'assistant_msg') {
      const last = agentMessages.length > 0 ? agentMessages[agentMessages.length - 1] : null
      if (
        last &&
        last.role === 'assistant' &&
        !last.content &&
        last.reasoning_content !== undefined
      ) {
        Object.assign(last, chunk.data)
      } else {
        agentMessages.push(chunk.data)
      }
    } else if (chunk.type === 'tool_calls') {
      if (agentMessages.length > 0) {
        const last = agentMessages[agentMessages.length - 1]
        if (last.role === 'assistant' && !last.tool_calls) {
          last.tool_calls = chunk.data
        }
      }
    } else if (chunk.type === 'tool_result') {
      agentMessages.push({
        role: 'tool',
        tool_call_id: chunk.data.id || chunk.data.name,
        content: chunk.data.content
      })
    }

    ref.calls[ref.index] = {
      ...ref.call,
      agentName: chunk.agent_name || ref.call.agentName,
      agentMessages,
      status:
        ref.call.status === 'done' || ref.call.status === 'error' ? ref.call.status : 'running',
      _expanded: true
    }
    ref.segment.calls = [...ref.segment.calls]
    setMessageSegments(message, segments)
    return true
  }

  const shouldMarkToolStopped = (call: any) =>
    (call?.status === undefined || call?.status === 'running') && call?.result === undefined

  const settleRunningToolCalls = (calls: any[]): { calls: any[]; changed: boolean } => {
    let changed = false
    const nextCalls = (calls || []).map((call) => {
      let nextCall = call
      if (shouldMarkToolStopped(call)) {
        nextCall = { ...nextCall, status: 'stopped' }
        changed = true
      }

      if (Array.isArray(call?.subCalls) && call.subCalls.length) {
        const settled = settleRunningToolCalls(call.subCalls)
        if (settled.changed) {
          nextCall = { ...nextCall, subCalls: settled.calls }
          changed = true
        }
      }

      return nextCall
    })
    return { calls: nextCalls, changed }
  }

  const settleRunningSegments = (segments: any[]): any[] => {
    return (segments || []).map((segment) => {
      if (
        segment?.type === 'terminal' &&
        (segment.status === undefined || segment.status === 'running')
      ) {
        return { ...segment, status: 'stopped' }
      }

      if (segment?.type === 'tool' && Array.isArray(segment.calls)) {
        const settled = settleRunningToolCalls(segment.calls)
        if (settled.changed) {
          return { ...segment, calls: settled.calls }
        }
      }

      return segment
    })
  }

  const upsertTerminalSegment = (call: any) => {
    if (call?.parentCallId) {
      upsertToolSegment({
        ...call,
        category: call.category || 'terminal',
        icon: call.icon || LOCAL_TOOL_ICON_MAP[call.name] || 'terminal-box'
      })
      return
    }
    const message = getStreamingMessage()
    if (!message) return

    const args = call.arguments || call.args || {}
    const segments = message.segments || []
    const toolCallId = call.id || call.callId
    const existIndex = segments.findIndex(
      (item: any) => item.type === 'terminal' && item.toolCallId === toolCallId
    )
    const nextSegment = {
      _id: existIndex >= 0 ? segments[existIndex]._id : Date.now() + Math.random(),
      ...(existIndex >= 0 ? segments[existIndex] : {}),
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
      segments[existIndex] = nextSegment
    } else {
      segments.push(nextSegment)
    }
    setMessageSegments(message, segments)
  }

  const updateTerminalCall = (callId: string, patch: Record<string, any>) => {
    const message = getStreamingMessage()
    if (!message) return

    const segments = message.segments || []
    const segIndex = segments.findIndex(
      (item: any) => item.type === 'terminal' && item.toolCallId === callId
    )
    if (segIndex === -1) return
    segments[segIndex] = { ...segments[segIndex], ...patch }
    setMessageSegments(message, segments)
  }

  const updateTerminalSegment = (callId: string, result: any) => {
    const message = getStreamingMessage()
    if (!message) return false

    const data = result?.raw || result
    const exitCode = normalizeExitCode(data?.exit_code ?? data?.exitCode)
    const durationMs = data?.duration_ms ?? data?.durationMs
    const segments = message.segments || []
    const segIndex = segments.findIndex(
      (item: any) => item.type === 'terminal' && item.toolCallId === callId
    )
    if (segIndex === -1) {
      const patchedStatus =
        data?.ok === false || (exitCode !== null && exitCode !== 0) ? 'error' : 'done'
      const content = JSON.stringify(data, null, 2)
      const before = JSON.stringify(segments)
      updateToolCall(callId, {
        result: content,
        raw: data,
        status: patchedStatus,
        duration: durationMs ? durationMs / 1000 : undefined
      })
      return JSON.stringify(segments) !== before
    }

    segments[segIndex] = {
      ...segments[segIndex],
      status: data?.ok === false || (exitCode !== null && exitCode !== 0) ? 'error' : 'done',
      output: data?.stdout || data?.output || '',
      stderr: data?.stderr || data?.error || '',
      exitCode,
      duration: durationMs ? durationMs / 1000 : undefined
    }
    setMessageSegments(message, segments)
    return true
  }

  const updateApprovalStatus = (
    approvalId: string,
    patch: Record<string, any>,
    callId?: string
  ) => {
    const message = getStreamingMessage()
    if (!message) return

    const segments = message.segments || []
    for (const segment of segments) {
      if (
        segment.type === 'terminal' &&
        (segment.approvalId === approvalId || segment.toolCallId === callId)
      ) {
        Object.assign(segment, patch)
        setMessageSegments(message, segments)
        return
      }
      if (segment.type !== 'tool') continue
      const byCallId = callId ? findToolCallRef(segment.calls || [], callId) : null
      const byApproval = byCallId || findToolCallRefByApproval(segment.calls || [], approvalId)
      if (!byApproval) continue
      byApproval.calls[byApproval.index] = { ...byApproval.call, ...patch }
      segment.calls = [...(segment.calls || [])]
      setMessageSegments(message, segments)
      return
    }
  }

  const ensureApprovalTarget = (approval: any) => {
    if (isTerminalToolName(approval.name)) {
      upsertTerminalSegment({
        id: approval.callId,
        name: approval.name,
        arguments: approval.args || {},
        status: 'approval_required',
        approvalId: approval.approvalId,
        risk: approval.risk,
        previewChange: approval.previewChange,
        previewError: approval.previewError,
        readOnly: approval.readOnly,
        parentCallId: approval.parentCallId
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
      previewError: approval.previewError,
      readOnly: approval.readOnly,
      parentCallId: approval.parentCallId
    })
  }

  const ensureAskTarget = (ask: any) => {
    upsertToolSegment({
      id: ask.callId,
      name: ask.name || 'ask',
      label: '询问用户',
      icon: LOCAL_TOOL_ICON_MAP.ask,
      category: 'interaction',
      arguments: ask.args || {},
      status: 'ask_required',
      askId: ask.askId,
      questions: Array.isArray(ask.questions) ? ask.questions : [],
      readOnly: ask.readOnly,
      parentCallId: ask.parentCallId,
      _expanded: true
    })
  }

  const patchAskById = (askId: string, patch: Record<string, any>) => {
    const message = getStreamingMessage()
    if (!message) return
    const segments = message.segments || []
    for (const segment of segments) {
      if (segment.type !== 'tool') continue
      const ref = findToolCallRefByAsk(segment.calls || [], askId)
      if (!ref) continue
      ref.calls[ref.index] = { ...ref.call, ...patch }
      segment.calls = [...(segment.calls || [])]
      setMessageSegments(message, segments)
      return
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
          label: event.data?.hasToolCalls ? '过程回复' : '最终回答'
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
            label: '鍥炲'
          }
        ]
      : []
  }

  const getMessageRunId = (message: any) => {
    const direct = String(message?.runMeta?.runId || message?.runId || '').trim()
    if (direct) return direct
    const events = Array.isArray(message?.agentEvents)
      ? message.agentEvents
      : Array.isArray(message?.runTrace?.events)
        ? message.runTrace.events
        : []
    const event = events.find((item: any) => item?.data?.runId || item?.runId)
    return String(event?.data?.runId || event?.runId || '').trim()
  }

  const isRunTraceComplete = (message: any) => {
    const events = Array.isArray(message?.agentEvents)
      ? message.agentEvents
      : Array.isArray(message?.runTrace?.events)
        ? message.runTrace.events
        : []
    return (
      events.some((event: any) => event.type === 'run.metadata') &&
      Boolean(message?.runMeta?.context)
    )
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

  const hydrateMessageTrace = (message: any, events: any[]) => {
    if (!message) return
    message.agentEvents = events
    message.runTrace = {
      version: 1,
      events,
      updatedAt: new Date().toISOString()
    }
    message.runMeta = {
      ...(message.runMeta || {}),
      runId: getMessageRunId(message)
    }
    for (const event of events) {
      updateRunMetaFromEvent(message, { type: event.type, data: event.data })
    }
    const previousStreamingId = bindings.streamingId.value
    bindings.streamingId.value = message.id
    for (const event of events) {
      projectTraceEventToTimeline({ type: event.type, data: event.data })
    }
    bindings.streamingId.value = previousStreamingId
    if (
      !message.segments?.some((segment: any) => segment.type === 'thinking') &&
      events.some((event) => event.type === 'model.reasoning.delta')
    ) {
      const thinkingContent = events
        .filter((event) => event.type === 'model.reasoning.delta')
        .map((event) => String(event.data?.content || ''))
        .join('')
      if (thinkingContent.trim()) {
        setMessageSegments(message, [
          ...(message.segments || []),
          {
            _id: `${message.id}-hydrated-thinking`,
            type: 'thinking',
            thinkingContent,
            showThinking: false
          }
        ])
      }
    }
    const eventContent = buildContentFromEvents(events)
    if (!message.content && eventContent) {
      message.content = eventContent
    }
    if (!message.segments?.some((segment: any) => segment.type === 'answer')) {
      const answerSegments = buildAnswerSegmentsFromEvents(events)
      if (answerSegments.length) {
        setMessageSegments(message, [...(message.segments || []), ...answerSegments])
        if (!message.content) {
          message.content = answerSegments
            .map((segment) => String(segment.content || '').trim())
            .filter(Boolean)
            .join('\n\n')
        }
      }
    }
    syncMessageEvents(message)
    if (message.id === bindings.streamingId.value) {
      bindings.localAgentEvents.value = [...events]
      setCurrentTraceFromMessages()
    }
    syncLatestTodosFromMessage(message)
  }

  const projectTraceEventToTimeline = (event: { type: string; data: any }) => {
    const data = event.data || {}
    if (event.type === 'tool.batch.started') {
      const calls = Array.isArray(data.calls)
        ? data.calls.map((item: any) => ({
            id: item.callId,
            name: item.name,
            label: item.label,
            icon: item.icon,
            category: item.category,
            arguments: item.args || {},
            round: item.round ?? data.round,
            index: item.index,
            total: item.total,
            readOnly: item.readOnly,
            parentCallId: item.parentCallId
          }))
        : []
      if (calls.length) dispatch({ type: 'tool.calls', calls })
      return
    }

    if (event.type === 'tool.call.started') {
      dispatch({
        type: 'tool.calls',
        calls: [
          {
            id: data.callId,
            name: data.name,
            label: data.label,
            icon: data.icon,
            category: data.category,
            arguments: {},
            partial: true,
            status: 'running',
            round: data.round,
            readOnly: data.readOnly,
            parentCallId: data.parentCallId
          }
        ]
      })
      return
    }

    if (event.type === 'tool.call') {
      dispatch({
        type: 'tool.calls',
        calls: [
          {
            id: data.callId,
            name: data.name,
            label: data.label,
            icon: data.icon,
            category: data.category,
            arguments: data.args || {},
            round: data.round,
            index: data.index,
            total: data.total,
            readOnly: data.readOnly,
            parentCallId: data.parentCallId
          }
        ]
      })
      return
    }

    if (event.type === 'tool.result') {
      dispatch({
        type: 'tool.result',
        result: {
          id: data.callId,
          name: data.name,
          content: JSON.stringify(data.result, null, 2),
          raw: data.result,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        }
      })
      return
    }

    if (event.type === 'tool.approval.required') {
      dispatch({
        type: 'tool.approval.required',
        approval: {
          approvalId: data.approvalId,
          callId: data.callId,
          name: data.name,
          args: data.args || {},
          risk: data.risk,
          previewChange: data.previewChange,
          previewError: data.previewError,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        }
      })
      return
    }

    if (event.type === 'tool.approval.resolved') {
      dispatch({
        type: 'tool.approval.resolved',
        approval: {
          approvalId: data.approvalId,
          callId: data.callId,
          name: data.name,
          approved: data.approved,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        }
      })
      return
    }

    if (event.type === 'tool.ask.required') {
      dispatch({
        type: 'tool.ask.required',
        ask: {
          askId: data.askId,
          callId: data.callId,
          name: data.name,
          args: data.args || {},
          questions: Array.isArray(data.questions) ? data.questions : [],
          round: data.round,
          index: data.index,
          total: data.total,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        }
      })
      return
    }

    if (event.type === 'tool.ask.resolved') {
      dispatch({
        type: 'tool.ask.resolved',
        ask: {
          askId: data.askId,
          callId: data.callId,
          name: data.name,
          answers: Array.isArray(data.answers) ? data.answers : [],
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        }
      })
    }
  }

  const dispatch = (action: ChatControllerAction) => {
    if (action.type === 'trace.sync') {
      setCurrentTraceFromMessages()
      const latestAssistant = [...bindings.messages.value]
        .reverse()
        .find((message) => message?.role === 'assistant')
      syncLatestTodosFromMessage(latestAssistant)
      return
    }

    if (action.type === 'todo.seed') {
      const message = getStreamingMessage()
      if (!message || !action.todos.length) return
      const hasTodoSeed = (message.agentEvents || []).some(
        (event: any) => event?.type === 'todo.seed'
      )
      if (hasTodoSeed) return
      const item = {
        type: 'todo.seed',
        data: { todos: action.todos },
        preview: JSON.stringify({ todos: action.todos }).slice(0, 500),
        createdAt: new Date().toISOString()
      }
      bindings.localAgentEvents.value.push(item)
      message.agentEvents = [...bindings.localAgentEvents.value]
      message.runTrace = {
        version: 1,
        events: [...bindings.localAgentEvents.value],
        updatedAt: item.createdAt
      }
      syncLatestTodosFromMessage(message)
      return
    }

    if (action.type === 'trace.event') {
      const item = {
        type: action.event.type,
        data: action.event.data,
        preview: createTracePreview(action.event.data),
        createdAt: new Date().toISOString()
      }
      bindings.localAgentEvents.value.push(item)
      bindings.localAgentDebug.lastEventType = action.event.type
      const message = getStreamingMessage()
      if (message) {
        message.agentEvents = [...bindings.localAgentEvents.value]
        message.runTrace = {
          version: 1,
          events: [...bindings.localAgentEvents.value],
          updatedAt: item.createdAt
        }
        updateRunMetaFromEvent(message, action.event)
        projectTraceEventToTimeline(action.event)
        syncLatestTodosFromMessage(message)
      }
      return
    }

    if (action.type === 'answer.chunk') {
      if (!action.chunk || isPlaceholderAssistantContent(action.chunk)) return
      const message = getStreamingMessage()
      if (!message) return
      appendAnswerChunk(message, action.chunk)
      return
    }

    if (action.type === 'reasoning.chunk') {
      const message = getStreamingMessage()
      if (!message) return
      const segments = message.segments || []
      const last = segments.length > 0 ? segments[segments.length - 1] : null
      if (last && last.type === 'thinking') {
        last.thinkingContent = (last.thinkingContent || '') + action.chunk
      } else {
        segments.push({
          _id: Date.now() + Math.random(),
          type: 'thinking',
          thinkingContent: action.chunk,
          showThinking: true
        })
      }
      setMessageSegments(message, segments)
      return
    }

    if (action.type === 'tool.calls') {
      const visibleCalls = action.calls.filter((call: any) => !isInternalTimelineTool(call.name))
      if (!visibleCalls.length) {
        const message = getStreamingMessage()
        if (message) syncLatestTodosFromMessage(message)
        return
      }
      forceNewAnswerSegment = true
      for (const call of visibleCalls) {
        if (isTerminalToolName(call.name)) {
          upsertTerminalSegment(call)
        } else {
          upsertToolSegment(call)
        }
      }
      const message = getStreamingMessage()
      if (message) {
        setMessageSegments(message, message.segments || [])
        syncLatestTodosFromMessage(message)
      }
      return
    }

    if (action.type === 'tool.result') {
      if (isInternalTimelineTool(action.result.name)) {
        const message = getStreamingMessage()
        if (message) syncLatestTodosFromMessage(message)
        return
      }
      if (
        isTerminalToolName(action.result.name) &&
        updateTerminalSegment(action.result.id, action.result)
      ) {
        return
      }
      const message = getStreamingMessage()
      if (!message) return
      const segments = message.segments || []
      if (action.result.is_agent) {
        const parentCallId = getAgentParentCallId(action.result)
        if (
          patchTaskAgentCall(parentCallId, {
            agentName: action.result.agent_name,
            agentResult: action.result.content,
            result: action.result.content,
            agentMessages: action.result.agent_messages,
            thinkingTime: action.result.thinking_time,
            totalTime: action.result.total_time,
            toolCallsDetail: action.result.tool_calls_detail,
            tokenUsage: action.result.token_usage,
            status: action.result.raw?.ok === false ? 'error' : 'done',
            _expanded: false
          })
        ) {
          syncLatestTodosFromMessage(message)
          return
        }

        for (let index = segments.length - 1; index >= 0; index -= 1) {
          if (
            segments[index].type !== 'agent' ||
            segments[index].agentName !== action.result.agent_name
          )
            continue
          segments[index] = {
            ...segments[index],
            result: action.result.content,
            agentMessages: action.result.agent_messages,
            thinkingTime: action.result.thinking_time,
            totalTime: action.result.total_time,
            toolCallsDetail: action.result.tool_calls_detail,
            tokenUsage: action.result.token_usage
          }
          break
        }
        message.segments = [...segments]
        syncMessageEvents(message)
        syncLatestTodosFromMessage(message)
        return
      }

      const taskRaw = isTaskToolName(action.result.name) ? action.result.raw || {} : null
      updateToolCall(action.result.id, {
        result: action.result.content,
        raw: action.result.raw,
        agentResult: taskRaw && typeof taskRaw.answer === 'string' ? taskRaw.answer : undefined,
        jobId: taskRaw && typeof taskRaw.jobId === 'string' ? taskRaw.jobId : undefined,
        background: taskRaw ? taskRaw.background === true : undefined,
        answers: Array.isArray(action.result.raw?.answers) ? action.result.raw.answers : undefined,
        status:
          action.result.raw?.ok === false
            ? 'error'
            : taskRaw?.background === true && taskRaw?.status === 'running'
              ? 'running'
              : 'done'
      })
      if (action.result.duration !== undefined) {
        for (let index = segments.length - 1; index >= 0; index -= 1) {
          if (segments[index].type !== 'tool') continue
          const ref = findToolCallRef(segments[index].calls || [], action.result.id)
          if (!ref) continue
          segments[index] = { ...segments[index], toolDuration: action.result.duration }
          setMessageSegments(message, segments)
          break
        }
      }
      syncLatestTodosFromMessage(message)
      return
    }

    if (action.type === 'tool.approval.required') {
      ensureApprovalTarget(action.approval)
      const patch = {
        approvalId: action.approval.approvalId,
        risk: action.approval.risk,
        status: 'approval_required',
        previewChange: action.approval.previewChange,
        previewError: action.approval.previewError,
        readOnly: action.approval.readOnly,
        parentCallId: action.approval.parentCallId
      }
      if (isTerminalToolName(action.approval.name)) {
        updateTerminalCall(action.approval.callId, patch)
      } else {
        updateToolCall(action.approval.callId, patch)
      }
      return
    }

    if (action.type === 'tool.approval.resolved') {
      const patch = {
        status: action.approval.approved ? 'running' : 'rejected',
        approved: action.approval.approved
      }
      if (isTerminalToolName(action.approval.name)) {
        updateTerminalCall(action.approval.callId, patch)
      } else {
        updateToolCall(action.approval.callId, patch)
      }
      return
    }

    if (action.type === 'tool.ask.required') {
      ensureAskTarget(action.ask)
      updateToolCall(action.ask.callId, {
        askId: action.ask.askId,
        questions: Array.isArray(action.ask.questions) ? action.ask.questions : [],
        status: 'ask_required',
        readOnly: action.ask.readOnly,
        parentCallId: action.ask.parentCallId,
        _expanded: true
      })
      return
    }

    if (action.type === 'tool.ask.resolved') {
      updateToolCall(action.ask.callId, {
        askId: action.ask.askId,
        answers: Array.isArray(action.ask.answers) ? action.ask.answers : [],
        status: 'done'
      })
      return
    }

    if (action.type === 'ask.patch') {
      if (action.callId) {
        updateToolCall(action.callId, action.patch)
      } else {
        patchAskById(action.askId, action.patch)
      }
      return
    }

    if (action.type === 'approval.patch') {
      updateApprovalStatus(action.approvalId, action.patch, action.callId)
      return
    }

    if (action.type === 'usage') {
      const message = getStreamingMessage()
      if (!message) return
      applyUsageToMessage(message, action.usage || {}, action.context, action.meta || {})
      return
    }

    if (action.type === 'agent.chunk') {
      const message = getStreamingMessage()
      if (!message) return
      const parentCallId = getAgentParentCallId(action.chunk)
      if (appendAgentMessageToTask(parentCallId, action.chunk)) {
        return
      }

      const segments = message.segments || []
      let agentSegment = segments.find(
        (segment: any) => segment.type === 'agent' && segment.agentName === action.chunk.agent_name
      )

      if (!agentSegment) {
        agentSegment = {
          _id: Date.now() + Math.random(),
          type: 'agent',
          agentName: action.chunk.agent_name,
          label: action.chunk.agent_name,
          icon: 'robot',
          result: '',
          agentMessages: [],
          showAgentDetail: true
        }
        segments.push(agentSegment)
      }

      const agentMessages = agentSegment.agentMessages || []
      if (action.chunk.type === 'thinking') {
        const last = agentMessages.length > 0 ? agentMessages[agentMessages.length - 1] : null
        if (last && last.role === 'assistant' && last.reasoning_content !== undefined) {
          last.reasoning_content = (last.reasoning_content || '') + action.chunk.data
        } else {
          agentMessages.push({
            role: 'assistant',
            reasoning_content: action.chunk.data,
            content: '',
            isAgentThinking: true
          })
        }
      } else if (action.chunk.type === 'assistant_msg') {
        const last = agentMessages.length > 0 ? agentMessages[agentMessages.length - 1] : null
        if (
          last &&
          last.role === 'assistant' &&
          !last.content &&
          last.reasoning_content !== undefined
        ) {
          Object.assign(last, action.chunk.data)
        } else {
          agentMessages.push(action.chunk.data)
        }
      } else if (action.chunk.type === 'tool_calls') {
        if (agentMessages.length > 0) {
          const last = agentMessages[agentMessages.length - 1]
          if (last.role === 'assistant' && !last.tool_calls) {
            last.tool_calls = action.chunk.data
          }
        }
      } else if (action.chunk.type === 'tool_result') {
        agentMessages.push({
          role: 'tool',
          tool_call_id: action.chunk.data.id || action.chunk.data.name,
          content: action.chunk.data.content
        })
      }

      agentSegment.agentMessages = [...agentMessages]
      setMessageSegments(message, segments)
      return
    }

    if (action.type === 'run.completed') {
      const message = getStreamingMessage()
      if (!message) return
      const completedRunId = action.data.runId || action.data.messageId || message.runId
      message.runId = completedRunId
      message.runMeta = {
        ...(message.runMeta || {}),
        runId: completedRunId,
        status: 'completed',
        completedAt: action.data.completedAt || new Date().toISOString()
      }
      message.conversationId = action.data.conversationId || message.conversationId
      const rawFinalContent = String(action.data.message || '')
      const finalContent = isPlaceholderAssistantContent(rawFinalContent) ? '' : rawFinalContent
      const segmentContent = buildContentFromAnswerSegments(message)
      if (finalContent.trim()) {
        message.content = finalContent
        const answerSegments = (message.segments || []).filter(
          (segment: any) => segment.type === 'answer'
        )
        if (answerSegments.length) {
          const lastAnswer = answerSegments[answerSegments.length - 1]
          const consumed = answerSegments
            .slice(0, -1)
            .map((segment: any) => String(segment.content || ''))
            .join('\n\n')
          lastAnswer.content =
            consumed && finalContent.startsWith(consumed)
              ? finalContent.slice(consumed.length).replace(/^\n+/, '')
              : finalContent
        }
      } else if (segmentContent) {
        message.content = segmentContent
      } else if (isPlaceholderAssistantContent(message.content)) {
        message.content = ''
      }
      if (message.segments) {
        message.segments = settleRunningSegments(message.segments)
          .filter((segment: any) => {
            if (segment.type !== 'answer') return true
            const content = String(segment.content || '').trim()
            return content && !isPlaceholderAssistantContent(content)
          })
          .map((segment: any) => ({
            ...segment,
            showThinking: false,
            hiddenAfterComplete: segment.type === 'thinking',
            showToolCalls: false,
            showAgentDetail: false,
            showTerminal: segment.status === 'error' || segment.status === 'rejected'
          }))
        syncMessageEvents(message)
      }
      syncLatestTodosFromMessage(message)
      return
    }

    if (action.type === 'run.error') {
      const message = getStreamingMessage()
      if (!message) return
      message.content = action.error
      syncMessageEvents(message)
      syncLatestTodosFromMessage(message)
    }
  }

  return {
    dispatch,
    getStreamingMessage,
    setCurrentTraceFromMessages,
    getMessageRunId,
    isRunTraceComplete,
    normalizeFetchedRunEvent,
    hydrateMessageTrace
  }
}
