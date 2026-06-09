import {
  getMessageEvents,
  type MessageEventItem,
  type ToolCallEventItem
} from './message-events'
import { aggregateUsageRounds } from './run-usage'

export interface MessageUsageSummary {
  promptTokens: number
  completionTokens: number
  reasoningTokens: number
  totalTokens: number
  cacheHitTokens: number
  cacheMissTokens: number
  cacheWriteTokens: number
  cacheHitRatio?: number
}

export const createEmptyMessageUsage = (): MessageUsageSummary => ({
  promptTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
  totalTokens: 0,
  cacheHitTokens: 0,
  cacheMissTokens: 0,
  cacheWriteTokens: 0,
  cacheHitRatio: undefined
})

const toTokenNumber = (value: unknown): number => {
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? num : 0
}

export const hasMessageUsage = (usage: MessageUsageSummary): boolean =>
  usage.promptTokens > 0 ||
  usage.completionTokens > 0 ||
  usage.reasoningTokens > 0 ||
  usage.totalTokens > 0

export const normalizeMessageUsage = (
  usage?: Record<string, any> | null
): MessageUsageSummary => {
  if (!usage || typeof usage !== 'object') return createEmptyMessageUsage()

  const promptTokens = toTokenNumber(
    usage.prompt_tokens ?? usage.promptTokens ?? usage.input_tokens ?? usage.inputTokens
  )
  const completionTokens = toTokenNumber(
    usage.completion_tokens ??
      usage.completionTokens ??
      usage.output_tokens ??
      usage.outputTokens
  )
  const reasoningTokens = toTokenNumber(
    usage.reasoning_tokens ??
      usage.reasoningTokens ??
      usage.completion_tokens_details?.reasoning_tokens ??
      usage.output_tokens_details?.reasoning_tokens
  )
  const cacheHitTokens = toTokenNumber(
    usage.prompt_cache_hit_tokens ??
      usage.cacheHitTokens ??
      usage.cache_read_input_tokens ??
      usage.prompt_tokens_details?.cached_tokens ??
      usage.input_tokens_details?.cache_read ??
      usage.input_tokens_details?.cached_tokens
  )
  const cacheWriteTokens = toTokenNumber(
    usage.prompt_cache_write_tokens ??
      usage.cacheWriteTokens ??
      usage.cache_creation_input_tokens ??
      usage.input_tokens_details?.cache_creation
  )
  const explicitCacheMissTokens = toTokenNumber(
    usage.prompt_cache_miss_tokens ?? usage.cacheMissTokens
  )
  const cacheMissTokens =
    explicitCacheMissTokens ||
    (promptTokens ? Math.max(0, promptTokens - cacheHitTokens - cacheWriteTokens) : 0)
  const totalTokens =
    toTokenNumber(usage.total_tokens ?? usage.totalTokens ?? usage.tokens) ||
    (promptTokens || completionTokens || reasoningTokens
      ? promptTokens + Math.max(completionTokens, reasoningTokens)
      : 0)
  const cacheMeasuredTokens = cacheHitTokens + cacheMissTokens + cacheWriteTokens

  return {
    promptTokens,
    completionTokens,
    reasoningTokens,
    totalTokens,
    cacheHitTokens,
    cacheMissTokens,
    cacheWriteTokens,
    cacheHitRatio:
      cacheMeasuredTokens > 0
        ? cacheHitTokens / cacheMeasuredTokens
        : Number(usage.prompt_cache_hit_ratio ?? usage.cacheHitRatio) || undefined
  }
}

export const addMessageUsage = (
  target: MessageUsageSummary,
  usage?: Record<string, any> | null
) => {
  const normalized = normalizeMessageUsage(usage)
  if (!hasMessageUsage(normalized)) return
  target.promptTokens += normalized.promptTokens
  target.completionTokens += normalized.completionTokens
  target.reasoningTokens += normalized.reasoningTokens
  target.totalTokens += normalized.totalTokens
  target.cacheHitTokens += normalized.cacheHitTokens
  target.cacheMissTokens += normalized.cacheMissTokens
  target.cacheWriteTokens += normalized.cacheWriteTokens
  refreshCacheRatio(target)
}

const refreshCacheRatio = (usage: MessageUsageSummary) => {
  const measured = usage.cacheHitTokens + usage.cacheMissTokens + usage.cacheWriteTokens
  usage.cacheHitRatio = measured > 0 ? usage.cacheHitTokens / measured : undefined
}

const aggregateMessageUsagePayloads = (usageList: Record<string, any>[]) => {
  const snakeTotal = aggregateUsageRounds(usageList)
  return normalizeMessageUsage(snakeTotal)
}

const getTraceEvents = (message: any): any[] => {
  if (Array.isArray(message?.agentEvents) && message.agentEvents.length) return message.agentEvents
  if (Array.isArray(message?.runTrace?.events) && message.runTrace.events.length) {
    return message.runTrace.events
  }
  return []
}

