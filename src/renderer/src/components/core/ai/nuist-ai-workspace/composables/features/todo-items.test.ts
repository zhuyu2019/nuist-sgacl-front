import { describe, expect, it } from 'vitest'
import {
  collectLatestTodos,
  extractTodosFromToolCall,
  mergeTodoPanelItems,
  summarizeTodos
} from './todo-items'

describe('todo-items', () => {
  it('从工具调用参数中提取 todo 列表', () => {
    const todos = extractTodosFromToolCall({
      id: 'call-1',
      name: 'todo_write',
      arguments: {
        todos: [
          { content: '定位文件', status: 'completed' },
          { content: '读取逻辑', status: 'in_progress', activeForm: '读取逻辑中', level: 1 }
        ]
      }
    })

    expect(todos).toMatchObject([
      { content: '定位文件', status: 'completed', level: 0 },
      { content: '读取逻辑', status: 'in_progress', activeForm: '读取逻辑中', level: 1 }
    ])
  })

  it('优先使用工具结果中的完整 todo 列表', () => {
    const todos = extractTodosFromToolCall({
      id: 'call-2',
      name: 'todo_write',
      arguments: {
        todos: [{ content: '旧任务', status: 'pending' }]
      },
      result: JSON.stringify({
        todos: [{ content: '新任务', status: 'completed' }]
      })
    })

    expect(todos).toHaveLength(1)
    expect(todos[0]).toMatchObject({ content: '新任务', status: 'completed' })
  })

  it('可在实时面板中优先使用最新参数更新 todo 进度', () => {
    const todos = extractTodosFromToolCall(
      {
        id: 'call-3',
        name: 'todo_write',
        arguments: {
          todos: [
            { content: '读取文件', status: 'completed' },
            { content: '修改文案', status: 'in_progress' }
          ]
        },
        result: JSON.stringify({
          todos: [
            { content: '读取文件', status: 'in_progress' },
            { content: '修改文案', status: 'pending' }
          ]
        })
      },
      'msg-1',
      0,
      { preferArguments: true }
    )

    expect(todos.map((item) => `${item.content}:${item.status}`)).toEqual([
      '读取文件:completed',
      '修改文案:in_progress'
    ])
  })

  it('从消息列表中收集最新一次 todo 状态', () => {
    const todos = collectLatestTodos([
      {
        id: 'msg-1',
        segments: [
          {
            type: 'tool',
            calls: [
              {
                id: 'call-1',
                name: 'todo_write',
                arguments: {
                  todos: [{ content: '第一版', status: 'in_progress' }]
                }
              }
            ]
          }
        ]
      },
      {
        id: 'msg-2',
        segments: [
          {
            type: 'tool',
            calls: [
              {
                id: 'call-2',
                name: 'todo_write',
                arguments: {
                  todos: [
                    { content: '第一版', status: 'completed' },
                    { content: '第二版', status: 'in_progress' }
                  ]
                }
              }
            ]
          }
        ]
      }
    ])

    expect(todos.map((item) => `${item.content}:${item.status}`)).toEqual([
      '第一版:completed',
      '第二版:in_progress'
    ])
  })

  it('实时面板增量更新时保留已经完成但未回传的任务', () => {
    const merged = mergeTodoPanelItems(
      [
        { id: '1', content: '读取 copy.js', status: 'completed', level: 0 },
        { id: '2', content: '读取 search.test.js', status: 'completed', level: 0 },
        { id: '3', content: '修改文案', status: 'in_progress', level: 0 },
        { id: '4', content: '更新断言', status: 'pending', level: 0 },
        { id: '5', content: '告知验证命令', status: 'pending', level: 0 }
      ],
      [
        { id: '3-new', content: '修改文案', status: 'completed', level: 0 },
        { id: '4-new', content: '更新断言', status: 'in_progress', level: 0 },
        { id: '5-new', content: '告知验证命令', status: 'pending', level: 0 }
      ]
    )

    expect(merged.map((item) => `${item.content}:${item.status}`)).toEqual([
      '读取 copy.js:completed',
      '读取 search.test.js:completed',
      '修改文案:completed',
      '更新断言:in_progress',
      '告知验证命令:pending'
    ])
  })

  it('新一轮任务列表不是旧列表子集时直接替换', () => {
    const merged = mergeTodoPanelItems(
      [{ id: '1', content: '旧任务', status: 'completed', level: 0 }],
      [{ id: '2', content: '新任务', status: 'in_progress', level: 0 }]
    )

    expect(merged).toEqual([{ id: '2', content: '新任务', status: 'in_progress', level: 0 }])
  })

  it('统计 todo 状态数量', () => {
    const summary = summarizeTodos([
      { id: '1', content: 'a', status: 'completed', level: 0 },
      { id: '2', content: 'b', status: 'in_progress', level: 0 },
      { id: '3', content: 'c', status: 'pending', level: 1 }
    ])

    expect(summary).toEqual({ total: 3, completed: 1, in_progress: 1, pending: 1 })
  })
})
