import { describe, expect, it } from 'vitest'
import { getMessageEvents } from '../infra/message-events'
import { collectLatestTodos, extractTodosFromToolCall, mergeTodoPanelItems } from './todo-items'

describe('todo-items trace compatibility', () => {
  it('extracts todos from OpenAI function call shape', () => {
    const todos = extractTodosFromToolCall({
      id: 'call-function',
      function: {
        name: 'todo_write',
        arguments: JSON.stringify({
          todos: [
            { content: 'read code', status: 'completed' },
            { content: 'patch parser', status: 'in_progress', level: 1 }
          ]
        })
      }
    })

    expect(todos.map((item) => `${item.content}:${item.status}:${item.level}`)).toEqual([
      'read code:completed:0',
      'patch parser:in_progress:1'
    ])
  })

  it('collects todos from agent trace call args before result', () => {
    const todos = collectLatestTodos([
      {
        id: 'msg-trace',
        runTrace: {
          events: [
            {
              type: 'tool.call',
              callId: 'call-trace',
              name: 'todo_write',
              args: {
                todos: [
                  { content: 'inspect trace', status: 'completed' },
                  { content: 'refresh panel', status: 'in_progress' }
                ]
              }
            }
          ]
        }
      }
    ])

    expect(todos.map((item) => `${item.content}:${item.status}`)).toEqual([
      'inspect trace:completed',
      'refresh panel:in_progress'
    ])
  })

  it('rebuilds todo events when cached message events hide todo_write', () => {
    const todos = collectLatestTodos([
      {
        id: 'msg-cached-events',
        events: [{ id: 'reply-1', type: 'reply', content: 'done' }],
        segments: [
          {
            type: 'tool',
            calls: [
              {
                id: 'call-hidden',
                name: 'todo_write',
                arguments: {
                  todos: [{ content: 'restore panel', status: 'in_progress' }]
                }
              }
            ]
          }
        ]
      }
    ])

    expect(todos.map((item) => `${item.content}:${item.status}`)).toEqual([
      'restore panel:in_progress'
    ])
  })

  it('hides complete_step from visible events while keeping it available to todo reducers', () => {
    const message = {
      id: 'msg-complete-step-hidden',
      segments: [
        {
          type: 'tool',
          calls: [
            {
              id: 'complete-1',
              name: 'complete_step',
              arguments: { step: '实现签收' },
              result: JSON.stringify({
                ok: true,
                step: '实现签收',
                evidence: [{ kind: 'manual', summary: '人工确认' }]
              })
            },
            {
              id: 'read-1',
              name: 'read_file',
              arguments: { path: 'src/index.ts' }
            }
          ]
        }
      ]
    }

    const visibleToolNames = getMessageEvents(message)
      .flatMap((event: any) => (event.type === 'tool_group' ? event.calls : []))
      .map((call: any) => call.name)
    const reducerToolNames = getMessageEvents(message, { includeTodo: true })
      .flatMap((event: any) => (event.type === 'tool_group' ? event.calls : []))
      .map((call: any) => call.name)

    expect(visibleToolNames).toEqual(['read_file'])
    expect(reducerToolNames).toEqual(['complete_step', 'read_file'])
  })

  it('keeps omitted leading tasks as completed when model sends remaining subset', () => {
    const merged = mergeTodoPanelItems(
      [
        { id: '1', content: 'read src/lib/copy.js', status: 'in_progress', level: 0 },
        { id: '2', content: 'read tests/search.test.js', status: 'pending', level: 0 },
        { id: '3', content: 'change copy message', status: 'pending', level: 0 },
        { id: '4', content: 'update assertion', status: 'pending', level: 0 },
        { id: '5', content: 'report verification command', status: 'pending', level: 0 }
      ],
      [
        { id: '3-new', content: 'change copy message', status: 'in_progress', level: 0 },
        { id: '4-new', content: 'update assertion', status: 'pending', level: 0 },
        { id: '5-new', content: 'report verification command', status: 'pending', level: 0 }
      ]
    )

    expect(merged.map((item) => `${item.content}:${item.status}`)).toEqual([
      'read src/lib/copy.js:completed',
      'read tests/search.test.js:completed',
      'change copy message:in_progress',
      'update assertion:pending',
      'report verification command:pending'
    ])
  })

  it('does not roll progressed tasks back to an older seeded list', () => {
    const merged = mergeTodoPanelItems(
      [
        { id: '1', content: 'read file', status: 'completed', level: 0 },
        { id: '2', content: 'edit file', status: 'in_progress', level: 0 }
      ],
      [
        { id: '1-seed', content: 'read file', status: 'in_progress', level: 0 },
        { id: '2-seed', content: 'edit file', status: 'pending', level: 0 }
      ]
    )

    expect(merged.map((item) => `${item.content}:${item.status}`)).toEqual([
      'read file:completed',
      'edit file:in_progress'
    ])
  })

  it('derives todo progress from native event stream', () => {
    const todos = collectLatestTodos([
      {
        id: 'msg-event-stream',
        agentEvents: [
          {
            type: 'todo.seed',
            data: {
              todos: [
                { content: 'read src/lib/copy.js', status: 'in_progress' },
                { content: 'read tests/search.test.js', status: 'pending' },
                { content: 'report verification command', status: 'pending' }
              ]
            }
          },
          {
            type: 'tool.call',
            data: {
              callId: 'read-copy',
              name: 'read_file',
              args: { path: 'src/lib/copy.js' }
            }
          },
          {
            type: 'tool.result',
            data: {
              callId: 'read-copy',
              name: 'read_file',
              result: { ok: true, path: 'src/lib/copy.js' }
            }
          },
          {
            type: 'tool.call',
            data: {
              callId: 'read-test',
              name: 'read_file',
              args: { path: 'tests/search.test.js' }
            }
          },
          {
            type: 'tool.result',
            data: {
              callId: 'read-test',
              name: 'read_file',
              result: { ok: true, path: 'tests/search.test.js' }
            }
          },
          {
            type: 'run.completed',
            data: {
              message: '可以用 `node --test tests/search.test.js` 验证。'
            }
          }
        ]
      }
    ])

    expect(todos.map((item) => `${item.content}:${item.status}`)).toEqual([
      'read src/lib/copy.js:completed',
      'read tests/search.test.js:completed',
      'report verification command:completed'
    ])
  })

  it('signs off a matching todo from complete_step result with evidence', () => {
    const todos = collectLatestTodos([
      {
        id: 'msg-complete-step',
        agentEvents: [
          {
            type: 'todo.seed',
            data: {
              todos: [
                { content: '实现 complete_step 工具', status: 'in_progress' },
                { content: '补充任务面板回放测试', status: 'pending' }
              ]
            }
          },
          {
            type: 'tool.call',
            data: {
              callId: 'complete-tool',
              name: 'complete_step',
              args: {
                step: '实现 complete_step 工具',
                result: '工具已完成',
                evidence: [
                  {
                    kind: 'files',
                    summary: '新增 complete-step 工具文件',
                    paths: ['nuist-sgacl-agent/src/tools/builtin/complete-step.ts']
                  }
                ]
              }
            }
          },
          {
            type: 'tool.result',
            data: {
              callId: 'complete-tool',
              name: 'complete_step',
              result: {
                ok: true,
                step: '实现 complete_step 工具',
                result: '工具已完成',
                evidence: [
                  {
                    kind: 'files',
                    summary: '新增 complete-step 工具文件',
                    paths: ['nuist-sgacl-agent/src/tools/builtin/complete-step.ts']
                  }
                ]
              }
            }
          }
        ]
      }
    ])

    expect(todos.map((item) => `${item.content}:${item.status}`)).toEqual([
      '实现 complete_step 工具:completed',
      '补充任务面板回放测试:in_progress'
    ])
  })

  it('does not sign off a todo from failed or evidence-less complete_step result', () => {
    const todos = collectLatestTodos([
      {
        id: 'msg-complete-step-failed',
        agentEvents: [
          {
            type: 'todo.seed',
            data: {
              todos: [
                { content: '签收失败任务', status: 'in_progress' },
                { content: '后续任务', status: 'pending' }
              ]
            }
          },
          {
            type: 'tool.call',
            data: {
              callId: 'complete-failed',
              name: 'complete_step',
              args: { step: '签收失败任务' }
            }
          },
          {
            type: 'tool.result',
            data: {
              callId: 'complete-failed',
              name: 'complete_step',
              result: { ok: false, step: '签收失败任务', error: 'evidence 至少需要一条' }
            }
          },
          {
            type: 'tool.result',
            data: {
              callId: 'complete-missing-evidence',
              name: 'complete_step',
              result: { ok: true, step: '签收失败任务', result: '缺少证据' }
            }
          }
        ]
      }
    ])

    expect(todos.map((item) => `${item.content}:${item.status}`)).toEqual([
      '签收失败任务:in_progress',
      '后续任务:pending'
    ])
  })

  it('signs off a todo by numeric complete_step index', () => {
    const todos = collectLatestTodos([
      {
        id: 'msg-complete-step-index',
        agentEvents: [
          {
            type: 'todo.seed',
            data: {
              todos: [
                { content: '第一步', status: 'completed' },
                { content: '第二步', status: 'in_progress' },
                { content: '第三步', status: 'pending' }
              ]
            }
          },
          {
            type: 'tool.call',
            data: {
              callId: 'complete-index',
              name: 'complete_step',
              args: { step: '2' }
            }
          },
          {
            type: 'tool.result',
            data: {
              callId: 'complete-index',
              name: 'complete_step',
              result: {
                ok: true,
                step: '2',
                result: '第二步已完成',
                evidence: [
                  {
                    kind: 'manual',
                    summary: '人工确认第二步输出符合预期'
                  }
                ]
              }
            }
          }
        ]
      }
    ])

    expect(todos.map((item) => `${item.content}:${item.status}`)).toEqual([
      '第一步:completed',
      '第二步:completed',
      '第三步:in_progress'
    ])
  })
})