const getEventData = (event: any) => event?.data || event?.payload || event

const getUsageFromTraceEvents = (message: any): MessageUsageSummary => {
  const total = createEmptyMessageUsage()
  for (const event of getTraceEvents(message)) {
    if (event?.type !== 'model.usage' && event?.type !== 'usage') continue
    const data = getEventData(event)
    addMessageUsage(total, data?.usage || data)
  }
  return total
}

const getPrimaryMessageUsage = (message: any): MessageUsageSummary => {
  const runMeta = message?.runMeta || {}
  const usageRounds = Array.isArray(runMeta.usageRounds) ? runMeta.usageRounds : []
  if (usageRounds.length) {
    const usage = aggregateMessageUsagePayloads(usageRounds)
    if (hasMessageUsage(usage)) return usage
  }

  const runTotal = normalizeMessageUsage(runMeta.usageTotal)
  if (hasMessageUsage(runTotal)) return runTotal

  const eventUsage = getUsageFromTraceEvents(message)
  if (hasMessageUsage(eventUsage)) return eventUsage

  const latestUsage = normalizeMessageUsage(message?.usage || runMeta.usage)
  if (hasMessageUsage(latestUsage)) return latestUsage

  return normalizeMessageUsage({
    prompt_tokens: runMeta.totalPromptTokens ?? message?.prompt_tokens ?? runMeta.promptTokens,
    completion_tokens:
      runMeta.totalCompletionTokens ?? message?.completion_tokens ?? runMeta.completionTokens,
    reasoning_tokens:
      runMeta.totalReasoningTokens ?? message?.reasoning_tokens ?? runMeta.reasoningTokens,
    total_tokens: runMeta.totalRunTokens ?? message?.total_tokens ?? runMeta.totalTokens,
    prompt_cache_hit_tokens: runMeta.totalCacheHitTokens,
    prompt_cache_miss_tokens: runMeta.totalCacheMissTokens,
    prompt_cache_write_tokens: runMeta.totalCacheWriteTokens,
    prompt_cache_hit_ratio: runMeta.cacheHitRatio
  })
}

const collectToolCallTokenUsage = (
  call: ToolCallEventItem,
  total: MessageUsageSummary,
  seen: Set<string>
) => {
  const key = String(call?.id || call?.jobId || '')
  const usageKey = key ? `tool:${key}` : ''
  if (usageKey && !seen.has(usageKey)) {
    seen.add(usageKey)
    addMessageUsage(total, call.tokenUsage)
  } else if (!usageKey) {
    addMessageUsage(total, call.tokenUsage)
  }

  if (Array.isArray(call?.subCalls)) {
    call.subCalls.forEach((subCall) => collectToolCallTokenUsage(subCall, total, seen))
  }
}

const collectEventTokenUsage = (
  event: MessageEventItem,
  total: MessageUsageSummary,
  seen: Set<string>
) => {
  if (event.type === 'agent') {
    const key = String(event.id || event.agentName || '')
    const usageKey = key ? `agent:${key}` : ''
    if (usageKey && !seen.has(usageKey)) {
      seen.add(usageKey)
      addMessageUsage(total, event.tokenUsage)
    } else if (!usageKey) {
      addMessageUsage(total, event.tokenUsage)
    }
    return
  }

  if (event.type === 'tool_group') {
    ;(event.calls || []).forEach((call) => collectToolCallTokenUsage(call, total, seen))
    return
  }

  if (event.type === 'tool_preview') {
    collectToolCallTokenUsage(event.call, total, seen)
  }
}

export const getChildAgentTokenUsage = (message: any): MessageUsageSummary => {
  const total = createEmptyMessageUsage()
  const seen = new Set<string>()
  getMessageEvents(message).forEach((event) => collectEventTokenUsage(event, total, seen))
  ;(Array.isArray(message?.toolCalls) ? message.toolCalls : []).forEach((call) =>
    collectToolCallTokenUsage(call, total, seen)
  )
  return total
}

export const getMessageTokenUsage = (
  message: any,
  options: { includeChildAgentUsage?: boolean } = {}
): MessageUsageSummary => {
  if (message?.role !== 'assistant') return createEmptyMessageUsage()
  const usage = getPrimaryMessageUsage(message)
  if (options.includeChildAgentUsage === false) return usage

  const childUsage = getChildAgentTokenUsage(message)
  usage.promptTokens += childUsage.promptTokens
  usage.completionTokens += childUsage.completionTokens
  usage.reasoningTokens += childUsage.reasoningTokens
  usage.totalTokens += childUsage.totalTokens
  usage.cacheHitTokens += childUsage.cacheHitTokens
  usage.cacheMissTokens += childUsage.cacheMissTokens
  usage.cacheWriteTokens += childUsage.cacheWriteTokens
  refreshCacheRatio(usage)
  return usage
}
