import { describe, expect, it } from 'vitest'
import { createLocalAiChatEvent, projectLocalAiEventsToMessages } from './chat-events'

describe('projectLocalAiEventsToMessages', () => {
  it('从事件流重放用户消息、助手回复和任务事件', () => {
    const conversationId = 'conv-1'
    const user = createLocalAiChatEvent(conversationId, 'user.message', {
      messageId: 'user-1',
      content: '实现登录页'
    })
    const assistant = createLocalAiChatEvent(conversationId, 'assistant.message.created', {
      messageId: 'assistant-1'
    })
    const seed = createLocalAiChatEvent(conversationId, 'assistant.action', {
      messageId: 'assistant-1',
      action: {
        type: 'todo.seed',
        todos: [{ content: '实现登录页', status: 'pending' }]
      }
    })
    const chunk = createLocalAiChatEvent(conversationId, 'assistant.action', {
      messageId: 'assistant-1',
      action: { type: 'answer.chunk', chunk: '已完成登录页。' }
    })
    user.createdAt = '2026-01-01T00:00:00.000Z'
    assistant.createdAt = '2026-01-01T00:00:01.000Z'
    seed.createdAt = '2026-01-01T00:00:02.000Z'
    chunk.createdAt = '2026-01-01T00:00:03.000Z'

    const projected = projectLocalAiEventsToMessages([chunk, seed, assistant, user])

    expect(projected.messages).toHaveLength(2)
    expect(projected.messages[0]).toMatchObject({
      id: 'user-1',
      role: 'user',
      content: '实现登录页'
    })
    expect(projected.messages[1]).toMatchObject({
      id: 'assistant-1',
      role: 'assistant',
      content: '已完成登录页。'
    })
    expect(projected.latestTodos[0]).toMatchObject({
      content: '实现登录页',
      status: 'pending'
    })
  })

  it('从 run.completed action 恢复最终任务完成状态', () => {
    const conversationId = 'conv-2'
    const events = [
      createLocalAiChatEvent(conversationId, 'user.message', {
        messageId: 'user-1',
        content: '跑测试并汇报'
      }),
      createLocalAiChatEvent(conversationId, 'assistant.message.created', {
        messageId: 'assistant-1'
      }),
      createLocalAiChatEvent(conversationId, 'assistant.action', {
        messageId: 'assistant-1',
        action: {
          type: 'todo.seed',
          todos: [{ content: 'report verification command', status: 'in_progress' }]
        }
      }),
      createLocalAiChatEvent(conversationId, 'assistant.action', {
        messageId: 'assistant-1',
        action: {
          type: 'run.completed',
          data: {
            runId: 'run-1',
            message: '已执行 pnpm test，测试通过。'
          }
        }
      })
    ]
    events.forEach((event, index) => {
      event.createdAt = `2026-01-01T00:00:0${index}.000Z`
    })

    const projected = projectLocalAiEventsToMessages(events)

    expect(projected.latestTodos).toHaveLength(1)
    expect(projected.latestTodos[0]).toMatchObject({
      content: 'report verification command',
      status: 'completed'
    })
  })
})
