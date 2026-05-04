import { fetchGetConversations, fetchCreateConversation, fetchGetMessages, fetchDeleteMessage, fetchDeleteConversation, fetchUpdateConversationTitle } from '@/api/ai-chat'
import { useStreamResponse } from '@/hooks/useStreamResponse'
import { useAiSettingsStore } from '@/store/modules/aiSettings'

export function useAssistant(contextType: string, contextId?: string, initialConvId?: string) {
  const aiSettings = useAiSettingsStore()
  const conversations = ref<any[]>([])
  const currentConvId = ref<string>('')
  const messages = ref<any[]>([])
  const loading = ref(false)
  const streamingId = ref('')
  const isWaiting = ref(false)
  const streamingChunkCount = ref(0)

  const { sendMessage: streamSend, stopGeneration, isGenerating } = useStreamResponse()

  const loadConversations = async () => {
    try {
      const aiSettings = useAiSettingsStore()
      const res = await fetchGetConversations({
        contextType,
        contextId,
        sortOrder: aiSettings.sortOrder
      })
      conversations.value = res.records || []
      if (initialConvId && conversations.value.some((c: any) => c.id === initialConvId)) {
        await selectConversation(initialConvId)
      } else if (!initialConvId && conversations.value.length > 0) {
        await selectConversation(conversations.value[0].id)
      }
    } catch (error) {
      console.error('获取会话列表失败:', error)
    }
  }

  watch(() => useAiSettingsStore().sortOrder, () => {
    loadConversations()
  })

  const selectConversation = async (convId: string) => {
    currentConvId.value = convId
    messages.value = []
    try {
      const res = await fetchGetMessages(convId)
      messages.value = res.records || []
    } catch (error) {
      console.error('获取消息失败:', error)
    }
  }

  const createConversation = async () => {
    try {
      const res = await fetchCreateConversation({
        contextType,
        contextId
      })
      const conv = res as any
      currentConvId.value = conv.id
      messages.value = []
      await loadConversations()
      return conv
    } catch (error) {
      console.error('创建会话失败:', error)
      return null
    }
  }

  const sendMessage = async (
    text: string,
    selectedText?: string,
    action?: string,
    onChunk?: (chunk: string) => void
  ) => {
    let convId = currentConvId.value
    if (!convId) {
      const conv = await createConversation()
      if (!conv) return
      convId = conv.id
    }

    const userMsg: any = {
      id: 'user-' + Date.now(),
      conversationId: convId,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString()
    }
    messages.value = [...messages.value, userMsg]

    const msgId = Date.now().toString()
    const aiMsg: any = {
      id: msgId,
      conversationId: convId,
      role: 'assistant',
      content: '',
      toolCalls: [],
      toolRounds: [],
      showToolCalls: true,
      createdAt: new Date().toISOString()
    }
    messages.value = [...messages.value, aiMsg]
    streamingId.value = msgId
    loading.value = true
    isWaiting.value = true

    const ctxSettings = aiSettings.getContextSettings(contextType)
    await streamSend(
      {
        conversationId: convId,
        message: text,
        selectedText,
        action,
        contextType,
        contextId,
        tools: ctxSettings.toolsEnabled ? ctxSettings.allowedTools : []
      },
      {
        onChunk: (chunk) => {
          streamingChunkCount.value++
          if (isWaiting.value) isWaiting.value = false
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].content += chunk
          }
          onChunk?.(chunk)
        },
        onDone: (data) => {
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx !== -1) {
            const msg = messages.value[idx]
            msg.serverId = data.messageId || msg.serverId
            msg.conversationId = data.conversationId || convId
            msg.showThinking = false
            msg.showToolCalls = false
          }
          streamingId.value = ''
          loading.value = false
        },
        onError: (error) => {
          console.error('AI响应错误:', error)
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].content = error
          }
          streamingId.value = ''
          loading.value = false
          isWaiting.value = false
        },
        onToolCalls: (calls) => {
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx !== -1) {
            const msg = messages.value[idx]
            const existing = msg.toolCalls || []
            const existingIds = new Set(existing.map((c: any) => c.id))
            const newCalls = calls.filter((c: any) => !existingIds.has(c.id))
            if (newCalls.length) {
              msg.toolCalls = [...existing, ...newCalls]
              msg.toolRounds = [...(msg.toolRounds || []), { calls: newCalls }]
              msg.showToolCalls = true
            }
          }
        },
        onToolResult: (result) => {
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx !== -1) {
            const msg = messages.value[idx]
            const target = (msg.toolCalls || []).find((c: any) => c.id === result.id)
            if (target) { target.result = result.content }
            const rounds = msg.toolRounds || []
            for (let i = rounds.length - 1; i >= 0; i--) {
              const t = rounds[i].calls.find((c: any) => c.id === result.id)
              if (t) { t.result = result.content; break }
            }
          }
        }
      }
    )
  }

  const regenerateMessage = async (msg: any) => {
    const msgIndex = messages.value.findIndex(m => m.id === msg.id)
    if (msgIndex === -1) return

    let userMsgIndex = msgIndex - 1
    while (userMsgIndex >= 0 && messages.value[userMsgIndex].role !== 'user') {
      userMsgIndex--
    }
    if (userMsgIndex < 0) return

    const userMsgContent = messages.value[userMsgIndex].content

    messages.value = messages.value.slice(0, userMsgIndex)

    await sendMessage(userMsgContent)
  }

  const deleteMessage = async (msg: any) => {
    try {
      await fetchDeleteMessage(msg.serverId || msg.id)
      messages.value = messages.value.filter(m => m.id !== msg.id)
    } catch (error) {
      console.error('删除消息失败:', error)
    }
  }

  const deleteConversation = async (convId: string) => {
    try {
      await fetchDeleteConversation(convId)
      if (currentConvId.value === convId) {
        currentConvId.value = ''
        messages.value = []
      }
      await loadConversations()
      if (!currentConvId.value && conversations.value.length > 0) {
        await selectConversation(conversations.value[0].id)
      }
    } catch (error) {
      console.error('删除会话失败:', error)
    }
  }

  const renameConversation = async (convId: string, title: string) => {
    try {
      await fetchUpdateConversationTitle(convId, title)
      await loadConversations()
    } catch (error) {
      console.error('重命名会话失败:', error)
    }
  }

  return {
    conversations,
    currentConvId,
    messages,
    streamingId,
    streamingChunkCount,
    loading,
    isGenerating,
    isWaiting,
    loadConversations,
    selectConversation,
    createConversation,
    sendMessage,
    stopGeneration,
    regenerateMessage,
    deleteMessage,
    deleteConversation,
    renameConversation
  }
}
