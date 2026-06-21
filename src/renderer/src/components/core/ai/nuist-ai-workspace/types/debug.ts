export interface AiDebugAgentDebug {
  chunkCount: number
  chunkChars: number
  completedChars: number
  lastEventType: string
  lastCompletedMessage: string
  historyMessages: number
  historyChars: number
  historyRounds: number
  promptTokens?: number
  completionTokens?: number
  reasoningTokens?: number
  totalTokens?: number
  estimatedContextTokens?: number
  contextRatio?: number
  runDurationMs?: number
  reasoningEffort?: string
  [key: string]: any
}

export interface AiDebugSaveDebug {
  attempt: number
  running: boolean
  reason: string
  payloadCount: number
  payloadSummary: string
  resultCount: number
  resultSummary: string
  error: string
  finishedAt: string
  [key: string]: any
}

export interface AiDebugSnapshot {
  currentConvId: string
  streamingId: string
  conversationTitle: string
  messages: any[]
  localMessages: any[]
  agentEvents: any[]
  agentDebug: AiDebugAgentDebug
  saveDebug: AiDebugSaveDebug
  updatedAt: string
}

export interface AiDebugActionPayload {
  type: 'refresh' | 'hydrate-run' | 'retry-tool' | 'continue-from-trace'
  messageId?: string
  prompt?: string
  source?: unknown
}
