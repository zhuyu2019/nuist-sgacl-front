import { reactive, ref } from 'vue'
import { syncAssistantMessageEvents } from '../../composables/infra/message-events'
import { createChatController } from '../infra/create-chat-controller'
import type { ChatControllerAction } from '../infra/chat-controller-types'
import type { TodoPanelItem } from '../features/todo-items'

export interface LocalAiChatEvent {
  id: string
  conversationId: string
  type: string
  data: Record<string, any>
  createdAt: string
}

export interface ProjectedLocalAiChat {
  messages: any[]
  latestTodos: TodoPanelItem[]
  latestAgentEvents: any[]
}

export function createLocalAiChatEvent(
  conversationId: string,
  type: string,
  data: Record<string, any> = {}
): LocalAiChatEvent {
  const createdAt = new Date().toISOString()
  return {
    id: `${type}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    conversationId,
    type,
    data,
    createdAt
  }
}

const getMessageId = (event: LocalAiChatEvent) =>
  String(event.data?.messageId || event.data?.id || '').trim()

const sortEvents = (events: LocalAiChatEvent[]) =>
  [...(events || [])]
    .map((event, index) => ({ event, index }))
    .sort((a, b) => {
      const time = String(a.event.createdAt || '').localeCompare(String(b.event.createdAt || ''))
      return time || a.index - b.index
    })
    .map((item) => item.event)

export function projectLocalAiEventsToMessages(
  events: LocalAiChatEvent[],
  options: { reasoningEffort?: string } = {}
): ProjectedLocalAiChat {
  const messages = ref<any[]>([])
  const streamingId = ref('')
  const localAgentEvents = ref<any[]>([])
  const latestTodos = ref<TodoPanelItem[]>([])
  const localAgentDebug = reactive({
    lastEventType: '',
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
    reasoningEffort: options.reasoningEffort || ''
  })
  const controller = createChatController({
    messages,
    streamingId,
    localAgentEvents,
    latestTodos,
    localAgentDebug,
    aiSettings: { reasoningEffort: options.reasoningEffort || '' }
  })

  const setAssistantTarget = (messageId: string) => {
    if (!messageId) return false
    const message = messages.value.find((item) => item.id === messageId && item.role === 'assistant')
    if (!message) return false
    streamingId.value = messageId
    localAgentEvents.value = Array.isArray(message.agentEvents)
      ? [...message.agentEvents]
      : Array.isArray(message.runTrace?.events)
        ? [...message.runTrace.events]
        : []
    return true
  }

  for (const event of sortEvents(events)) {
    const data = event.data || {}

    if (event.type === 'user.message') {
      const messageId = getMessageId(event) || event.id
      messages.value.push({
        id: messageId,
        conversationId: event.conversationId,
        role: 'user',
        content: String(data.content || ''),
        createdAt: data.createdAt || event.createdAt,
        segments: [],
        events: []
      })
      continue
    }

    if (event.type === 'assistant.message.created') {
      const messageId = getMessageId(event) || event.id
      const message = {
        id: messageId,
        conversationId: event.conversationId,
        role: 'assistant',
        content: '',
        citations: [],
        segments: [],
        events: [],
        agentEvents: [],
        runTrace: {
          version: 1,
          events: [],
          updatedAt: event.createdAt
        },
        runMeta: data.runMeta || {},
        createdAt: data.createdAt || event.createdAt
      }
      messages.value.push(message)
      streamingId.value = messageId
      localAgentEvents.value = []
      continue
    }

    if (event.type === 'message.deleted') {
      const messageId = getMessageId(event)
      messages.value = messages.value.filter((message) => message.id !== messageId)
      continue
    }

    if (!setAssistantTarget(getMessageId(event))) continue

    if (event.type === 'assistant.trace.event') {
      controller.dispatch({ type: 'trace.event', event: data.event })
      continue
    }

    if (event.type === 'assistant.action') {
      const action = data.action as ChatControllerAction
      if (action?.type === 'run.completed') {
        controller.dispatch({ type: 'trace.event', event: { type: 'run.completed', data: action.data } })
      }
      controller.dispatch(action)
      continue
    }

    if (event.type === 'assistant.message.patch') {
      const message = messages.value.find((item) => item.id === getMessageId(event))
      if (!message) continue
      Object.assign(message, data.patch || {})
      syncAssistantMessageEvents(message)
      controller.dispatch({ type: 'trace.sync' })
    }
  }

  streamingId.value = ''
  messages.value.forEach((message) => {
    if (message.role === 'assistant') syncAssistantMessageEvents(message)
  })
  controller.dispatch({ type: 'trace.sync' })

  return {
    messages: messages.value,
    latestTodos: latestTodos.value,
    latestAgentEvents: localAgentEvents.value
  }
}
