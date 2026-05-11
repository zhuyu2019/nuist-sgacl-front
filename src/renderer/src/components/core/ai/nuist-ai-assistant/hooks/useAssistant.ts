import {
  fetchGetConversations,
  fetchCreateConversation,
  fetchGetMessages,
  fetchDeleteMessage,
  fetchDeleteConversation,
  fetchUpdateConversationTitle
} from '@/api/ai-chat'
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

  watch(
    () => useAiSettingsStore().sortOrder,
    () => {
      loadConversations()
    }
  )

  const selectConversation = async (convId: string) => {
    currentConvId.value = convId
    messages.value = []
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
              id: m.id,
              role: 'assistant',
              content: '',
              thinkingContent: '',
              showThinking: false,
              toolRounds: [],
              showToolCalls: false,
              createdAt: m.createdAt,
              segments: []
            }
            grouped.push(currentGroup)
          }
          if (m.content) currentGroup.content = m.content
          if (m.tokens) currentGroup.total_tokens = m.tokens
          if (m.promptTokens) currentGroup.prompt_tokens = m.promptTokens
          if (m.completionTokens) currentGroup.completion_tokens = m.completionTokens
          if (m.reasoningTokens) currentGroup.reasoning_tokens = m.reasoningTokens
          if (m.durationMs) currentGroup.duration_ms = m.durationMs
          if (m.thinkingContent) currentGroup.thinkingContent += m.thinkingContent
          if (m.toolCalls && typeof m.toolCalls === 'string') {
            try {
              const rawCalls: any[] = JSON.parse(m.toolCalls)
              const calls = rawCalls.map((c: any) => {
                let args = c.function?.arguments
                if (typeof args === 'string') {
                  try {
                    args = JSON.parse(args)
                  } catch {
                    args = {}
                  }
                }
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
    onChunk?: (chunk: string) => void,
    enableThinking?: boolean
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
      thinkingContent: '',
      segments: [],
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
        enableThinking: enableThinking ?? ctxSettings.defaultThinking,
        proxyEnabled: aiSettings.proxyEnabled,
        proxyUrl: aiSettings.proxyUrl,
        proxyTools: aiSettings.proxyTools,
        agentKeys: aiSettings.agentKeys,
        tools: ctxSettings.toolsEnabled ? ctxSettings.allowedTools : [],
        enabledAgents: ctxSettings.toolsEnabled ? ctxSettings.enabledAgents : [],
        agentTools: ctxSettings.toolsEnabled ? ctxSettings.agentTools : {}
      },
      {
        onThinking: (thinking) => {
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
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
        },
        onChunk: (chunk) => {
          streamingChunkCount.value++
          if (isWaiting.value) isWaiting.value = false
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].content += chunk
          }
          onChunk?.(chunk)
        },
        onDone: (data) => {
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx !== -1) {
            const msg = messages.value[idx]
            msg.serverId = data.messageId || msg.serverId
            msg.conversationId = data.conversationId || convId
            if (msg.segments) {
              msg.segments = msg.segments.map((s: any) => ({
                ...s,
                showThinking: false,
                showToolCalls: false,
                showAgentDetail: false
              }))
            }
          }
          streamingId.value = ''
          loading.value = false
        },
        onError: (error) => {
          console.error('AI响应错误:', error)
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].content = error
          }
          streamingId.value = ''
          loading.value = false
          isWaiting.value = false
        },
        onToolCalls: (calls) => {
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          const segs = msg.segments || []

          const toolCalls = calls.filter((c: any) => c.category !== 'agent')
          const agentCalls = calls.filter((c: any) => c.category === 'agent')

          if (toolCalls.length) {
            segs.push({
              _id: Date.now() + Math.random(),
              type: 'tool',
              calls: toolCalls.map((c: any) => ({ ...c })),
              showToolCalls: true
            })
          }

          for (const ac of agentCalls) {
            segs.push({
              _id: Date.now() + Math.random(),
              type: 'agent',
              agentName: ac.name,
              label: ac.label,
              icon: ac.icon,
              result: '',
              agentMessages: [],
              showAgentDetail: true
            })
          }

          msg.segments = [...segs]
        },
        onToolResult: (result) => {
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          const segs = msg.segments || []

          if (result.is_agent) {
            for (let i = segs.length - 1; i >= 0; i--) {
              if (segs[i].type === 'agent' && segs[i].agentName === result.agent_name) {
                segs[i] = {
                  ...segs[i],
                  result: result.content,
                  agentMessages: result.agent_messages,
                  thinkingTime: result.thinking_time,
                  totalTime: result.total_time,
                  toolCallsDetail: result.tool_calls_detail,
                  tokenUsage: result.token_usage
                }
                break
              }
            }
            msg.segments = [...segs]
            return
          }

          for (let i = segs.length - 1; i >= 0; i--) {
            if (segs[i].type === 'tool') {
              const call = segs[i].calls?.find((c: any) => c.id === result.id)
              if (call) {
                call.result = result.content
                break
              }
            }
          }
          msg.segments = [...segs]
        },
        onAgentChunk: (ac: any) => {
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          const segs = msg.segments || []
          const agentSeg = segs.find(
            (s: any) => s.type === 'agent' && s.agentName === ac.agent_name
          )
          if (!agentSeg) return
          const ams = agentSeg.agentMessages || []

          if (ac.type === 'thinking') {
            const last = ams.length > 0 ? ams[ams.length - 1] : null
            if (last && last.role === 'assistant' && last.reasoning_content !== undefined) {
              last.reasoning_content = (last.reasoning_content || '') + ac.data
            } else {
              ams.push({ role: 'assistant', reasoning_content: ac.data, content: '' })
            }
          } else if (ac.type === 'assistant_msg') {
            const last = ams.length > 0 ? ams[ams.length - 1] : null
            if (
              last &&
              last.role === 'assistant' &&
              !last.content &&
              last.reasoning_content !== undefined
            ) {
              Object.assign(last, ac.data)
            } else {
              ams.push(ac.data)
            }
          } else if (ac.type === 'tool_calls') {
            if (ams.length > 0) {
              const last = ams[ams.length - 1]
              if (last.role === 'assistant' && !last.tool_calls) {
                last.tool_calls = ac.data
              }
            }
          } else if (ac.type === 'tool_result') {
            ams.push({
              role: 'tool',
              tool_call_id: ac.data.id || ac.data.name,
              content: ac.data.content
            })
          }

          agentSeg.agentMessages = [...ams]
          msg.segments = [...segs]
        },
        onUsage: (usage) => {
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          msg.total_tokens = usage.total_tokens
          msg.prompt_tokens = usage.prompt_tokens
          msg.completion_tokens = usage.completion_tokens
          msg.reasoning_tokens = usage.reasoning_tokens
          msg.duration_ms = usage.duration_ms
        }
      }
    )
  }

  const regenerateMessage = async (msg: any) => {
    const msgIndex = messages.value.findIndex((m) => m.id === msg.id)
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
      messages.value = messages.value.filter((m) => m.id !== msg.id)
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
