import request from '@/utils/http'

// ==================== AI提供商 ====================

export function fetchGetProviderList() {
  return request.get<{ records: Api.AiManage.ProviderItem[]; total: number }>({
    url: '/api/ai/provider/list'
  })
}

export function fetchCreateProvider(params: Api.AiManage.ProviderCreate) {
  return request.post({
    url: '/api/ai/provider',
    params
  })
}

export function fetchUpdateProvider(providerId: string, params: Api.AiManage.ProviderUpdate) {
  return request.put({
    url: `/api/ai/provider/${providerId}`,
    params
  })
}

export function fetchDeleteProvider(providerId: string) {
  return request.del({
    url: `/api/ai/provider/${providerId}`
  })
}

// ==================== API Key管理 ====================

export function fetchGetApiKeyList(params?: Api.AiManage.ApiKeySearchParams) {
  return request.get<{ records: Api.AiManage.ApiKeyItem[]; total: number }>({
    url: '/api/ai/api-key/list',
    params
  })
}

export function fetchCreateApiKey(params: Api.AiManage.ApiKeyCreate) {
  return request.post({
    url: '/api/ai/api-key',
    params
  })
}

export function fetchUpdateApiKey(keyId: string, params: Api.AiManage.ApiKeyUpdate) {
  return request.put({
    url: `/api/ai/api-key/${keyId}`,
    params
  })
}

export function fetchDeleteApiKey(keyId: string) {
  return request.del({
    url: `/api/ai/api-key/${keyId}`
  })
}

export function fetchSetDefaultApiKey(keyId: string) {
  return request.put({
    url: `/api/ai/api-key/${keyId}/default`
  })
}

// ==================== AI聊天 ====================

export function fetchGetConversations(params?: {
  contextType?: string
  contextId?: string
  sortOrder?: string
  title?: string
}) {
  return request.get<{ records: Api.AiManage.ConversationItem[]; total: number }>({
    url: '/api/ai/conversations',
    params
  })
}

export function fetchCreateConversation(params: {
  contextType: string
  contextId?: string
  title?: string
}) {
  return request.post({
    url: '/api/ai/conversation',
    params
  })
}

export function fetchDeleteConversation(convId: string) {
  return request.del({
    url: `/api/ai/conversation/${convId}`
  })
}

export function fetchUpdateConversationTitle(convId: string, title: string) {
  return request.put({
    url: `/api/ai/conversation/${convId}/title`,
    params: { title }
  })
}

export function fetchGetMessages(convId: string) {
  return request.get<{ records: Api.AiManage.MessageItem[]; total: number }>({
    url: `/api/ai/conversation/${convId}/messages`
  })
}

export function fetchDeleteMessage(messageId: string) {
  return request.del({
    url: `/api/ai/message/${messageId}`
  })
}

export function fetchExportAiMessage(content: string, title?: string) {
  return request.post<{ url: string; name: string }>({
    url: '/api/ai/export',
    params: { content, title }
  })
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

export function fetchGetTokenConversations(params?: { days?: number; current?: number; size?: number }) {
  return request.get<Api.AiManage.TokenConversationResponse>({
    url: '/api/ai/token-stats/conversations',
    params
  })
}

export function fetchGetToolList() {
  return request.get<Api.AiManage.ToolItem[]>({
    url: '/api/ai/tools'
  })
}

// ==================== 子Agent ====================

export function fetchGetAvailableKeys() {
  return request.get<Api.AiManage.AvailableKeyItem[]>({
    url: '/api/ai/available-keys'
  })
}
