import { fetchGetConversations, fetchCreateConversation, fetchGetMessages, fetchDeleteConversation, fetchUpdateConversationTitle, fetchDeleteMessage } from '@/api/ai-chat'
import { useStreamResponse } from '@/hooks/useStreamResponse'
import { useAiSettingsStore } from '@/store/modules/aiSettings'

export function useChat(contextType = 'global', contextId?: string, initialConvId?: string) {
  const conversations = ref<any[]>([])
  const currentConvId = ref<string>('')
  const messages = ref<any[]>([])
  const streamingId = ref<string>('')
  const streamingChunkCount = ref(0)
  const messagesLoading = ref(false)

  const { sendMessage: streamSendMessage, stopGeneration, isGenerating } = useStreamResponse()

  const loadConversations = async () => {
    try {
      const aiSettings = useAiSettingsStore()
      const res = await fetchGetConversations({ contextType, contextId, sortOrder: aiSettings.sortOrder })
      conversations.value = res.records || []
      if (initialConvId && conversations.value.some((c: any) => c.id === initialConvId)) {
        await selectConversation(initialConvId)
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
    messagesLoading.value = true
    try {
      const res = await fetchGetMessages(convId)
      messages.value = (res.records || []).map((m: any) => ({
        ...m,
        thinkingContent: m.thinkingContent || '',
        showThinking: false
      }))
    } catch (error) {
      console.error('获取消息失败:', error)
    } finally {
      messagesLoading.value = false
    }
  }

  const createConversation = async () => {
    try {
      const res: any = await fetchCreateConversation({ contextType, contextId })
      currentConvId.value = res.id
      messages.value = []
      await loadConversations()
      return res
    } catch (error) {
      console.error('创建会话失败:', error)
      return null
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

  const sendMessage = async (text: string, enableThinking?: boolean) => {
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
      thinkingContent: '',
      showThinking: false,
      createdAt: new Date().toISOString()
    }
    messages.value = [...messages.value, aiMsg]
    streamingId.value = msgId

    await streamSendMessage(
      { conversationId: convId, message: text, contextType, contextId, enableThinking },
      (chunk) => {
        streamingChunkCount.value++
        const idx = messages.value.findIndex(m => m.id === streamingId.value)
        if (idx !== -1) {
          messages.value[idx].content += chunk
        }
      },
      (data) => {
        const idx = messages.value.findIndex(m => m.id === streamingId.value)
        if (idx !== -1) {
          const msg = messages.value[idx]
          msg.serverId = data.messageId || msg.serverId
          msg.conversationId = data.conversationId || convId
          msg.showThinking = false
        }
        streamingId.value = ''
      },
      (error) => {
        console.error('[useChat] AI响应错误:', error)
        const idx = messages.value.findIndex(m => m.id === streamingId.value)
        if (idx !== -1) {
          messages.value[idx].content = error
        }
        streamingId.value = ''
      },
      enableThinking ? (thinking) => {
        const idx = messages.value.findIndex(m => m.id === streamingId.value)
        if (idx !== -1) {
          messages.value[idx].thinkingContent += thinking
          messages.value[idx].showThinking = true
        }
      } : undefined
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

  return {
    conversations,
    currentConvId,
    messages,
    streamingId,
    streamingChunkCount,
    messagesLoading,
    isGenerating,
    loadConversations,
    selectConversation,
    createConversation,
    deleteConversation,
    renameConversation,
    sendMessage,
    stopGeneration,
    regenerateMessage,
    deleteMessage
  }
}
