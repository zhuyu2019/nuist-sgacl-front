import { useUserStore } from '@/store/modules/user'

interface ToolCallInfo {
  id: string
  name: string
  arguments: Record<string, any>
}

interface ToolResultInfo {
  id: string
  name: string
  content: string
}

interface StreamCallbacks {
  onChunk: (chunk: string) => void
  onDone: (data: { conversationId: string; messageId: string }) => void
  onError: (error: string) => void
  onThinking?: (chunk: string) => void
  onToolCalls?: (calls: ToolCallInfo[]) => void
  onToolResult?: (result: ToolResultInfo) => void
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
    },
    callbacks: StreamCallbacks
  ) => {
    const { onChunk, onDone, onError, onThinking, onToolCalls, onToolResult } = callbacks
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
            continue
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
                onDone({
                  conversationId: data.conversationId || request.conversationId || '',
                  messageId: data.messageId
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
            } catch {
              // JSON 解析失败，忽略
            }
            eventData = ''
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
