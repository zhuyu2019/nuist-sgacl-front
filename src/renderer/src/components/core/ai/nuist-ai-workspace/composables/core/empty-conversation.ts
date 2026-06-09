import {
  fetchDeleteLocalAiConversation,
  fetchLocalAiEvents,
  fetchLocalAiMessages
} from '@/api/local-ai-chat'
import { getMessageEvents } from '../infra/message-events'

const hasText = (value: unknown) => String(value || '').trim().length > 0

const hasNonEmptyJson = (value: unknown) => {
  if (Array.isArray(value)) return value.length > 0
  if (!hasText(value)) return false
  try {
    const parsed = JSON.parse(String(value))
    if (Array.isArray(parsed)) return parsed.length > 0
    if (parsed && typeof parsed === 'object') return Object.keys(parsed).length > 0
    return Boolean(parsed)
  } catch {
    return true
  }
}

export const isMeaningfulAiMessage = (message: any) => {
  if (!message) return false
  if (message.role === 'user') return true
  if (hasText(message.content) || getMessageEvents(message).length > 0) return true
  if (Array.isArray(message.citations) && message.citations.length > 0) return true
  if (hasNonEmptyJson(message.toolCalls)) return true
  return false
}

export const isEmptyAiConversationMessages = (messages: any[]) => {
  return !(messages || []).some(isMeaningfulAiMessage)
}

export const isMeaningfulAiEvent = (event: any) => {
  if (!event) return false
  const type = String(event.type || '')
  const data = event.data && typeof event.data === 'object' ? event.data : {}
  if (type === 'user.message') return hasText(data.content)
  if (type === 'assistant.action') return Boolean(data.action)
  if (type === 'assistant.trace.event') return Boolean(data.event)
  if (type === 'assistant.message.patch') return Boolean(data.patch)
  return false
}

export const isEmptyAiConversationEvents = (events: any[]) => {
  return !(events || []).some(isMeaningfulAiEvent)
}

export async function cleanupEmptyLocalAiConversations(
  conversations: any[],
  options: { protectedIds?: Iterable<string> } = {}
) {
  const protectedIds = new Set(Array.from(options.protectedIds || []).filter(Boolean))
  const deletedIds: string[] = []

  for (const conversation of conversations || []) {
    const conversationId = String(conversation?.id || '')
    if (!conversationId || protectedIds.has(conversationId)) continue

    try {
      const eventRes = await fetchLocalAiEvents(conversationId)
      if (!isEmptyAiConversationEvents(eventRes.records || [])) continue

      const res = await fetchLocalAiMessages(conversationId)
      if (!isEmptyAiConversationMessages(res.records || [])) continue

      await fetchDeleteLocalAiConversation(conversationId)
      deletedIds.push(conversationId)
    } catch (error) {
      console.error('清理空 AI 会话失败:', error)
    }
  }

  return deletedIds
}
