export interface ToolCallEventItem {
  id: string
  name: string
  label?: string
  icon?: string
  category?: string
  arguments: Record<string, any>
  result?: string
  previewChange?: Record<string, any>
  previewError?: string
  status?:
    | 'pending'
    | 'running'
    | 'approval_required'
    | 'ask_required'
    | 'rejected'
    | 'done'
    | 'error'
    | 'stopped'
  approvalId?: string
  approved?: boolean
  approvalRemembered?: boolean
  risk?: string
  askId?: string
  questions?: ToolAskQuestion[]
  answers?: ToolAskAnswer[]
  readOnly?: boolean
  parentCallId?: string
  subCalls?: ToolCallEventItem[]
  agentName?: string
  agentResult?: string
  agentMessages?: any[]
  thinkingTime?: number
  toolDuration?: number
  totalTime?: number
  toolCallsDetail?: any[]
  tokenUsage?: any
  jobId?: string
  background?: boolean
  duration?: number
  durationMs?: number
  retryCount?: number
  timedOut?: boolean
  _expanded?: boolean
}

export interface ToolAskOption {
  label: string
  description?: string
}

export interface ToolAskQuestion {
  id: string
  header?: string
  question: string
  options: ToolAskOption[]
  multiSelect?: boolean
}

export interface ToolAskAnswer {
  questionId: string
  selected: string[]
}

export interface ActiveToolAskItem {
  askId: string
  callId?: string
  name?: string
  label?: string
  questions: ToolAskQuestion[]
  answers?: ToolAskAnswer[]
  readOnly?: boolean
}

export interface ActiveToolApprovalItem {
  approvalId: string
  callId?: string
  name?: string
  label?: string
  args?: Record<string, any>
  risk?: string
  readOnly?: boolean
}

export interface ReplyEventItem {
  id: string
  type: 'reply'
  content: string
  label?: string
}

export interface ThinkingEventItem {
  id: string
  type: 'thinking'
  thinkingContent: string
  showThinking?: boolean
  thinkingTime?: number
}

export interface ToolGroupEventItem {
  id: string
  type: 'tool_group'
  label?: string
  calls: ToolCallEventItem[]
  showToolCalls?: boolean
  toolDuration?: number
}

export interface ToolPreviewEventItem {
  id: string
  type: 'tool_preview'
  call: ToolCallEventItem
}

export interface TerminalEventItem {
  id: string
  type: 'terminal'
  toolCallId?: string
  command?: string
  description?: string
  workdir?: string
  output?: string
  stdout?: string
  stderr?: string
  exitCode?: number | null
  status?: 'pending' | 'running' | 'approval_required' | 'rejected' | 'done' | 'error' | 'stopped'
  approvalId?: string
  approved?: boolean
  approvalRemembered?: boolean
  duration?: number
  showTerminal?: boolean
}

export interface AgentEventItem {
  id: string
  type: 'agent'
  agentName?: string
  label?: string
  icon?: string
  result?: string
  agentMessages?: any[]
  thinkingTime?: number
  toolDuration?: number
  totalTime?: number
  toolCallsDetail?: any[]
  tokenUsage?: any
  showAgentDetail?: boolean
}

export type MessageEventItem =
  | ReplyEventItem
  | ThinkingEventItem
  | ToolGroupEventItem
  | ToolPreviewEventItem
  | TerminalEventItem
  | AgentEventItem

const isTodoWriteTool = (name: unknown): boolean => {
  const value = String(name || '')
  return value === 'todo_write'
}

export const isInternalTimelineTool = (name: unknown): boolean => {
  const value = String(name || '')
  return isTodoWriteTool(value) || value === 'complete_step'
}

