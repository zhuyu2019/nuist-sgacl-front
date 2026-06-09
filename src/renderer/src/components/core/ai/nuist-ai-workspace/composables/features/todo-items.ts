import { getMessageEvents } from '../../composables/infra/message-events'

export type TodoItemStatus = 'pending' | 'in_progress' | 'completed'

export interface TodoPanelItem {
  id: string
  content: string
  status: TodoItemStatus
  activeForm?: string
  level: 0 | 1
  sourceMessageId?: string
  sourceCallId?: string
}

interface TodoCallLike {
  id?: string
  callId?: string
  name?: string
  modelName?: string
  label?: string
  function?: {
    name?: string
    arguments?: unknown
  }
  args?: unknown
  arguments?: unknown
  result?: unknown
}

function parseJsonObject(value: unknown): Record<string, any> | null {
  if (value && typeof value === 'object') return value as Record<string, any>
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function isTodoWriteTool(name: unknown): boolean {
  const value = getToolName(name)
  return value === 'todo_write'
}

export function isCompleteStepTool(name: unknown): boolean {
  const value = getToolName(name)
  return value === 'complete_step'
}

function getToolName(value: unknown): string {
  if (value && typeof value === 'object') {
    const payload = value as TodoCallLike
    return String(payload.name || payload.modelName || payload.function?.name || payload.label || '')
  }
  return String(value || '')
}

function normalizeToolArguments(call: TodoCallLike): Record<string, any> {
  return (
    parseJsonObject(call.arguments) ||
    parseJsonObject(call.args) ||
    parseJsonObject(call.function?.arguments) ||
    {}
  )
}

export function normalizeTodoStatus(status: unknown): TodoItemStatus {
  if (status === 'completed' || status === 'in_progress' || status === 'pending') return status
  return 'pending'
}

export function normalizeTodoLevel(level: unknown): 0 | 1 {
  return Number(level) === 1 ? 1 : 0
}

export function extractTodosFromToolCall(
  call: TodoCallLike,
  sourceMessageId = '',
  fallbackIndex = 0,
  options: { preferArguments?: boolean } = {}
): TodoPanelItem[] {
  if (!isTodoWriteTool(call)) return []

  const result = parseJsonObject(call.result)
  const args = normalizeToolArguments(call)
  const argumentTodos = Array.isArray(args?.todos) ? args.todos : []
  const resultTodos = Array.isArray(result?.todos) ? result.todos : []
  const callId = call.id || call.callId
  const rawTodos = options.preferArguments
    ? argumentTodos.length
      ? argumentTodos
      : resultTodos
    : resultTodos.length
      ? resultTodos
      : argumentTodos

  return rawTodos
    .map((item: any, index: number) => ({
      id: `${sourceMessageId || 'message'}-${callId || fallbackIndex}-${index}`,
      content: String(item?.content || '').trim(),
      status: normalizeTodoStatus(item?.status),
      activeForm: String(item?.activeForm || '').trim() || undefined,
      level: normalizeTodoLevel(item?.level),
      sourceMessageId,
      sourceCallId: callId
    }))
    .filter((item: TodoPanelItem) => item.content)
}

function normalizeEventArgs(args: unknown): Record<string, any> {
  return parseJsonObject(args) || {}
}

function normalizeProgressText(value: unknown) {
  return String(value || '')
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .toLowerCase()
    .trim()
}

function getFileName(value: string) {
  return normalizeProgressText(value).split('/').filter(Boolean).pop() || ''
}

function getToolProgressTargets(call: TodoCallLike, result?: unknown) {
  const args = normalizeToolArguments(call)
  const raw = parseJsonObject(result) || (result && typeof result === 'object' ? result : {})
  const payload = raw as Record<string, any>
  const candidates = [
    args.path,
    args.filePath,
    args.targetPath,
    args.relativePath,
    payload.path,
    payload.filePath,
    payload.targetPath,
    payload.relativePath
  ]
  if (Array.isArray(args.paths)) candidates.push(...args.paths)
  if (Array.isArray(payload.paths)) candidates.push(...payload.paths)
  return Array.from(
    new Set(
      candidates
        .map((item) => normalizeProgressText(item))
        .filter((item) => item && item !== '.')
    )
  )
}

function normalizeExitCode(value: unknown): number | null {
  const code = Number(value)
  if (!Number.isFinite(code)) return null
  if (code > 0x7fffffff) return code - 0x100000000
  return code
}

function isSuccessfulToolResult(result: unknown) {
  const raw = parseJsonObject(result) || (result && typeof result === 'object' ? result : {})
  const payload = raw as Record<string, any>
  if (payload.ok === false) return false
  const code = payload.exit_code ?? payload.exitCode
  if (code !== undefined && code !== null && normalizeExitCode(code) !== 0) return false
  return true
}

function hasValidCompleteStepEvidence(payload: Record<string, any>) {
  if (payload.ok !== true) return false
  const evidence = Array.isArray(payload.evidence) ? payload.evidence : []
  if (!evidence.length) return false

  return evidence.every((item: any) => {
    const kind = String(item?.kind || '').trim()
    const summary = String(item?.summary || '').trim()
    const paths = Array.isArray(item?.paths)
      ? item.paths.map((path: unknown) => String(path || '').trim()).filter(Boolean)
      : []
    if (!summary) return false
    if (kind === 'verification') return Boolean(String(item?.command || '').trim())
    if (kind === 'diff' || kind === 'files') return paths.length > 0
    return kind === 'manual'
  })
}

function advanceNextTodo(todos: TodoPanelItem[], completedIndex: number) {
  const nextActiveIndex = todos.findIndex(
    (item, index) => index > completedIndex && item.status !== 'completed'
  )
  if (nextActiveIndex >= 0) {
    todos[nextActiveIndex] = { ...todos[nextActiveIndex], status: 'in_progress' }
  }
}

function getCompleteStepMatchIndex(todos: TodoPanelItem[], step: string) {
  const normalizedStep = normalizeProgressText(step)
  if (!normalizedStep) return -1

  if (/^\d+$/.test(normalizedStep)) {
    const index = Number(normalizedStep) - 1
    if (index >= 0 && index < todos.length && todos[index].status !== 'completed') return index
  }

  return todos.findIndex((todo) => {
    if (todo.status === 'completed') return false
    const content = normalizeProgressText(todo.content)
    const activeForm = normalizeProgressText(todo.activeForm)
    return (
      content === normalizedStep ||
      content.includes(normalizedStep) ||
      normalizedStep.includes(content) ||
      Boolean(activeForm && (activeForm === normalizedStep || activeForm.includes(normalizedStep)))
    )
  })
}

function applyCompleteStepProgress(todos: TodoPanelItem[], call: TodoCallLike, result?: unknown) {
  if (!todos.length || !isCompleteStepTool(call) || !isSuccessfulToolResult(result)) return todos
  const payload = parseJsonObject(result) || (result && typeof result === 'object' ? result : {})
  const resultPayload = payload as Record<string, any>
  if (!hasValidCompleteStepEvidence(resultPayload)) return todos

  const args = normalizeToolArguments(call)
  const step = String(resultPayload.step || args.step || '').trim()
  const matchIndex = getCompleteStepMatchIndex(todos, step)
  if (matchIndex === -1) return todos

  const nextTodos = todos.map((item) => ({ ...item }))
  nextTodos[matchIndex] = { ...nextTodos[matchIndex], status: 'completed' }
  advanceNextTodo(nextTodos, matchIndex)
  return nextTodos
}

function applyToolProgress(todos: TodoPanelItem[], call: TodoCallLike, result?: unknown) {
  if (!todos.length || !isSuccessfulToolResult(result)) return todos
  const targets = getToolProgressTargets(call, result)
  if (!targets.length) return todos

  const nextTodos = todos.map((item) => ({ ...item }))
  const matchIndex = nextTodos.findIndex((todo) => {
    if (todo.status === 'completed') return false
    const content = normalizeProgressText(todo.content)
    return targets.some((target) => {
      const fileName = getFileName(target)
      return content.includes(target) || Boolean(fileName && content.includes(fileName))
    })
  })
  if (matchIndex === -1) return todos

  nextTodos[matchIndex] = { ...nextTodos[matchIndex], status: 'completed' }
  advanceNextTodo(nextTodos, matchIndex)
  return nextTodos
}

function finalizeReportTodos(todos: TodoPanelItem[], content: unknown) {
  const text = String(content || '')
  if (!/(node\s+--test|pnpm\s+test|npm\s+test|pytest|vitest|typecheck|build)/i.test(text)) {
    return todos
  }

  let changed = false
  const nextTodos = todos.map((todo) => {
    const normalized = normalizeProgressText(todo.content)
    const isReportTask =
      /(验证|命令|告知|汇报|测试|verify|verification|command|report|test)/i.test(normalized)
    if (!isReportTask || todo.status === 'completed') return todo
    changed = true
    return { ...todo, status: 'completed' as TodoItemStatus }
  })
  return changed ? nextTodos : todos
}

function normalizeTraceEvent(event: any): { type: string; data: Record<string, any> } | null {
  const type = String(event?.type || event?.data?.type || '')
  if (!type) return null
  const data = event?.data && typeof event.data === 'object' ? event.data : event
  return { type, data: data || {} }
}

function appendToolCallEvents(events: any[], call: TodoCallLike) {
  const callId = String(call.id || call.callId || events.length)
  const name = getToolName(call)
  const args = normalizeToolArguments(call)
  events.push({ type: 'tool.call', data: { callId, name, args } })
  if (call.result !== undefined) {
    events.push({
      type: 'tool.result',
      data: {
        callId,
        name,
        result: parseJsonObject(call.result) || call.result
      }
    })
  }
}

function collectTodoEventsFromMessage(message: any) {
  const events: any[] = []

  for (const event of getMessageEvents(message, { includeTodo: true })) {
    const calls =
      event?.type === 'tool_group'
        ? event.calls || []
        : event?.type === 'tool_preview'
          ? [event.call]
          : []
    calls.forEach((call: TodoCallLike) => appendToolCallEvents(events, call))
  }

  events.push(...(Array.isArray(message?.agentEvents) ? message.agentEvents : []))
  events.push(...(Array.isArray(message?.runTrace?.events) ? message.runTrace.events : []))
  return events
}

export function collectLatestTodos(messages: any[]): TodoPanelItem[] {
  let latestTodos: TodoPanelItem[] = []

  for (const message of messages || []) {
    const messageId = String(message?.id || '')
    const callArgs = new Map<string, Record<string, any>>()
    for (const rawEvent of collectTodoEventsFromMessage(message)) {
      const event = normalizeTraceEvent(rawEvent)
      if (!event) continue
      const data = event.data
      if (event.type === 'todo.seed') {
        const todos = extractTodosFromToolCall(
          {
            id: String(data.callId || 'todo-seed'),
            name: 'todo_write',
            arguments: { todos: data.todos || [] }
          },
          messageId,
          latestTodos.length,
          { preferArguments: true }
        )
        if (todos.length) latestTodos = mergeTodoPanelItems(latestTodos, todos)
        continue
      }
      if (event.type === 'tool.call') {
        callArgs.set(String(data.callId || ''), normalizeEventArgs(data.args))
        if (isTodoWriteTool(data?.name)) {
          const todos = extractTodosFromToolCall(
            {
              id: String(data.callId || ''),
              name: data.name,
              arguments: data.args || {}
            },
            messageId,
            latestTodos.length,
            { preferArguments: true }
          )
          if (todos.length) latestTodos = mergeTodoPanelItems(latestTodos, todos)
        }
        continue
      }
      if (event.type === 'tool.result') {
        const callId = String(data.callId || '')
        const call = {
          id: callId,
          name: data.name,
          arguments: callArgs.get(callId) || {},
          result: typeof data.result === 'string' ? data.result : JSON.stringify(data.result || {})
        }
        if (isTodoWriteTool(data?.name)) {
          const todos = extractTodosFromToolCall(call, messageId, latestTodos.length)
          if (todos.length) latestTodos = mergeTodoPanelItems(latestTodos, todos)
        } else if (isCompleteStepTool(data?.name)) {
          latestTodos = applyCompleteStepProgress(latestTodos, call, data.result)
        } else {
          latestTodos = applyToolProgress(latestTodos, call, data.result)
        }
        continue
      }
      if (event.type === 'run.completed') {
        latestTodos = finalizeReportTodos(latestTodos, data.message || message?.content)
      }
    }
  }

  return latestTodos
}

export function summarizeTodos(todos: TodoPanelItem[]) {
  return todos.reduce(
    (acc, item) => {
      acc.total += 1
      acc[item.status] += 1
      return acc
    },
    { total: 0, pending: 0, in_progress: 0, completed: 0 }
  )
}

export function mergeTodoPanelItems(
  currentTodos: TodoPanelItem[],
  nextTodos: TodoPanelItem[]
): TodoPanelItem[] {
  if (!currentTodos.length || !nextTodos.length) return nextTodos

  const getKey = (item: TodoPanelItem) => `${item.level}:${item.content}`
  const statusRank: Record<TodoItemStatus, number> = {
    pending: 0,
    in_progress: 1,
    completed: 2
  }
  const mergeStatus = (current: TodoItemStatus, next: TodoItemStatus): TodoItemStatus =>
    statusRank[current] > statusRank[next] ? current : next
  const currentKeys = new Set(currentTodos.map(getKey))
  const isSameList =
    currentTodos.length === nextTodos.length &&
    currentTodos.every((item, index) => getKey(item) === getKey(nextTodos[index]))

  if (isSameList) {
    return nextTodos.map((item, index) => ({
      ...item,
      status: mergeStatus(currentTodos[index].status, item.status)
    }))
  }

  const isPartialUpdate =
    nextTodos.length < currentTodos.length &&
    nextTodos.every((item) => currentKeys.has(getKey(item)))

  if (!isPartialUpdate) return nextTodos

  const nextKeys = new Set(nextTodos.map(getKey))
  const nextByKey = new Map(nextTodos.map((item) => [getKey(item), item]))
  const firstReturnedIndex = currentTodos.findIndex((item) => nextKeys.has(getKey(item)))

  return currentTodos.map((item, index) => {
    const nextItem = nextByKey.get(getKey(item))
    if (nextItem) return nextItem
    if (firstReturnedIndex > 0 && index < firstReturnedIndex) {
      return { ...item, status: 'completed' }
    }
    return item
  })
}
