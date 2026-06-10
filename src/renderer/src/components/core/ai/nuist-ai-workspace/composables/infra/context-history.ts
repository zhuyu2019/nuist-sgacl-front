export type LocalAgentHistoryMessage = {
  role: 'user' | 'assistant'
  content: string
}

export interface ContextHistoryStats {
  messages: number
  chars: number
  rounds: number
  compacted: boolean
  compactedMessages: number
  compactedSummaryChars: number
}

export interface EstimatedContextSnapshotOptions {
  history: LocalAgentHistoryMessage[]
  prompt: string
  systemPrompt?: string
  contextWindowTokens?: number
  previousContext?: Record<string, any>
}

type CompactionScope = 'auto' | 'global' | 'from' | 'upto'

interface HistoryTurn {
  user: LocalAgentHistoryMessage
  assistant?: LocalAgentHistoryMessage
  sourceIndexes: number[]
}

interface CompactionRecord {
  messageIndex: number
  scope: CompactionScope
  summary: string
  messages: number
  boundaryTurn?: number
  summaryMessage?: LocalAgentHistoryMessage
}

const getMessageEvents = (message: any): any[] => {
  if (Array.isArray(message?.agentEvents)) return message.agentEvents
  if (Array.isArray(message?.runTrace?.events)) return message.runTrace.events
  return []
}

const DEFAULT_ESTIMATE_TOKEN_PER_CHAR = 0.28

const toPositiveNumber = (value: unknown): number => {
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? num : 0
}

const getContextWindowTokens = (context: Record<string, any> = {}) =>
  toPositiveNumber(context.maxContextTokens ?? context.contextWindowTokens ?? context.window)

const getContextUsedTokens = (context: Record<string, any> = {}) =>
  toPositiveNumber(
    context.measuredPromptTokens ??
      context.contextUsedTokens ??
      context.used ??
      context.estimatedTokens
  )

const resolveTokenPerChar = (context: Record<string, any> = {}) => {
  const ratio = Number(context.tokenPerChar)
  return Number.isFinite(ratio) && ratio > 0.05 && ratio < 2
    ? ratio
    : DEFAULT_ESTIMATE_TOKEN_PER_CHAR
}

export function buildEstimatedContextSnapshot(options: EstimatedContextSnapshotOptions) {
  const previousContext = options.previousContext || {}
  const systemPrompt = String(options.systemPrompt || '')
  const prompt = String(options.prompt || '')
  const history = Array.isArray(options.history) ? options.history : []
  const messages = [
    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
    ...history,
    { role: 'user', content: prompt }
  ]
  const charCount = messages.reduce((sum, message) => sum + String(message.content || '').length, 0)
  const tokenPerChar = resolveTokenPerChar(previousContext)
  const estimatedTokens = Math.ceil(charCount * tokenPerChar)
  const previousUsedTokens = getContextUsedTokens(previousContext)
  const previousWindowTokens = getContextWindowTokens(previousContext)
  const maxContextTokens =
    toPositiveNumber(options.contextWindowTokens) || previousWindowTokens || undefined
  const contextUsedTokens = previousUsedTokens
    ? Math.max(previousUsedTokens, estimatedTokens)
    : estimatedTokens
  const snapshotStatus =
    previousUsedTokens && contextUsedTokens === previousUsedTokens ? 'previous' : 'pending'

  return {
    messageCount: messages.length,
    charCount,
    estimatedTokens,
    contextUsedTokens,
    measuredPromptTokens: undefined,
    maxContextTokens,
    estimatedContextRatio: maxContextTokens ? contextUsedTokens / maxContextTokens : undefined,
    tokenPerChar,
    tokenSource: 'estimate',
    contextSnapshotStatus: snapshotStatus,
    snapshotStatus
  }
}

const eventData = (event: any) => {
  const data = event?.data && typeof event.data === 'object' ? event.data : {}
  return { ...event, ...data, type: event?.type }
}

const toHistoryMessage = (value: any): LocalAgentHistoryMessage | null => {
  const role = value?.role
  const content = String(value?.content || '').trim()
  if ((role !== 'user' && role !== 'assistant') || !content) return null
  return { role, content }
}

const fallbackSummaryMessage = (
  scope: CompactionScope,
  summary: string
): LocalAgentHistoryMessage => {
  if (scope === 'from') {
    return {
      role: 'user',
      content: `Summary of the later conversation (compacted from here on):\n${summary}`
    }
  }
  if (scope === 'upto') {
    return {
      role: 'user',
      content: `Summary of earlier conversation (compacted up to here):\n${summary}`
    }
  }
  return {
    role: 'user',
    content: `Summary of earlier conversation (older messages were compacted to save context):\n${summary}`
  }
}

