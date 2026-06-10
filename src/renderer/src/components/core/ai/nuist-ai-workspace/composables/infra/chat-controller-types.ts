import type { Ref } from 'vue'
import type { SeedTodoItem } from '../features/todo-seed'
import type { TodoPanelItem } from '../features/todo-items'

export interface ChatControllerDebugState {
  lastEventType: string
  promptTokens: number
  completionTokens: number
  reasoningTokens: number
  totalTokens: number
  cacheHitTokens?: number
  cacheMissTokens?: number
  cacheWriteTokens?: number
  contextUsedTokens?: number
  contextWindowTokens?: number
  contextSource?: string
  contextSnapshotStatus?: string
  estimatedContextTokens: number
  contextRatio: number
  runDurationMs: number
  reasoningEffort: string
}

export interface ChatControllerAiSettings {
  reasoningEffort: string
  agentWorkspace?: string
}

export interface ChatControllerBindings {
  messages: Ref<any[]>
  streamingId: Ref<string>
  localAgentEvents: Ref<any[]>
  latestTodos: Ref<TodoPanelItem[]>
  localAgentDebug: ChatControllerDebugState
  aiSettings: ChatControllerAiSettings
}

export type ChatControllerAction =
  | { type: 'trace.sync' }
  | { type: 'trace.event'; event: { type: string; data: any } }
  | { type: 'todo.seed'; todos: SeedTodoItem[] }
  | { type: 'answer.chunk'; chunk: string }
  | { type: 'reasoning.chunk'; chunk: string }
  | { type: 'tool.calls'; calls: any[] }
  | { type: 'tool.result'; result: any }
  | { type: 'tool.approval.required'; approval: any }
  | { type: 'tool.approval.resolved'; approval: any }
  | { type: 'tool.ask.required'; ask: any }
  | { type: 'tool.ask.resolved'; ask: any }
  | { type: 'approval.patch'; approvalId: string; callId?: string; patch: Record<string, any> }
  | { type: 'ask.patch'; askId: string; callId?: string; patch: Record<string, any> }
  | {
      type: 'usage'
      usage: Record<string, any>
      context?: Record<string, any>
      meta?: Record<string, any>
    }
  | { type: 'agent.chunk'; chunk: any }
  | {
      type: 'run.completed'
      data: {
        runId: string
        message: string
        conversationId?: string
        messageId?: string
        completedAt?: string
      }
    }
  | { type: 'run.error'; error: string }
