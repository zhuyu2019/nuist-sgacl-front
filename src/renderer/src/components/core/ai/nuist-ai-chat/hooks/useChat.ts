import { fetchGetConversations, fetchCreateConversation, fetchGetMessages, fetchDeleteConversation, fetchUpdateConversationTitle, fetchDeleteMessage } from '@/api/ai-chat'
import { useStreamResponse } from '@/hooks/useStreamResponse'

export function useChat() {
  const conversations = ref<any[]>([])
  const currentConvId = ref<string>('')
  const messages = ref<any[]>([])
  const streamingContent = ref('')
  const loading = ref(false)
  const messagesLoading = ref(false)

  const { sendMessage: streamSendMessage, stopGeneration, isGenerating } = useStreamResponse()

  const loadConversations = async () => {
    try {
      const res = await fetchGetConversations({ contextType: 'global' })
      conversations.value = res.records || []
    } catch (error) {
      console.error('获取会话列表失败:', error)
    }
  }

  const selectConversation = async (convId: string) => {
    currentConvId.value = convId
    messages.value = []
    messagesLoading.value = true
    try {
      const res = await fetchGetMessages(convId)
      messages.value = res.records || []
    } catch (error) {
      console.error('获取消息失败:', error)
    } finally {
      messagesLoading.value = false
    }
  }

  const createConversation = async () => {
    try {
      const res: any = await fetchCreateConversation({ contextType: 'global' })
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

  const sendMessage = async (text: string) => {
    console.log('[useChat] sendMessage 开始, text:', text)
    let convId = currentConvId.value
    if (!convId) {
      const conv = await createConversation()
      if (!conv) return
      convId = conv.id
    }

    const userMsg: any = {
      id: Date.now().toString(),
      conversationId: convId,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString()
    }
    messages.value = [...messages.value, userMsg]
    console.log('[useChat] 添加用户消息, messages.length:', messages.value.length)
    loading.value = true
    streamingContent.value = ''

    await streamSendMessage(
      { conversationId: convId, message: text },
      (chunk) => {
        streamingContent.value += chunk
      },
      (data) => {
        console.log('[useChat] onDone 被调用, data:', data)
        console.log('[useChat] streamingContent 长度:', streamingContent.value.length)
        const aiMsg: any = {
          id: data.messageId || Date.now().toString(),
          conversationId: data.conversationId,
          role: 'assistant',
          content: streamingContent.value,
          createdAt: new Date().toISOString()
        }
        messages.value = [...messages.value, aiMsg]
        console.log('[useChat] 添加AI消息, messages.length:', messages.value.length)
        streamingContent.value = ''
        loading.value = false
      },
      (error) => {
        console.error('[useChat] onError 被调用, error:', error)
        loading.value = false
        streamingContent.value = ''
        messages.value = [...messages.value, {
          id: 'error-' + Date.now(),
          conversationId: convId,
          role: 'assistant' as const,
          content: '错误: ' + error,
          createdAt: new Date().toISOString()
        }]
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
      await fetchDeleteMessage(msg.id)
      messages.value = messages.value.filter(m => m.id !== msg.id)
    } catch (error) {
      console.error('删除消息失败:', error)
    }
  }

  return {
    conversations,
    currentConvId,
    messages,
    streamingContent,
    loading,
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