const getCompactions = (messages: any[]): CompactionRecord[] => {
  const records: CompactionRecord[] = []
  for (let index = 0; index < messages.length; index += 1) {
    const message = messages[index]
    for (const event of getMessageEvents(message)) {
      if (event?.type !== 'context.compaction.done') continue
      const data = eventData(event)
      const summary = String(data.summary || '').trim()
      if (!summary) continue
      const scope = normalizeScope(data.scope, data.trigger)
      records.push({
        messageIndex: index,
        scope,
        summary,
        messages: Number(data.messages) || 0,
        boundaryTurn: Number.isFinite(Number(data.boundaryTurn))
          ? Number(data.boundaryTurn)
          : undefined,
        summaryMessage:
          toHistoryMessage(data.summaryMessage) || fallbackSummaryMessage(scope, summary)
      })
    }
  }
  return records
}

const normalizeScope = (scope: unknown, trigger: unknown): CompactionScope => {
  if (scope === 'from' || scope === 'upto' || scope === 'global' || scope === 'auto') return scope
  return trigger === 'auto' ? 'auto' : 'global'
}

const visibleHistoryMessages = (messages: any[]): Array<LocalAgentHistoryMessage & { index: number }> => {
  const out: Array<LocalAgentHistoryMessage & { index: number }> = []
  for (let index = 0; index < messages.length; index += 1) {
    const item = toHistoryMessage(messages[index])
    if (item) out.push({ ...item, index })
  }
  return out
}

const buildTurns = (items: Array<LocalAgentHistoryMessage & { index: number }>): HistoryTurn[] => {
  const turns: HistoryTurn[] = []
  for (const item of items) {
    if (item.role === 'user') {
      turns.push({
        user: { role: 'user', content: item.content },
        sourceIndexes: [item.index]
      })
      continue
    }
    const current = turns[turns.length - 1]
    if (current && !current.assistant) {
      current.assistant = { role: 'assistant', content: item.content }
      current.sourceIndexes.push(item.index)
    }
  }
  return turns
}

const flattenTurns = (turns: HistoryTurn[]): LocalAgentHistoryMessage[] =>
  turns.flatMap((turn) => (turn.assistant ? [turn.user, turn.assistant] : [turn.user]))

const isManualCompactionTurn = (turn: HistoryTurn, compaction: CompactionRecord) =>
  compaction.scope !== 'auto' &&
  turn.sourceIndexes.includes(compaction.messageIndex) &&
  /^\/compact(?:\s|$)/i.test(turn.user.content.trim())

const withoutManualCompactionTurn = (turns: HistoryTurn[], compaction: CompactionRecord) =>
  turns.filter((turn) => !isManualCompactionTurn(turn, compaction))

function trimToRounds(history: LocalAgentHistoryMessage[], maxHistoryRounds: number) {
  if (maxHistoryRounds <= 0) return history

  let userRounds = 0
  let startIndex = 0
  for (let index = history.length - 1; index >= 0; index -= 1) {
    if (history[index].role !== 'user') continue
    userRounds += 1
    if (userRounds >= maxHistoryRounds) {
      startIndex = index
      break
    }
  }

  return userRounds >= maxHistoryRounds ? history.slice(startIndex) : history
}

function applyCompaction(
  turns: HistoryTurn[],
  compaction: CompactionRecord
): LocalAgentHistoryMessage[] {
  const summary = compaction.summaryMessage || fallbackSummaryMessage(compaction.scope, compaction.summary)
  const effectiveTurns = withoutManualCompactionTurn(turns, compaction)
  if (compaction.scope === 'from' && compaction.boundaryTurn) {
    const boundary = Math.max(0, compaction.boundaryTurn - 1)
    return [...flattenTurns(effectiveTurns.slice(0, boundary)), summary]
  }

  if (compaction.scope === 'upto' && compaction.boundaryTurn) {
    const boundary = Math.max(0, compaction.boundaryTurn - 1)
    return [summary, ...flattenTurns(effectiveTurns.slice(boundary))]
  }

  // 全局/自动压缩沿用 Reasonix 的“summary + recent tail”语义；事件挂在当前
  // assistant 消息上，所以这里保留同一条 assistant 的最终回复，不能简单 index+1。
  const tailTurns = effectiveTurns.filter((turn) =>
    turn.sourceIndexes.some((index) => index >= compaction.messageIndex)
  )
  return [summary, ...flattenTurns(tailTurns)]
}

export function buildContextManagedHistory(
  messages: any[],
  conversationId: string,
  maxHistoryRounds: number
): { history: LocalAgentHistoryMessage[]; stats: ContextHistoryStats } {
  const conversationMessages = messages.filter(
    (message) => message.conversationId === conversationId
  )
  const visible = visibleHistoryMessages(conversationMessages)
  const turns = buildTurns(visible)
  const compactions = getCompactions(conversationMessages)
  const latestCompaction = compactions[compactions.length - 1]
  const source = latestCompaction ? applyCompaction(turns, latestCompaction) : flattenTurns(turns)
  const trimmedHistory = trimToRounds(source, maxHistoryRounds)

  return {
    history: trimmedHistory,
    stats: {
      messages: trimmedHistory.length,
      chars: trimmedHistory.reduce((sum, message) => sum + message.content.length, 0),
      rounds: maxHistoryRounds,
      compacted: Boolean(latestCompaction),
      compactedMessages: latestCompaction?.messages || 0,
      compactedSummaryChars: latestCompaction?.summary.length || 0
    }
  }
}