const parseJsonObject = (value: unknown): Record<string, any> | null => {
  if (!value) return null
  if (typeof value === 'object') return value as Record<string, any>
  if (typeof value !== 'string') return null
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export const getToolInlineDiffData = (call: ToolCallEventItem): Record<string, any> | null => {
  const preview = call.previewChange
  if (preview && typeof preview === 'object' && typeof preview.diff === 'string') {
    return preview
  }
  const result = parseJsonObject(call.result)
  if (result && typeof result.diff === 'string') {
    return result
  }
  return null
}

export const hasToolPreview = (call: ToolCallEventItem): boolean =>
  Boolean(getToolInlineDiffData(call) || call.previewError)

const normalizeToolCall = (call: any, fallbackId: string): ToolCallEventItem => ({
  ...call,
  id: String(call?.id || call?.callId || fallbackId),
  name: String(call?.name || call?.modelName || call?.function?.name || call?.label || 'tool'),
  arguments:
    call?.arguments && typeof call.arguments === 'object'
      ? call.arguments
      : parseJsonObject(call?.arguments) ||
        parseJsonObject(call?.args) ||
        parseJsonObject(call?.function?.arguments) ||
        {},
  questions: Array.isArray(call?.questions) ? call.questions : undefined,
  answers: Array.isArray(call?.answers) ? call.answers : undefined,
  subCalls: Array.isArray(call?.subCalls)
    ? call.subCalls.map((item: any, index: number) =>
        normalizeToolCall(item, `${fallbackId}-sub-${index}`)
      )
    : undefined
})

const normalizeToolCalls = (
  calls: any[],
  eventIdPrefix: string,
  options: { includeTodo?: boolean } = {}
) =>
  (Array.isArray(calls) ? calls : [])
    .map((call, index) => normalizeToolCall(call, `${eventIdPrefix}-call-${index}`))
    .filter((call) => options.includeTodo || !isInternalTimelineTool(call.name))

const splitToolCalls = (calls: ToolCallEventItem[]) => {
  const regular: ToolCallEventItem[] = []
  const previews: ToolCallEventItem[] = []
  for (const call of calls) {
    if (hasToolPreview(call)) {
      previews.push(call)
    } else {
      regular.push(call)
    }
  }
  return { regular, previews }
}

const legacySegmentToEvents = (
  segment: any,
  index: number,
  options: { includeTodo?: boolean } = {}
): MessageEventItem[] => {
  if (!segment || typeof segment !== 'object') return []
  const eventId = String(segment._id || `legacy-${segment.type || 'event'}-${index}`)

  if (segment.type === 'answer') {
    const content = String(segment.content || '')
    if (!content.trim()) return []
    return [
      {
        id: eventId,
        type: 'reply',
        content,
        label: segment.label
      }
    ]
  }

  if (segment.type === 'thinking') {
    return [
      {
        id: eventId,
        type: 'thinking',
        thinkingContent: String(segment.thinkingContent || ''),
        showThinking: segment.showThinking,
        thinkingTime: segment.thinkingTime
      }
    ]
  }

  if (segment.type === 'tool') {
    const calls = normalizeToolCalls(segment.calls || [], eventId, options)
    const { regular, previews } = splitToolCalls(calls)
    const events: MessageEventItem[] = []
    if (regular.length) {
      events.push({
        id: `${eventId}-group`,
        type: 'tool_group',
        label: segment.label,
        calls: regular,
        showToolCalls: segment.showToolCalls,
        toolDuration: segment.toolDuration
      })
    }
    previews.forEach((call) => {
      events.push({
        id: `${eventId}-preview-${call.id}`,
        type: 'tool_preview',
        call
      })
    })
    return events
  }

  if (segment.type === 'terminal') {
    return [
      {
        id: eventId,
        type: 'terminal',
        toolCallId: segment.toolCallId,
        command: segment.command,
        description: segment.description,
        workdir: segment.workdir,
        output: segment.output,
        stdout: segment.stdout,
        stderr: segment.stderr,
        exitCode: segment.exitCode,
        status: segment.status,
        approvalId: segment.approvalId,
        approved: segment.approved,
        approvalRemembered: segment.approvalRemembered,
        duration: segment.duration,
        showTerminal: segment.showTerminal
      }
    ]
  }

  if (segment.type === 'agent') {
    return [
      {
        id: eventId,
        type: 'agent',
        agentName: segment.agentName,
        label: segment.label,
        icon: segment.icon,
        result: segment.result,
        agentMessages: Array.isArray(segment.agentMessages) ? segment.agentMessages : [],
        thinkingTime: segment.thinkingTime,
        toolDuration: segment.toolDuration,
        totalTime: segment.totalTime,
        toolCallsDetail: segment.toolCallsDetail,
        tokenUsage: segment.tokenUsage,
        showAgentDetail: segment.showAgentDetail
      }
    ]
  }

  return []
}

const legacyToolRoundsToEvents = (
  message: any,
  options: { includeTodo?: boolean } = {}
): MessageEventItem[] => {
  const rounds = Array.isArray(message?.toolRounds) ? message.toolRounds : []
  return rounds.flatMap((round: any, roundIndex: number) => {
    const calls = normalizeToolCalls(round?.calls || [], `legacy-round-${roundIndex}`, options)
    const { regular, previews } = splitToolCalls(calls)
    const events: MessageEventItem[] = []
    if (regular.length) {
      events.push({
        id: `legacy-round-${roundIndex}-group`,
        type: 'tool_group',
        label: roundIndex === 0 ? '工具调用' : `工具调用 ${roundIndex + 1}`,
        calls: regular,
        showToolCalls: message?.showToolCalls
      })
    }
    previews.forEach((call) => {
      events.push({
        id: `legacy-round-${roundIndex}-preview-${call.id}`,
        type: 'tool_preview',
        call
      })
    })
    return events
  })
}

export const buildMessageEventsFromLegacy = (
  message: any,
  options: { includeTodo?: boolean } = {}
): MessageEventItem[] => {
  const events: MessageEventItem[] = []
  const segments = Array.isArray(message?.segments) ? message.segments : []
  if (segments.length) {
    segments.forEach((segment, index) => {
      events.push(...legacySegmentToEvents(segment, index, options))
    })
    return events
  }

  if (String(message?.thinkingContent || '').trim()) {
    events.push({
      id: `${message?.id || 'message'}-legacy-thinking`,
      type: 'thinking',
      thinkingContent: String(message.thinkingContent || ''),
      showThinking: message.showThinking
    })
  }

  events.push(...legacyToolRoundsToEvents(message, options))

  if (String(message?.content || '').trim()) {
    events.unshift({
      id: `${message?.id || 'message'}-legacy-reply`,
      type: 'reply',
      content: String(message.content || '')
    })
  }

  return events
}

const filterMessageEvents = (
  events: MessageEventItem[],
  options: { includeTodo?: boolean } = {}
): MessageEventItem[] => {
  if (options.includeTodo) return events
  const filtered: MessageEventItem[] = []
  for (const event of events) {
    if (event.type === 'tool_group') {
      const calls = (event.calls || []).filter((call) => !isInternalTimelineTool(call.name))
      if (calls.length) {
        filtered.push({ ...event, calls })
      }
      continue
    }
    if (event.type === 'tool_preview') {
      if (!isInternalTimelineTool(event.call?.name)) filtered.push(event)
      continue
    }
    if (event.type === 'reply' && !String(event.content || '').trim()) {
      continue
    }
    filtered.push(event)
  }
  return filtered
}

export const getMessageEvents = (
  message: any,
  options: { includeTodo?: boolean } = {}
): MessageEventItem[] => {
  if (Array.isArray(message?.events) && message.events.length) {
    if (options.includeTodo) {
      const legacyEvents = buildMessageEventsFromLegacy(message, options)
      if (legacyEvents.length) return legacyEvents
    }
    return filterMessageEvents(message.events as MessageEventItem[], options)
  }
  return buildMessageEventsFromLegacy(message, options)
}

export const syncAssistantMessageEvents = (message: any) => {
  if (!message || message.role !== 'assistant') return message
  message.events = buildMessageEventsFromLegacy(message)
  return message
}

const getAskAnswers = (call: ToolCallEventItem): ToolAskAnswer[] =>
  Array.isArray(call.answers) ? call.answers : []

const getAskQuestions = (call: ToolCallEventItem): ToolAskQuestion[] =>
  Array.isArray(call.questions) ? call.questions : []

const hasAnsweredAsk = (call: ToolCallEventItem): boolean => getAskAnswers(call).length > 0

const collectAskCalls = (calls: ToolCallEventItem[], target: Map<string, ActiveToolAskItem>) => {
  for (const call of calls || []) {
    const askId = String(call.askId || '').trim()
    if (askId) {
      if (call.status === 'ask_required' && !hasAnsweredAsk(call)) {
        target.set(askId, {
          askId,
          callId: call.id,
          name: call.name,
          label: call.label,
          questions: getAskQuestions(call),
          answers: getAskAnswers(call),
          readOnly: call.readOnly
        })
      } else {
        target.delete(askId)
      }
    }

    if (Array.isArray(call.subCalls) && call.subCalls.length) {
      collectAskCalls(call.subCalls, target)
    }
  }
}

export const collectPendingToolAsks = (messages: any[]): ActiveToolAskItem[] => {
  const asks = new Map<string, ActiveToolAskItem>()
  for (const message of messages || []) {
    if (!message || message.role !== 'assistant') continue
    for (const event of getMessageEvents(message)) {
      if (event.type === 'tool_group') {
        collectAskCalls(event.calls || [], asks)
      } else if (event.type === 'tool_preview' && event.call) {
        collectAskCalls([event.call], asks)
      }
    }
  }
  return Array.from(asks.values())
}

const patchToolCallListByAsk = (
  calls: ToolCallEventItem[],
  askId: string,
  patch: Record<string, any>
): boolean => {
  let changed = false
  for (let index = 0; index < calls.length; index += 1) {
    const call = calls[index]
    if (String(call?.askId || '') === askId) {
      calls[index] = { ...call, ...patch }
      changed = true
      continue
    }

    const subCalls = Array.isArray(call?.subCalls) ? [...call.subCalls] : []
    if (subCalls.length && patchToolCallListByAsk(subCalls, askId, patch)) {
      calls[index] = { ...call, subCalls }
      changed = true
    }
  }
  return changed
}

export const patchToolAskInMessage = (
  message: any,
  askId: string,
  patch: Record<string, any>
): boolean => {
  if (!message || !askId) return false
  let changed = false

  if (Array.isArray(message.segments)) {
    const segments = [...message.segments]
    segments.forEach((segment: any, index) => {
      if (segment?.type !== 'tool' || !Array.isArray(segment.calls)) return
      const calls = [...segment.calls]
      if (!patchToolCallListByAsk(calls, askId, patch)) return
      segments[index] = { ...segment, calls }
      changed = true
    })
    if (changed) {
      message.segments = segments
      syncAssistantMessageEvents(message)
      return true
    }
  }

  if (Array.isArray(message.events)) {
    const events = [...message.events]
    events.forEach((event: any, index) => {
      if (event?.type === 'tool_group' && Array.isArray(event.calls)) {
        const calls = [...event.calls]
        if (patchToolCallListByAsk(calls, askId, patch)) {
          events[index] = { ...event, calls }
          changed = true
        }
      } else if (event?.type === 'tool_preview' && event.call) {
        const calls = [event.call]
        if (patchToolCallListByAsk(calls, askId, patch)) {
          events[index] = { ...event, call: calls[0] }
          changed = true
        }
      }
    })
    if (changed) message.events = events
  }

  return changed
}

export const patchToolAskInMessages = (
  messages: any[],
  askId: string,
  patch: Record<string, any>
): boolean => {
  let changed = false
  for (const message of messages || []) {
    if (patchToolAskInMessage(message, askId, patch)) changed = true
  }
  return changed
}

export const findToolAskMessageId = (messages: any[], askId: string): string => {
  const targetAskId = String(askId || '').trim()
  if (!targetAskId) return ''

  for (const message of messages || []) {
    if (!message || message.role !== 'assistant') continue
    for (const event of getMessageEvents(message)) {
      const calls =
        event.type === 'tool_group' ? event.calls || [] : event.type === 'tool_preview' ? [event.call] : []
      const matched = collectAskMessageMatch(calls, targetAskId)
      if (matched) return String(message.id || '')
    }
  }

  return ''
}

const collectAskMessageMatch = (calls: ToolCallEventItem[], askId: string): boolean => {
  for (const call of calls || []) {
    if (String(call?.askId || '') === askId) return true
    if (Array.isArray(call?.subCalls) && collectAskMessageMatch(call.subCalls, askId)) {
      return true
    }
  }
  return false
}

const collectApprovalCalls = (
  calls: ToolCallEventItem[],
  target: Map<string, ActiveToolApprovalItem>
) => {
  for (const call of calls || []) {
    const approvalId = String(call.approvalId || '').trim()
    if (approvalId) {
      if (call.status === 'approval_required') {
        target.set(approvalId, {
          approvalId,
          callId: call.id,
          name: call.name,
          label: call.label,
          args: call.arguments || {},
          risk: call.risk,
          readOnly: call.readOnly
        })
      } else {
        target.delete(approvalId)
      }
    }

    if (Array.isArray(call.subCalls) && call.subCalls.length) {
      collectApprovalCalls(call.subCalls, target)
    }
  }
}

export const collectPendingToolApprovals = (messages: any[]): ActiveToolApprovalItem[] => {
  const approvals = new Map<string, ActiveToolApprovalItem>()
  for (const message of messages || []) {
    if (!message || message.role !== 'assistant') continue
    for (const event of getMessageEvents(message)) {
      if (event.type === 'tool_group') {
        collectApprovalCalls(event.calls || [], approvals)
      } else if (event.type === 'tool_preview' && event.call) {
        collectApprovalCalls([event.call], approvals)
      } else if (event.type === 'terminal') {
        const approvalId = String(event.approvalId || '').trim()
        if (!approvalId) continue
        if (event.status === 'approval_required') {
          approvals.set(approvalId, {
            approvalId,
            callId: event.toolCallId,
            name: 'bash',
            label: event.description || event.command || '终端命令',
            args: {
              command: event.command,
              workdir: event.workdir
            }
          })
        } else {
          approvals.delete(approvalId)
        }
      }
    }
  }
  return Array.from(approvals.values())
}

const patchToolCallListByApproval = (
  calls: ToolCallEventItem[],
  approvalId: string,
  patch: Record<string, any>,
  callId?: string
): boolean => {
  let changed = false
  for (let index = 0; index < calls.length; index += 1) {
    const call = calls[index]
    const matchesApproval = Boolean(approvalId && String(call?.approvalId || '') === approvalId)
    const matchesCall = Boolean(callId && String(call?.id || '') === callId)
    if (matchesApproval || matchesCall) {
      calls[index] = { ...call, ...patch }
      changed = true
      continue
    }

    const subCalls = Array.isArray(call?.subCalls) ? [...call.subCalls] : []
    if (subCalls.length && patchToolCallListByApproval(subCalls, approvalId, patch, callId)) {
      calls[index] = { ...call, subCalls }
      changed = true
    }
  }
  return changed
}

export const patchToolApprovalInMessage = (
  message: any,
  approvalId: string,
  patch: Record<string, any>,
  callId?: string
): boolean => {
  if (!message || (!approvalId && !callId)) return false
  let changed = false

  if (Array.isArray(message.segments)) {
    const segments = [...message.segments]
    segments.forEach((segment: any, index) => {
      if (
        segment?.type === 'terminal' &&
        (Boolean(approvalId && String(segment.approvalId || '') === approvalId) ||
          Boolean(callId && String(segment.toolCallId || '') === callId))
      ) {
        segments[index] = { ...segment, ...patch }
        changed = true
        return
      }

      if (segment?.type !== 'tool' || !Array.isArray(segment.calls)) return
      const calls = [...segment.calls]
      if (!patchToolCallListByApproval(calls, approvalId, patch, callId)) return
      segments[index] = { ...segment, calls }
      changed = true
    })
    if (changed) {
      message.segments = segments
      syncAssistantMessageEvents(message)
      return true
    }
  }

  if (Array.isArray(message.events)) {
    const events = [...message.events]
    events.forEach((event: any, index) => {
      if (event?.type === 'tool_group' && Array.isArray(event.calls)) {
        const calls = [...event.calls]
        if (patchToolCallListByApproval(calls, approvalId, patch, callId)) {
          events[index] = { ...event, calls }
          changed = true
        }
      } else if (event?.type === 'tool_preview' && event.call) {
        const calls = [event.call]
        if (patchToolCallListByApproval(calls, approvalId, patch, callId)) {
          events[index] = { ...event, call: calls[0] }
          changed = true
        }
      } else if (
        event?.type === 'terminal' &&
        (Boolean(approvalId && String(event.approvalId || '') === approvalId) ||
          Boolean(callId && String(event.toolCallId || '') === callId))
      ) {
        events[index] = { ...event, ...patch }
        changed = true
      }
    })
    if (changed) message.events = events
  }

  return changed
}

export const patchToolApprovalInMessages = (
  messages: any[],
  approvalId: string,
  patch: Record<string, any>,
  callId?: string
): boolean => {
  let changed = false
  for (const message of messages || []) {
    if (patchToolApprovalInMessage(message, approvalId, patch, callId)) changed = true
  }
  return changed
}

export const findToolApprovalMessageId = (
  messages: any[],
  approvalId: string,
  callId?: string
): string => {
  const targetApprovalId = String(approvalId || '').trim()
  const targetCallId = String(callId || '').trim()
  if (!targetApprovalId && !targetCallId) return ''

  for (const message of messages || []) {
    if (!message || message.role !== 'assistant') continue
    for (const event of getMessageEvents(message)) {
      if (
        event.type === 'terminal' &&
        (Boolean(targetApprovalId && String(event.approvalId || '') === targetApprovalId) ||
          Boolean(targetCallId && String(event.toolCallId || '') === targetCallId))
      ) {
        return String(message.id || '')
      }
      const calls =
        event.type === 'tool_group' ? event.calls || [] : event.type === 'tool_preview' ? [event.call] : []
      const matched = collectApprovalMessageMatch(calls, targetApprovalId, targetCallId)
      if (matched) return String(message.id || '')
    }
  }

  return ''
}

const collectApprovalMessageMatch = (
  calls: ToolCallEventItem[],
  approvalId: string,
  callId: string
): boolean => {
  for (const call of calls || []) {
    if (approvalId && String(call?.approvalId || '') === approvalId) return true
    if (callId && String(call?.id || '') === callId) return true
    if (Array.isArray(call?.subCalls) && collectApprovalMessageMatch(call.subCalls, approvalId, callId)) {
      return true
    }
  }
  return false
}
