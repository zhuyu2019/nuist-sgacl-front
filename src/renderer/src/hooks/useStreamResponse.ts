import { useUserStore } from '@/store/modules/user'

interface ToolCallInfo {
  id: string
  name: string
  label?: string
  icon?: string
  category?: string
  arguments: Record<string, any>
}

interface ToolResultInfo {
  id: string
  name: string
  content: string
  is_agent?: boolean
  agent_name?: string
  agent_messages?: any[]
  thinking_time?: number
  total_time?: number
  tool_calls_detail?: any[]
  token_usage?: any
}

interface UsageInfo {
  prompt_tokens: number
  completion_tokens: number
  reasoning_tokens: number
  total_tokens: number
  duration_ms: number
}

interface AgentChunkInfo {
  call_id: string
  agent_name: string
  type: string
  data: any
}

interface CitationInfo {
  index: number
  title: string
  doc_id: string
  chunk_index: number
  kb_id: string
}

interface ToolcallDelegateInfo {
  tool_call_id: string
  name: string
  label: string
  icon: string
  arguments: Record<string, any>
  arguments_json: string
  is_sensitive: boolean
}

interface StreamCallbacks {
  onChunk: (chunk: string) => void
  onDone: (data: { conversationId: string; messageId: string; usage?: UsageInfo }) => void
  onError: (error: string) => void
  onThinking?: (chunk: string) => void
  onToolCalls?: (calls: ToolCallInfo[]) => void
  onToolResult?: (result: ToolResultInfo) => void
  onUsage?: (usage: UsageInfo) => void
  onAgentChunk?: (chunk: AgentChunkInfo) => void
  onAgentProcessingStart?: (info: { agent_name: string }) => void
  onAgentProcessingEnd?: (info: { agent_name: string }) => void
  onCitations?: (citations: CitationInfo[]) => void
  onThinkingStart?: (data: { session_id: string; timestamp: number }) => void
  onToolcallDelegate?: (data: ToolcallDelegateInfo) => void
}

export function useStreamResponse() {
  const isGenerating = ref(false)

  const getToken = (): string => {
    try {
      const userStore = useUserStore()
      return userStore.accessToken || ''
    } catch {
      return ''
    }
  }

  const getApiBaseUrl = (): string => {
    try {
      const url = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_PROXY_URL || ''
      return url.replace(/\/+$/, '')
    } catch {
      return ''
    }
  }

  const sendMessage = async (
    request: {
      conversationId?: string
      message: string
      selectedText?: string
      action?: string
      contextType?: string
      contextId?: string
      enableThinking?: boolean
      tools?: string[]
      temperature?: number | null
      maxHistoryRounds?: number
      customPrompt?: string
      proxyEnabled?: boolean
      proxyUrl?: string
      proxyTools?: string[]
      agentKeys?: Record<string, string>
      enabledAgents?: string[]
      agentTools?: Record<string, string[]>
      ragEnabled?: boolean
      ragKnowledgeId?: string | number
      ragKnowledgeMode?: 'auto' | 'manual'
      ragTopK?: number
      ragMinScore?: number
    },
    callbacks: StreamCallbacks
  ) => {
    const {
      onChunk,
      onDone,
      onError,
      onThinking,
      onToolCalls,
      onToolResult,
      onUsage,
      onAgentChunk,
      onAgentProcessingStart,
      onAgentProcessingEnd,
      onCitations,
      onThinkingStart,
      onToolcallDelegate
    } = callbacks
    isGenerating.value = true

    try {
      const baseUrl = getApiBaseUrl()
      const url = baseUrl ? `${baseUrl}/api/ai/chat` : '/api/ai/chat'
      const token = getToken()

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(request)
      })

      if (!response.ok) {
        const errBody = await response.text()
        onError(`请求失败: ${response.status} ${errBody}`)
        return
      }

      const reader = response.body?.getReader()
      if (!reader) {
        onError('无法读取响应流')
        return
      }

      const decoder = new TextDecoder()
      let buffer = ''
      let hasDone = false
      let currentEvent = ''

      while (true) {
        const { done, value } = await reader.read()

        if (done) {
          break
        }

        buffer += decoder.decode(value, { stream: true })
        const normalizedBuffer = buffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
        const lines = normalizedBuffer.split('\n')
        buffer = lines.pop() || ''

        let eventData = ''
        for (const line of lines) {
          if (line.startsWith('event: ')) {
            currentEvent = line.slice(7)
          } else if (line.startsWith('data: ')) {
            eventData = line.slice(6)
          } else if (line === '' && eventData) {
            try {
              const data = JSON.parse(eventData)

              if (data.error) {
                onError(data.error)
                return
              }

              if (data.done) {
                hasDone = true
                if (data.usage && onUsage) {
                  onUsage(data.usage)
                }
                onDone({
                  conversationId: data.conversationId || request.conversationId || '',
                  messageId: data.messageId,
                  usage: data.usage
                })
                return
              }

              if (data.tool_calls && onToolCalls) {
                onToolCalls(data.tool_calls)
              }

              if (data.tool_result && onToolResult) {
                onToolResult(data.tool_result)
              }

              if (data.thinking && onThinking) {
                onThinking(data.thinking)
              }

              if (data.content) {
                onChunk(data.content)
              }

              if (data.usage && onUsage) {
                onUsage(data.usage)
              }

              if (data.agent_chunk && onAgentChunk) {
                onAgentChunk(data.agent_chunk)
              }

              if (data.agent_processing_start && onAgentProcessingStart) {
                onAgentProcessingStart(data.agent_processing_start)
              }

              if (data.agent_processing_end && onAgentProcessingEnd) {
                onAgentProcessingEnd(data.agent_processing_end)
              }

              if (currentEvent === 'citations' && onCitations && Array.isArray(data)) {
                console.warn('[sse] citations event received', data.length, 'items')
                onCitations(data)
              }

              if (currentEvent === 'thinking_start' && onThinkingStart) {
                onThinkingStart(data)
              }

              if (data.toolcall_delegate && onToolcallDelegate) {
                onToolcallDelegate(data.toolcall_delegate)
              }
            } catch {
              // JSON 解析失败，忽略
            }
            eventData = ''
            currentEvent = ''
          }
        }
      }

      if (!hasDone) {
        onError('AI 响应异常，请重试')
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('[SSE] 请求异常:', err)
        onError(err.message || '网络错误')
      }
    } finally {
      isGenerating.value = false
    }
  }

  const stopGeneration = () => {
    isGenerating.value = false
  }

  return { sendMessage, stopGeneration, isGenerating }
}
