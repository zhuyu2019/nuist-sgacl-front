import {
  fetchGetConversations,
  fetchCreateConversation,
  fetchGetMessages,
  fetchDeleteConversation,
  fetchUpdateConversationTitle,
  fetchDeleteMessage
} from '@/api/ai-chat'
import { useStreamResponse } from '@/hooks/useStreamResponse'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import { useLocalToolcall } from '@/hooks/useLocalToolcall'

export function useChat(contextType = 'global', contextId?: string, initialConvId?: string) {
  const aiSettings = useAiSettingsStore()
  const conversations = ref<any[]>([])
  const currentConvId = ref<string>('')
  const messages = ref<any[]>([])
  const streamingId = ref<string>('')
  const streamingChunkCount = ref(0)
  const messagesLoading = ref(false)

  const isAgentProcessing = ref(false)

  const { sendMessage: streamSendMessage, stopGeneration, isGenerating } = useStreamResponse()

  // 注册终端执行结果回调——更新消息中的终端段
  const { setOnResultCallback } = useLocalToolcall()
  setOnResultCallback((result) => {
    // 用 tool_call_id 精确匹配终端段（比 status 更可靠）
    const targetId = result.tool_call_id
    for (let mi = 0; mi < messages.value.length; mi++) {
      const msg = messages.value[mi]
      const segs = msg.segments || []
      const segIdx = segs.findIndex(
        (s: any) => s.type === 'terminal' && s.toolCallId === targetId
      )
      if (segIdx !== -1) {
        const newSegs = [...segs]
        newSegs[segIdx] = {
          ...newSegs[segIdx],
          status: result.status === 'done' ? 'done' : 'error',
          output: result.stdout,
          stderr: result.stderr,
          exitCode: result.exit_code,
          duration: result.duration_ms ? result.duration_ms / 1000 : undefined
        }
        msg.segments = newSegs
        return
      }
    }
    // 没找到对应 toolCallId 的终端段，按 status 兜底
    for (let mi = 0; mi < messages.value.length; mi++) {
      const msg = messages.value[mi]
      const segs = msg.segments || []
      const segIdx = segs.findIndex(
        (s: any) => s.type === 'terminal' && s.status === 'pending'
      )
      if (segIdx !== -1) {
        const newSegs = [...segs]
        newSegs[segIdx] = {
          ...newSegs[segIdx],
          toolCallId: result.tool_call_id,
          status: result.status === 'done' ? 'done' : 'error',
          output: result.stdout,
          stderr: result.stderr,
          exitCode: result.exit_code,
          duration: result.duration_ms ? result.duration_ms / 1000 : undefined
        }
        msg.segments = newSegs
        return
      }
    }
  })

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
        if (m.parentId) continue // 子Agent消息由父消息的 agent segment 渲染
        if (m.role === 'assistant') {
          if (!currentGroup) {
            currentGroup = {
              id: m.id,
              role: 'assistant',
              content: '',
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
          if (m.citations) currentGroup.citations = m.citations

          const hasAgentSeg = currentGroup.segments?.some((s: any) => s.type === 'agent')

          if (m.thinkingContent) {
            if (hasAgentSeg) {
              currentGroup.segments.push({
                _id: Date.now() + Math.random(),
                type: 'thinking',
                thinkingContent: m.thinkingContent,
                showThinking: false
              })
            } else {
              currentGroup.segments.push({
                _id: Date.now() + Math.random(),
                type: 'thinking',
                thinkingContent: m.thinkingContent,
                showThinking: false
              })
            }
          }

          if (m.toolCalls && typeof m.toolCalls === 'string') {
            try {
              const rawCalls: any[] = JSON.parse(m.toolCalls)

              const terminalCalls = rawCalls.filter(
                (c: any) => c.function?.name === 'execute_terminal' || c.name === 'execute_terminal'
              )
              const toolCalls = rawCalls.filter(
                (c: any) => !c.is_agent && c.function?.name !== 'execute_terminal' && c.name !== 'execute_terminal'
              )
              const agentCalls = rawCalls.filter((c: any) => c.is_agent)

              if (toolCalls.length) {
                const calls = toolCalls.map((c: any) => {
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
                currentGroup.segments.push({
                  _id: Date.now() + Math.random(),
                  type: 'tool',
                  calls,
                  showToolCalls: false
                })
              }

              for (const tc of terminalCalls) {
                let args = {}
                try {
                  args =
                    typeof tc.function?.arguments === 'string'
                      ? JSON.parse(tc.function.arguments)
                      : tc.function?.arguments || {}
                } catch {}

                let resultData = null
                if (tc.result) {
                  try {
                    resultData = JSON.parse(tc.result)
                  } catch {}
                }

                currentGroup.segments.push({
                  _id: Date.now() + Math.random(),
                  type: 'terminal',
                  toolCallId: tc.id,
                  command: (args as any).command || '',
                  description: (args as any).description || '',
                  workdir: (args as any).workdir || '',
                  output: resultData?.stdout || '',
                  stderr: resultData?.stderr || '',
                  exitCode: resultData?.exit_code ?? null,
                  status: tc.result ? (resultData?.exit_code === 0 ? 'done' : 'error') : 'pending',
                  duration: resultData?.duration_ms ? resultData.duration_ms / 1000 : undefined,
                  showTerminal: false
                })
              }

              for (const ac of agentCalls) {
                const childMsg = records.find((r: any) => r.parentId === m.id)
                let agentMessages: any[] = []
                let tokenUsage: any = null
                let totalTime = 0
                if (childMsg?.toolCalls) {
                  try {
                    agentMessages = JSON.parse(childMsg.toolCalls)
                  } catch {}
                  tokenUsage = {
                    total_tokens: childMsg.tokens || 0,
                    prompt_tokens: childMsg.promptTokens || 0,
                    completion_tokens: childMsg.completionTokens || 0,
                    reasoning_tokens: childMsg.reasoningTokens || 0
                  }
                  totalTime = (childMsg.durationMs || 0) / 1000
                }
                currentGroup.segments.push({
                  _id: Date.now() + Math.random(),
                  type: 'agent',
                  agentName: ac.agent_name,
                  label: ac.label || ac.agent_name,
                  icon: ac.icon || 'robot',
                  result: ac.result || '',
                  agentMessages,
                  tokenUsage,
                  totalTime,
                  showAgentDetail: false
                })
              }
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
      citations: [],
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
        agentKeys: aiSettings.agentKeys,
        tools: ctxSettings.toolsEnabled ? ctxSettings.allowedTools : [],
        enabledAgents: ctxSettings.toolsEnabled ? ctxSettings.enabledAgents : [],
        agentTools: ctxSettings.toolsEnabled ? ctxSettings.agentTools : {},
        ragEnabled: ctxSettings.ragEnabled,
        ragKnowledgeId: ctxSettings.ragKnowledgeId,
        ragKnowledgeMode: ctxSettings.ragKnowledgeMode,
        ragTopK: ctxSettings.ragTopK,
        ragMinScore: ctxSettings.ragMinScore
      },
      {
        onChunk: (chunk) => {
          streamingChunkCount.value++
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].content += chunk
          }
        },
        onCitations: (citations) => {
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].citations = citations
          }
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
        },
        onError: (error) => {
          console.error('[useChat] AI响应错误:', error)
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx !== -1) {
            messages.value[idx].content = error
          }
          streamingId.value = ''
        },
        onThinking: enableThinking
          ? (thinking) => {
              if (isAgentProcessing.value) {
                // agent 处理期间：主对话 thinking 不追加到 segments，内容已通过 onAgentChunk 处理
                return
              }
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
            }
          : undefined,
        onToolCalls: (calls) => {
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          const segs = msg.segments || []

          const toolCalls = calls.filter((c: any) => c.category !== 'agent' && c.name !== 'execute_terminal')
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
        onToolResult: (result: any) => {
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
                if (result.duration !== undefined) {
                  segs[i] = { ...segs[i], toolDuration: result.duration }
                }
                break
              }
            }
          }
          msg.segments = [...segs]
        },
        onToolcallDelegate: (data) => {
          // Use singleton to trigger dialog or auto-execute
          useLocalToolcall().onDelegate(data)

          // Add terminal segment to streaming message
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          const segs = msg.segments || []

          segs.push({
            _id: Date.now() + Math.random(),
            type: 'terminal',
            toolCallId: data.tool_call_id,
            command: data.arguments?.command || '',
            description: data.arguments?.description || '',
            workdir: data.arguments?.workdir || '',
            output: '',
            stderr: '',
            exitCode: null,
            status: 'pending',
            showTerminal: true
          })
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
        },
        onAgentProcessingStart: () => {
          isAgentProcessing.value = true
        },
        onAgentProcessingEnd: () => {
          isAgentProcessing.value = false
        },
        onAgentChunk: (ac) => {
          const idx = messages.value.findIndex((m) => m.id === streamingId.value)
          if (idx === -1) return
          const msg = messages.value[idx]
          const segs = msg.segments || []
          let agentSeg = segs.find((s: any) => s.type === 'agent' && s.agentName === ac.agent_name)

          if (!agentSeg) {
            agentSeg = {
              _id: Date.now() + Math.random(),
              type: 'agent',
              agentName: ac.agent_name,
              label: ac.agent_name,
              icon: 'robot',
              result: '',
              agentMessages: [],
              showAgentDetail: true
            }
            segs.push(agentSeg)
          }

          const ams = agentSeg.agentMessages || []

          if (ac.type === 'thinking') {
            const last = ams.length > 0 ? ams[ams.length - 1] : null
            if (last && last.role === 'assistant' && last.reasoning_content !== undefined) {
              last.reasoning_content = (last.reasoning_content || '') + ac.data
            } else {
              ams.push({ role: 'assistant', reasoning_content: ac.data, content: '', isAgentThinking: true })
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

  return {
    conversations,
    currentConvId,
    messages,
    streamingId,
    streamingChunkCount,
    messagesLoading,
    isGenerating,
    isAgentProcessing,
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
