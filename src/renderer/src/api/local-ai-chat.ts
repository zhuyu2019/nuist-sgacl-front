import { useUserStore } from '@/store/modules/user'

function getLocalUserId(): string {
  const userStore = useUserStore()
  return String(userStore.info?.userId || userStore.accessToken || 'anonymous')
}

export function fetchLocalAiConversations(params?: {
  contextType?: string
  contextId?: string
  sortOrder?: string
}) {
  return window.api.listLocalAiConversations(getLocalUserId(), params)
}

export function fetchCreateLocalAiConversation(params: {
  contextType: string
  contextId?: string
  title?: string
  mode?: 'chat' | 'project'
  workspace?: string
  workspaceName?: string
}) {
  return window.api.createLocalAiConversation(getLocalUserId(), params)
}

export function fetchDeleteLocalAiConversation(convId: string) {
  return window.api.deleteLocalAiConversation(getLocalUserId(), convId)
}

export function fetchUpdateLocalAiConversationTitle(convId: string, title: string) {
  return window.api.updateLocalAiConversationTitle(getLocalUserId(), convId, title)
}

export function fetchUpdateLocalAiConversationMeta(
  convId: string,
  payload: { mode?: 'chat' | 'project'; workspace?: string; workspaceName?: string }
) {
  return window.api.updateLocalAiConversationMeta(getLocalUserId(), convId, payload)
}

export function fetchLocalAiMessages(convId: string) {
  return window.api.listLocalAiMessages(getLocalUserId(), convId)
}

export function fetchUpsertLocalAiMessage(message: any) {
  return window.api.upsertLocalAiMessage(getLocalUserId(), message)
}

export function fetchSaveLocalAiMessages(conversationId: string, messages: any[]) {
  return window.api.saveLocalAiMessages(getLocalUserId(), conversationId, messages)
}

export function fetchDeleteLocalAiMessage(conversationId: string, messageId: string) {
  return window.api.deleteLocalAiMessage(getLocalUserId(), conversationId, messageId)
}

export function fetchLocalAiEvents(convId: string) {
  return window.api.listLocalAiEvents(getLocalUserId(), convId)
}

export function fetchSaveLocalAiEvents(conversationId: string, events: any[]) {
  return window.api.saveLocalAiEvents(getLocalUserId(), conversationId, events)
}

export function fetchAppendLocalAiEvent(event: any) {
  return window.api.appendLocalAiEvent(getLocalUserId(), event)
}
