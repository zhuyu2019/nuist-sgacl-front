import { fetchGetConversations, fetchCreateConversation, fetchGetMessages, fetchDeleteConversation, fetchUpdateConversationTitle, fetchDeleteMessage } from '@/api/ai-chat'
import { useStreamResponse } from '@/hooks/useStreamResponse'
import { useAiSettingsStore } from '@/store/modules/aiSettings'

export function useChat(contextType = 'global', contextId?: string, initialConvId?: string) {
  const aiSettings = useAiSettingsStore()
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
      const grouped: any[] = []
      let currentGroup: any = null
      const records: any[] = (res as any).records || []
      for (const m of records) {
        if (m.role === 'user') {
          currentGroup = null
          grouped.push({ ...m, segments: [] })
          continue
        }
        if (m.role === 'assistant') {
          if (!currentGroup) {
            currentGroup = {
              id: m.id, role: 'assistant', content: '', thinkingContent: '',
              showThinking: false, toolRounds: [], showToolCalls: false,
              createdAt: m.createdAt, segments: []
            }
            grouped.push(currentGroup)
          }
          if (m.content) currentGroup.content = m.content
          if (m.thinkingContent) currentGroup.thinkingContent += m.thinkingContent
          if (m.toolCalls && typeof m.toolCalls === 'string') {
            try {
              const rawCalls: any[] = JSON.parse(m.toolCalls)
              const calls = rawCalls.map((c: any) => {
                let args = c.function?.arguments
                if (typeof args === 'string') { try { args = JSON.parse(args) } catch { args = {} } }
                return { ...c, arguments: args || {} }
              })
              currentGroup.toolRounds.push({ calls })
            } catch {}
          }
        }
      }
      messages.value = grouped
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
      segments: [],
      createdAt: new Date().toISOString()
    }
    messages.value = [...messages.value, aiMsg]
    streamingId.value = msgId

    const ctxSettings = aiSettings.getContextSettings(contextType)
    await streamSendMessage(
      {
        conversationId: convId,
        message: text,
        contextType,
        contextId,
        enableThinking: enableThinking ?? ctxSettings.defaultThinking,
        temperature: ctxSettings.temperature,
        maxHistoryRounds: ctxSettings.maxHistoryRounds,
        customPrompt: ctxSettings.customPrompt,
        proxyEnabled: aiSettings.proxyEnabled,
        proxyUrl: aiSettings.proxyUrl,
        proxyTools: aiSettings.proxyTools,
        tools: ctxSettings.toolsEnabled ? ctxSettings.allowedTools : []
      },
      {
        onChunk: (chunk) => {
          streamingChunkCount.value++
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].content += chunk
          }
        },
        onDone: (data) => {
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx !== -1) {
            const msg = messages.value[idx]
            msg.serverId = data.messageId || msg.serverId
            msg.conversationId = data.conversationId || convId
            if (msg.segments) {
              msg.segments = msg.segments.map((s: any) => ({
                ...s,
                showThinking: false,
                showToolCalls: false
              }))
            }
          }
          streamingId.value = ''
        },
        onError: (error) => {
          console.error('[useChat] AI响应错误:', error)
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].content = error
          }
          streamingId.value = ''
        },
        onThinking: enableThinking ? (thinking) => {
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          const segs = msg.segments || []
          const last = segs.length > 0 ? segs[segs.length - 1] : null
          if (last && last.type === 'thinking') {
            last.thinkingContent = (last.thinkingContent || '') + thinking
          } else {
            segs.push({
              _id: Date.now() + Math.random(),
              type: 'thinking',
              thinkingContent: thinking,
              showThinking: true
            })
          }
          msg.segments = [...segs]
        } : undefined,
        onToolCalls: (calls) => {
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          const segs = msg.segments || []
          segs.push({
            _id: Date.now() + Math.random(),
            type: 'tool',
            calls: calls.map((c: any) => ({ ...c })),
            showToolCalls: true
          })
          msg.segments = [...segs]
        },
        onToolResult: (result) => {
          const idx = messages.value.findIndex(m => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          const segs = msg.segments || []
          for (let i = segs.length - 1; i >= 0; i--) {
            if (segs[i].type === 'tool') {
              const call = segs[i].calls?.find((c: any) => c.id === result.id)
              if (call) { call.result = result.content; break }
            }
          }
          msg.segments = [...segs]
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
