import request from '@/utils/http'

export function fetchGetProviderList() {
  return window.api.agentListProviders()
}

export function fetchCreateProvider(params: Api.AiManage.ProviderCreate) {
  return window.api.agentCreateProvider(params)
}

export function fetchUpdateProvider(providerId: string, params: Api.AiManage.ProviderUpdate) {
  return window.api.agentUpdateProvider(providerId, params)
}

export function fetchDeleteProvider(providerId: string) {
  return window.api.agentDeleteProvider(providerId)
}

// ==================== API Key管理 ====================

export function fetchGetApiKeyList(params?: Api.AiManage.ApiKeySearchParams) {
  return window.api.agentListApiKeys(params)
}

export function fetchCreateApiKey(params: Api.AiManage.ApiKeyCreate) {
  return window.api.agentCreateApiKey(params)
}

export function fetchUpdateApiKey(keyId: string, params: Api.AiManage.ApiKeyUpdate) {
  return window.api.agentUpdateApiKey(keyId, params)
}

export function fetchDeleteApiKey(keyId: string) {
  return window.api.agentDeleteApiKey(keyId)
}

export function fetchSetDefaultApiKey(keyId: string) {
  return window.api.agentSetDefaultApiKey(keyId)
}

// ==================== Token 统计 ====================

export function fetchGetTokenDailyStats(days?: number) {
  return request.get<Api.AiManage.TokenDailyItem[]>({
    url: '/api/ai/token-stats/daily',
    params: { days }
  })
}

export function fetchGetTokenSummary(days?: number) {
  return request.get<Api.AiManage.TokenSummary>({
    url: '/api/ai/token-stats/summary',
    params: { days }
  })
}

export function fetchGetTokenStatsByKey(days?: number) {
  return request.get<Api.AiManage.TokenByKeyItem[]>({
    url: '/api/ai/token-stats/by-key',
    params: { days }
  })
}

export function fetchGetTokenConversations(params?: {
  days?: number
  current?: number
  size?: number
}) {
  return request.get<Api.AiManage.TokenConversationResponse>({
    url: '/api/ai/token-stats/conversations',
    params: {
      days: params?.days,
      page: params?.current,
      size: params?.size
    }
  })
}

export function fetchSyncTokenConsumption(params: {
  source?: string
  sourceRunId: string
  sourceRound?: number
  sourceConversationId?: string
  sourceConversationTitle?: string
  sourceKeyName?: string
  model?: string
  promptTokens?: number
  completionTokens?: number
  reasoningTokens?: number
  totalTokens?: number
  durationMs?: number
}) {
  return request.post<{ created: boolean; id: string }>({
    url: '/api/ai/token-stats/sync',
    data: params
  })
}
