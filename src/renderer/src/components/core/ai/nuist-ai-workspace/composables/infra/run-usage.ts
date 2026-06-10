export function getUsageReasoningTokens(usage: Record<string, any>) {
  return (
    Number(usage.reasoning_tokens) || Number(usage.completion_tokens_details?.reasoning_tokens) || 0
  )
}

export function getUsageCacheHitTokens(usage: Record<string, any>) {
  return (
    Number(usage.prompt_cache_hit_tokens) ||
    Number(usage.cache_read_input_tokens) ||
    Number(usage.prompt_tokens_details?.cached_tokens) ||
    Number(usage.input_tokens_details?.cache_read) ||
    Number(usage.input_tokens_details?.cached_tokens) ||
    0
  )
}

export function getUsageCacheWriteTokens(usage: Record<string, any>) {
  return (
    Number(usage.prompt_cache_write_tokens) ||
    Number(usage.cache_creation_input_tokens) ||
    Number(usage.input_tokens_details?.cache_creation) ||
    0
  )
}

export function getUsageCacheMissTokens(usage: Record<string, any>) {
  const explicit = Number(usage.prompt_cache_miss_tokens) || 0
  if (explicit) return explicit
  const promptTokens = Number(usage.prompt_tokens ?? usage.input_tokens) || 0
  return promptTokens
    ? Math.max(0, promptTokens - getUsageCacheHitTokens(usage) - getUsageCacheWriteTokens(usage))
    : 0
}

export function normalizeUsagePayload(usage: Record<string, any>) {
  const promptTokens = Number(usage.prompt_tokens ?? usage.input_tokens) || undefined
  const completionTokens = Number(usage.completion_tokens ?? usage.output_tokens) || undefined
  const cacheHitTokens = getUsageCacheHitTokens(usage)
  const cacheMissTokens = getUsageCacheMissTokens(usage)
  const cacheWriteTokens = getUsageCacheWriteTokens(usage)
  const cacheMeasuredTokens = cacheHitTokens + cacheMissTokens + cacheWriteTokens
  const totalTokens =
    Number(usage.total_tokens) ||
    (promptTokens !== undefined || completionTokens !== undefined
      ? (promptTokens || 0) + (completionTokens || 0)
      : undefined)
  return {
    ...usage,
    prompt_tokens: promptTokens ?? usage.prompt_tokens,
    completion_tokens: completionTokens ?? usage.completion_tokens,
    total_tokens: totalTokens ?? usage.total_tokens,
    reasoning_tokens: getUsageReasoningTokens(usage) || usage.reasoning_tokens,
    prompt_cache_hit_tokens: cacheHitTokens || usage.prompt_cache_hit_tokens,
    prompt_cache_miss_tokens: cacheMissTokens || usage.prompt_cache_miss_tokens,
    prompt_cache_write_tokens: cacheWriteTokens || usage.prompt_cache_write_tokens,
    prompt_cache_hit_ratio:
      cacheMeasuredTokens > 0 ? cacheHitTokens / cacheMeasuredTokens : usage.prompt_cache_hit_ratio
  }
}

export function getContextWindowTokens(context: Record<string, any> = {}) {
  return Number(context.maxContextTokens ?? context.contextWindowTokens ?? context.window) || 0
}

export function getContextUsedTokens(
  context: Record<string, any> = {},
  usage: Record<string, any> = {}
) {
  return (
    Number(
      context.measuredPromptTokens ??
        context.contextUsedTokens ??
        context.used ??
        usage.prompt_tokens ??
        usage.input_tokens ??
        context.estimatedTokens
    ) || 0
  )
}

export function hasMeasuredContextTokens(context: Record<string, any> = {}) {
  return (
    Number(context.measuredPromptTokens) > 0 ||
    String(context.tokenSource || '') === 'usage' ||
    String(context.contextSnapshotStatus || context.snapshotStatus || '') === 'measured'
  )
}

export function mergeContextSnapshot(
  previousContext: Record<string, any> = {},
  incomingContext: Record<string, any> = {},
  usage: Record<string, any> = {}
) {
  const incoming = incomingContext || {}
  const previous = previousContext || {}
  const incomingUsedTokens = getContextUsedTokens(incoming, usage)
  const previousUsedTokens = getContextUsedTokens(previous)
  const incomingMeasured =
    hasMeasuredContextTokens(incoming) || Number(usage.prompt_tokens ?? usage.input_tokens) > 0
  const shouldPreservePreviousWaterline =
    !incomingMeasured && previousUsedTokens > 0 && incomingUsedTokens < previousUsedTokens
  const contextUsedTokens = shouldPreservePreviousWaterline
    ? previousUsedTokens
    : incomingUsedTokens || previousUsedTokens
  const windowTokens =
    getContextWindowTokens(incoming) || getContextWindowTokens(previous) || undefined
  const nextContext: Record<string, any> = {
    ...previous,
    ...incoming,
    contextUsedTokens,
    maxContextTokens: windowTokens,
    measuredPromptTokens: incomingMeasured
      ? Number(incoming.measuredPromptTokens ?? usage.prompt_tokens ?? usage.input_tokens) ||
        undefined
      : undefined,
    tokenSource: incomingMeasured ? 'usage' : incoming.tokenSource || 'estimate',
    contextSnapshotStatus: incomingMeasured
      ? 'measured'
      : shouldPreservePreviousWaterline
        ? 'previous'
        : incoming.contextSnapshotStatus || incoming.snapshotStatus || 'estimated',
    snapshotStatus: incomingMeasured
      ? 'measured'
      : shouldPreservePreviousWaterline
        ? 'previous'
        : incoming.snapshotStatus || incoming.contextSnapshotStatus || 'estimated'
  }
  nextContext.estimatedContextRatio =
    windowTokens && contextUsedTokens
      ? contextUsedTokens / windowTokens
      : Number(nextContext.estimatedContextRatio) || undefined
  return nextContext
}

export function aggregateUsageRounds(usageList: Record<string, any>[]) {
  const usageTotal = usageList.reduce(
    (sum, item) => ({
      prompt_tokens: sum.prompt_tokens + (Number(item.prompt_tokens) || 0),
      completion_tokens: sum.completion_tokens + (Number(item.completion_tokens) || 0),
      total_tokens: sum.total_tokens + (Number(item.total_tokens) || 0),
      reasoning_tokens: sum.reasoning_tokens + getUsageReasoningTokens(item),
      prompt_cache_hit_tokens: sum.prompt_cache_hit_tokens + getUsageCacheHitTokens(item),
      prompt_cache_miss_tokens: sum.prompt_cache_miss_tokens + getUsageCacheMissTokens(item),
      prompt_cache_write_tokens: sum.prompt_cache_write_tokens + getUsageCacheWriteTokens(item)
    }),
    {
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
      reasoning_tokens: 0,
      prompt_cache_hit_tokens: 0,
      prompt_cache_miss_tokens: 0,
      prompt_cache_write_tokens: 0,
      prompt_cache_hit_ratio: undefined as number | undefined
    }
  )
  const cacheMeasuredTokens =
    usageTotal.prompt_cache_hit_tokens +
    usageTotal.prompt_cache_miss_tokens +
    usageTotal.prompt_cache_write_tokens
  usageTotal.prompt_cache_hit_ratio =
    cacheMeasuredTokens > 0 ? usageTotal.prompt_cache_hit_tokens / cacheMeasuredTokens : undefined
  return usageTotal
}
