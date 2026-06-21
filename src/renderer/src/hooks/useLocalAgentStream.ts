import { ElMessageBox } from 'element-plus'
import {
  useAiSettingsStore,
  type AiExecutionMode,
  type ToolPermissionMode
} from '@/store/modules/aiSettings'
import { buildToolPermissionPrompt } from '@/utils/tool-permission'
import { buildAssistantReplyStylePrompt } from '@/components/core/ai/nuist-ai-workspace/composables/infra/runtime-policy'

interface LocalAgentRunRequest {
  message: string
  apiKeyId?: string
  model?: string
  history?: Array<{ role: 'system' | 'user' | 'assistant' | 'tool'; content: string }>
  temperature?: number | null
  systemPrompt?: string
  toolPermissionMode?: ToolPermissionMode
  terminalPermission?: 'ask' | 'trust' | 'disabled'
  runtimePolicy?: {
    mode?: 'full' | 'embedded'
    assistantMode?: 'full' | 'embedded'
    executionMode?: AiExecutionMode
    toolPolicy?: 'none' | 'contextual' | 'full'
    skillPolicy?: 'none' | 'contextual' | 'all'
    skillOnly?: boolean
    allowedSkills?: string[]
    allowedToolScopes?: string[]
    deniedToolScopes?: string[]
    requireUserConfirm?: boolean
  }
  [key: string]: any
}

interface LocalToolAskOption {
  label: string
  description?: string
}

interface LocalToolAskQuestion {
  id: string
  header?: string
  question: string
  options: LocalToolAskOption[]
  multiSelect?: boolean
}

interface LocalToolAskAnswer {
  questionId: string
  selected: string[]
}

interface LocalToolCallPayload {
  id: string
  name: string
  label?: string
  icon?: string
  category?: string
  arguments: Record<string, any>
  partial?: boolean
  status?: string
  round?: number
  index?: number
  total?: number
  readOnly?: boolean
  parentCallId?: string
}

interface LocalAgentCallbacks {
  onChunk: (chunk: string) => void
  onDone: (data: {
    runId: string
    message: string
    conversationId?: string
    messageId?: string
    completedAt?: string
  }) => void | Promise<void>
  onError: (error: string) => void
  onToolCall?: (call: LocalToolCallPayload) => void
  onToolCalls?: (calls: LocalToolCallPayload[]) => void
  onToolResult?: (result: {
    id: string
    name: string
    content: string
    raw?: unknown
    readOnly?: boolean
    parentCallId?: string
    durationMs?: number
    retryCount?: number
    timedOut?: boolean
  }) => void
  onUsage?: (
    usage: Record<string, any>,
    context?: Record<string, any>,
    meta?: Record<string, any>
  ) => void
  onThinking?: (thinking: string) => void
  onAgentChunk?: (chunk: {
    type: 'thinking'
    data: string
    parentCallId?: string
    agent_name?: string
    runId?: string
    round?: number
  }) => void
  onApprovalRequired?: (approval: {
    approvalId: string
    callId: string
    name: string
    args: Record<string, any>
    risk: string
    previewChange?: Record<string, any>
    previewError?: string
    readOnly?: boolean
    parentCallId?: string
  }) => void | boolean | 'pending' | Promise<void | boolean | 'pending'>
  onApprovalResolved?: (approval: {
    approvalId: string
    callId: string
    name: string
    approved: boolean
    readOnly?: boolean
    parentCallId?: string
  }) => void
  onAskRequired?: (ask: {
    askId: string
    callId: string
    name: string
    args: Record<string, any>
    questions: LocalToolAskQuestion[]
    round?: number
    index?: number
    total?: number
    readOnly?: boolean
    parentCallId?: string
  }) => void
  onAskResolved?: (ask: {
    askId: string
    callId: string
    name: string
    answers: LocalToolAskAnswer[]
    readOnly?: boolean
    parentCallId?: string
  }) => void
  onEvent?: (event: { type: string; data: any }) => void
  [key: string]: any
}

export const DEFAULT_LOCAL_AGENT_TOOLS = [
  'file_stat',
  'ls',
  'file_search',
  'project_tree',
  'glob',
  'grep',
  'project_search',
  'web_fetch',
  'read_file',
  'file_preview',
  'slash_command',
  'lsp_diagnostics',
  'ask',
  'todo_write',
  'complete_step',
  'remember',
  'run_skill',
  'app_api_get',
  'app_api_post',
  'task',
  'explore',
  'research',
  'review',
  'security_review',
  'write_file',
  'edit_file',
  'multi_edit',
  'delete_range',
  'delete_symbol'
]

const planLocalTools = [
  'file_stat',
  'ls',
  'file_search',
  'project_tree',
  'glob',
  'grep',
  'project_search',
  'read_file',
  'file_preview',
  'slash_command',
  'lsp_diagnostics',
  'ask',
  'todo_write',
  'complete_step',
  'run_skill',
  'app_api_get'
]

export const LOCAL_AGENT_RUN_PAYLOAD_LIMIT_BYTES = 900 * 1024
export const LOCAL_AGENT_PAYLOAD_TOO_LARGE_MESSAGE =
  '请求内容过大，请减少历史上下文、附件或长文本'

export function getJsonPayloadBytes(payload: unknown): number {
  return new TextEncoder().encode(JSON.stringify(payload)).length
}

export function toJsonSafePayload<T>(payload: T): T {
  return JSON.parse(JSON.stringify(payload)) as T
}

function normalizeAgentProxyError(result: { status?: number; error?: string } | null | undefined) {
  if (result?.status === 400) return result.error || 'Agent 请求格式不正确，请检查输入内容'
  if (result?.status === 401) return 'Agent 认证失败，请检查本地 Agent token 配置'
  if (result?.status === 413) return LOCAL_AGENT_PAYLOAD_TOO_LARGE_MESSAGE
  if (result?.status === 429) return 'Agent 请求过于频繁，请稍后再试'
  return result?.error || '本地 Agent 调用失败'
}

function assertAgentProxySuccess<T>(result: {
  success?: boolean
  data?: T
  error?: string
  status?: number
}): T {
  if (!result?.success) {
    throw new Error(normalizeAgentProxyError(result))
  }
  return result.data as T
}

function resolveLocalTools(mode: ToolPermissionMode, planMode: boolean): string[] {
  if (mode === 'off') return []
  if (planMode) return planLocalTools

  const tools = [...DEFAULT_LOCAL_AGENT_TOOLS]
  tools.push('bash')
  tools.push('bash_output')
  tools.push('wait')
  tools.push('kill_shell')
  return tools
}

function resolveRequestTools(
  request: LocalAgentRunRequest,
  mode: ToolPermissionMode,
  planMode: boolean,
  executionMode: AiExecutionMode,
  dynamicTools?: string[]
): string[] {
  if (executionMode === 'chat') return []
  if (Array.isArray(request.tools)) {
    return request.tools.map((item) => String(item || '').trim()).filter(Boolean)
  }
  if (request.runtimePolicy?.toolPolicy === 'full' && dynamicTools?.length) return dynamicTools
  return resolveLocalTools(mode, planMode)
}

async function fetchAvailableToolNames(): Promise<string[]> {
  try {
    const tools = await window.api.agentTools()
    return tools
      .map((tool: any) => String(tool?.name || tool?.modelName || '').trim())
      .filter(Boolean)
  } catch {
    return []
  }
}

function resolveTerminalPermission(
  mode: ToolPermissionMode,
  planMode: boolean
): 'ask' | 'trust' | 'disabled' {
  if (planMode) return 'disabled'
  if (mode === 'autonomous') return 'trust'
  if (mode === 'ask') return 'ask'
  return 'disabled'
}

function resolvePermissionPrompt(mode: ToolPermissionMode, planMode: boolean): string {
  return buildToolPermissionPrompt(planMode, mode)
}

function readMetadataString(metadata: Record<string, any> | undefined, key: string): string {
  const value = metadata?.[key]
  return typeof value === 'string' ? value.trim() : ''
}

function buildLatexContextPrompt(metadata: Record<string, any> | undefined): string {
  if (readMetadataString(metadata, 'contextType') !== 'latex') return ''

  const projectName = readMetadataString(metadata, 'projectName')
  const currentFilePath = readMetadataString(metadata, 'currentFilePath')
  const mainFile = readMetadataString(metadata, 'mainFile')
  const compileTargetPath = readMetadataString(metadata, 'compileTargetPath')
  const compileTargetKind = readMetadataString(metadata, 'compileTargetKind')
  const compileStatus = readMetadataString(metadata, 'compileStatus')
  const compileErrorSummary = readMetadataString(metadata, 'compileErrorSummary')
  const compileTargetContentExcerpt = readMetadataString(metadata, 'compileTargetContentExcerpt')
  const compileContentSource = readMetadataString(metadata, 'compileContentSource')
  const compileErrorContext = readMetadataString(metadata, 'compileErrorContext')
  const compileTargetContentTruncated = Boolean(metadata?.compileTargetContentTruncated)

  const lines = [
    '当前嵌入式 LaTeX 编辑器上下文：',
    projectName ? `- 项目：${projectName}` : '',
    currentFilePath ? `- 当前打开文件：${currentFilePath}` : '',
    mainFile ? `- 项目主文件：${mainFile}` : '',
    compileTargetPath ? `- 实际编译入口：${compileTargetPath}` : '',
    compileTargetKind ? `- 编译入口来源：${compileTargetKind === 'main' ? '项目主文件' : compileTargetKind === 'current' ? '当前文件' : '未设置'}` : '',
    compileStatus ? `- 最近编译状态：${compileStatus}` : '',
    compileErrorSummary ? `- 最近编译错误摘要：\n${compileErrorSummary}` : '',
    compileContentSource ? `- 编译入口内容来源：${compileContentSource === 'editor' ? '当前编辑器字符串' : compileContentSource === 'backend' ? '应用后端文件内容接口' : '暂不可用'}` : '',
    compileErrorContext ? `- 错误位置附近源码片段：\n\`\`\`latex\n${compileErrorContext}\n\`\`\`` : '',
    compileTargetContentExcerpt ? `- 编译入口源码摘录${compileTargetContentTruncated ? '（已截断）' : ''}：\n\`\`\`latex\n${compileTargetContentExcerpt}\n\`\`\`` : '',
    'LaTeX 项目文件来自桌面应用编辑器或后端内容接口，不等同于 Agent 本地工作区文件。已有源码片段或错误上下文时，直接基于这些字符串和编译日志分析；不要调用文件系统工具或 lsp_diagnostics 去查找 main.tex、章节 tex 等同名文件。',
    '用户要求检查编译或诊断时，优先使用“实际编译入口”和已提供源码；如果没有实际编译入口，再使用当前打开文件。不要因为缺少文件路径而反问用户，除非这些字段都为空。'
  ].filter(Boolean)

  return lines.length > 1 ? lines.join('\n') : ''
}

const batchReadOnlyPrompt =
  '对互不依赖的只读检索类操作，优先在同一轮里批量调用多个工具，而不是每轮只调用一个再回来继续思考。例如已知有多个候选文件要查看时，可一次性调用多个 read_file；已知有多个搜索条件或多个目录要检查时，可在同一轮组合 grep / glob / project_search / web_fetch / lsp_diagnostics。只有当后一个调用明确依赖前一个结果时，才拆成多轮串行调用。'

function mergeSystemPrompt(
  basePrompt: string | undefined,
  permissionPrompt: string,
  replyStylePrompt: string,
  includeToolGuidance = true
): string {
  return [basePrompt, includeToolGuidance ? batchReadOnlyPrompt : '', permissionPrompt, replyStylePrompt]
    .filter(Boolean)
    .join('\n\n')
}

export function parseSseBlocks(text: string): Array<{ type: string; data: any }> {
  const events: Array<{ type: string; data: any }> = []
  for (const block of text.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/)
    const eventLine = lines.find((line) => line.startsWith('event:'))
    const dataLines = lines.filter((line) => line.startsWith('data:'))
    if (!eventLine || !dataLines.length) continue
    const type = eventLine.replace(/^event:\s*/, '')
    try {
      const dataText = dataLines.map((line) => line.replace(/^data:\s?/, '')).join('\n')
      events.push({ type, data: JSON.parse(dataText) })
    } catch {}
  }
  return events
}

export function createLocalAgentEventReplayGuard(runId = '') {
  const seenEventKeys = new Set<string>()
  let liveEventIndex = 0
  let consumedModelDeltaCount = 0
  let consumedReasoningDeltaCount = 0
  let snapshotModelDeltaIndex = 0
  let snapshotReasoningDeltaIndex = 0

  const getStableEventKey = (type: string, data: any, fallbackIndex: number) => {
    const round = data?.round == null ? '' : `:${data.round}`
    if (type === 'model.usage') {
      const parentCallId = data?.parentCallId ? `:${data.parentCallId}` : ''
      return `${type}:${data?.runId || runId}${round}${parentCallId}`
    }
    if (type === 'model.round.completed') {
      return `${type}:${data?.runId || runId}${round}`
    }
    if (
      type === 'run.started' ||
      type === 'run.completed' ||
      type === 'run.failed' ||
      type === 'run.cancelled'
    ) {
      return `${type}:${data?.runId || runId}`
    }
    if (type === 'tool.batch.started') {
      const callIds = Array.isArray(data?.calls)
        ? data.calls
            .map((item: any) => item?.callId || item?.id || '')
            .filter(Boolean)
            .join(',')
        : ''
      return `${type}:${data?.runId || runId}${round}:${callIds || fallbackIndex}`
    }
    const stableId =
      data?.eventId ||
      data?.id ||
      data?.callId ||
      data?.approvalId ||
      data?.askId ||
      data?.jobId ||
      fallbackIndex
    return `${type}:${stableId}${round}`
  }

  const shouldAccept = (type: string, data: any, options: { snapshot?: boolean } = {}) => {
    const eventIndex = liveEventIndex++
    if (type === 'model.delta') {
      if (options.snapshot) {
        snapshotModelDeltaIndex += 1
        return snapshotModelDeltaIndex > consumedModelDeltaCount
      }
      consumedModelDeltaCount += 1
      return true
    }

    if (type === 'model.reasoning.delta') {
      if (options.snapshot) {
        snapshotReasoningDeltaIndex += 1
        return snapshotReasoningDeltaIndex > consumedReasoningDeltaCount
      }
      consumedReasoningDeltaCount += 1
      return true
    }

    const key = getStableEventKey(type, data, eventIndex)
    if (seenEventKeys.has(key)) return false
    seenEventKeys.add(key)
    return true
  }

  return { shouldAccept }
}

export function useLocalAgentStream() {
  const isGenerating = ref(false)
  const currentRunId = ref('')
  const aiSettings = useAiSettingsStore()

  const ensureAgentReady = async (apiKeyId?: string, model?: string) => {
    const status = await window.api.agentStart()
    if (!status.success) {
      throw new Error(status.lastError || '本地 Agent 启动失败')
    }

    const provider = await window.api.agentConfigureSavedProvider(apiKeyId, model)
    if (!provider?.configured) {
      throw new Error('本地 Agent 未配置模型，请先在 AI 设置中完成配置')
    }

    return { baseUrl: status.url, provider }
  }

  const confirmApproval = async (approval: {
    name: string
    args: Record<string, any>
    risk: string
  }) => {
    try {
      await ElMessageBox.confirm(
        JSON.stringify(approval.args, null, 2),
        `确认执行 ${approval.name}（${approval.risk}）`,
        {
          confirmButtonText: '允许',
          cancelButtonText: '拒绝',
          type: 'warning'
        }
      )
      return true
    } catch {
      return false
    }
  }

  const postApproval = async (approvalId: string, approved: boolean) => {
    assertAgentProxySuccess(await window.api.agentResolveApproval(approvalId, approved))
  }

  const resolveApproval = async (approvalId: string, approved: boolean) => {
    await postApproval(approvalId, approved)
  }

  const postAskResolve = async (askId: string, answers: LocalToolAskAnswer[]) => {
    assertAgentProxySuccess(await window.api.agentResolveAsk(askId, answers))
  }

  const resolveAsk = async (askId: string, answers: LocalToolAskAnswer[]) => {
    await postAskResolve(askId, answers)
  }

  const fetchRunEvents = async (runId: string) => {
    const id = String(runId || '').trim()
    if (!id) return []
    const text = assertAgentProxySuccess(await window.api.agentFetchRunEvents(id))
    return parseSseBlocks(text)
  }

  const consumeEvents = async (
    runId: string,
    conversationId: string | undefined,
    callbacks: LocalAgentCallbacks
  ) => {
    let buffer = ''
    let terminalHandled = false
    let streamError = ''
    const batchedToolCallIds = new Set<string>()
    const replayGuard = createLocalAgentEventReplayGuard(runId)
    const streamId = `run-events-${runId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

    const processEvent = async (type: string, data: any, options: { snapshot?: boolean } = {}) => {
      if (!replayGuard.shouldAccept(type, data, options)) return false

      callbacks.onEvent?.({ type, data })

      if (type === 'model.delta' && data.content) {
        callbacks.onChunk(data.content)
        return false
      }

      if (type === 'model.reasoning.delta' && data.content) {
        if (data.parentCallId) {
          callbacks.onAgentChunk?.({
            type: 'thinking',
            data: data.content,
            parentCallId: data.parentCallId,
            agent_name: data.agentName || data.agent_name,
            runId: data.runId || runId,
            round: data.round
          })
          return false
        }
        callbacks.onThinking?.(data.content)
        return false
      }

      if (type === 'model.usage') {
        callbacks.onUsage?.(data.usage || {}, data.context || {}, {
          runId: data.runId || runId,
          round: data.round,
          parentCallId: data.parentCallId,
          createdAt: data.createdAt
        })
        return false
      }

      if (type === 'tool.batch.started') {
        const calls = Array.isArray(data.calls)
          ? data.calls.map((item: any) => {
              const call = {
                id: item.callId,
                name: item.name,
                label: item.label,
                icon: item.icon,
                category: item.category,
                arguments: item.args || {},
                round: item.round ?? data.round,
                index: item.index,
                total: item.total,
                readOnly: item.readOnly,
                parentCallId: item.parentCallId
              }
              batchedToolCallIds.add(call.id)
              return call
            })
          : []
        if (calls.length) {
          callbacks.onToolCalls?.(calls)
        }
        return false
      }

      if (type === 'tool.call.started') {
        const call = {
          id: data.callId,
          name: data.name,
          label: data.label,
          icon: data.icon,
          category: data.category,
          arguments: {},
          partial: true,
          status: 'running',
          round: data.round,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        }
        callbacks.onToolCall?.(call)
        callbacks.onToolCalls?.([call])
        return false
      }

      if (type === 'tool.call') {
        const call = {
          id: data.callId,
          name: data.name,
          label: data.label,
          icon: data.icon,
          category: data.category,
          arguments: data.args || {},
          round: data.round,
          index: data.index,
          total: data.total,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        }
        if (batchedToolCallIds.has(call.id)) {
          return false
        }
        callbacks.onToolCall?.(call)
        callbacks.onToolCalls?.([call])
        return false
      }

      if (type === 'tool.result') {
        callbacks.onToolResult?.({
          id: data.callId,
          name: data.name,
          content: JSON.stringify(data.result, null, 2),
          raw: data.result,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId,
          durationMs: data.durationMs,
          retryCount: data.retryCount,
          timedOut: data.timedOut
        })
        return false
      }

      if (type === 'tool.approval.required') {
        const approval = {
          approvalId: data.approvalId,
          callId: data.callId,
          name: data.name,
          args: data.args || {},
          risk: data.risk,
          previewChange: data.previewChange,
          previewError: data.previewError,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        }
        const callbackResult = await callbacks.onApprovalRequired?.(approval)
        if (callbackResult === 'pending') {
          return false
        }
        if (typeof callbackResult === 'boolean') {
          await postApproval(approval.approvalId, callbackResult)
          return false
        }
        const approved = await confirmApproval(approval)
        await postApproval(approval.approvalId, approved)
        return false
      }

      if (type === 'tool.approval.resolved') {
        callbacks.onApprovalResolved?.({
          approvalId: data.approvalId,
          callId: data.callId,
          name: data.name,
          approved: data.approved,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        })
        return false
      }

      if (type === 'tool.ask.required') {
        callbacks.onAskRequired?.({
          askId: data.askId,
          callId: data.callId,
          name: data.name,
          args: data.args || {},
          questions: Array.isArray(data.questions) ? data.questions : [],
          round: data.round,
          index: data.index,
          total: data.total,
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        })
        return false
      }

      if (type === 'tool.ask.resolved') {
        callbacks.onAskResolved?.({
          askId: data.askId,
          callId: data.callId,
          name: data.name,
          answers: Array.isArray(data.answers) ? data.answers : [],
          readOnly: data.readOnly,
          parentCallId: data.parentCallId
        })
        return false
      }

      if (type === 'run.completed') {
        terminalHandled = true
        await callbacks.onDone({
          runId: data.runId,
          message: data.message || '',
          conversationId: conversationId || '',
          messageId: data.runId,
          completedAt: data.completedAt
        })
        return true
      }

      if (type === 'run.failed') {
        terminalHandled = true
        callbacks.onError(data.error || '本地 Agent 执行失败')
        return true
      }

      if (type === 'run.cancelled') {
        terminalHandled = true
        callbacks.onError('本地 Agent 已取消')
        return true
      }

      return false
    }

    const processBlock = async (block: string) => {
      const lines = block.split(/\r?\n/)
      const eventLine = lines.find((line) => line.startsWith('event:'))
      const dataLines = lines.filter((line) => line.startsWith('data:'))
      if (!eventLine || !dataLines.length) return false
      const type = eventLine.replace(/^event:\s*/, '')
      const data = JSON.parse(dataLines.map((line) => line.replace(/^data:\s?/, '')).join('\n'))
      return await processEvent(type, data)
    }

    const processChunk = async (chunk: string) => {
      buffer += chunk
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() || ''
      for (const block of blocks) {
        if (await processBlock(block)) {
          await window.api.agentCloseRunEvents(streamId)
          return true
        }
      }
      return false
    }

    await new Promise<void>((resolve, reject) => {
      const disposers: Array<() => void> = []
      let finished = false
      let processing = Promise.resolve()
      const cleanup = () => disposers.splice(0).forEach((dispose) => dispose())
      const finish = () => {
        if (finished) return
        finished = true
        cleanup()
        resolve()
      }
      const fail = (error: unknown) => {
        if (finished) return
        finished = true
        cleanup()
        reject(error)
      }
      const enqueue = (task: () => Promise<void>) => {
        processing = processing.then(task)
        void processing.catch(fail)
      }
      disposers.push(
        window.api.onAgentRunEventsChunk((payload) => {
          if (payload.streamId !== streamId) return
          enqueue(async () => {
            if (await processChunk(payload.chunk)) finish()
          })
        }),
        window.api.onAgentRunEventsDone((payload) => {
          if (payload.streamId !== streamId) return
          void processing.then(finish, fail)
        }),
        window.api.onAgentRunEventsError((payload) => {
          if (payload.streamId !== streamId) return
          streamError = normalizeAgentProxyError(payload)
          void processing.then(finish, fail)
        })
      )
      window.api.agentOpenRunEvents(runId, streamId).then((result) => {
        if (!result.success) {
          streamError = normalizeAgentProxyError(result)
          void processing.then(finish, fail)
        }
      }, fail)
    })

    if (streamError) throw new Error(streamError)

    const tail = buffer.trim()
    if (tail && (await processBlock(tail))) return

    if (terminalHandled) return

    const snapshotEvents = await fetchRunEvents(runId)
    for (const event of snapshotEvents) {
      if (await processEvent(event.type, event.data, { snapshot: true })) {
        return
      }
    }

    callbacks.onError('本地 Agent 事件流已结束，但未收到完成状态')
  }

  const sendMessage = async (request: LocalAgentRunRequest, callbacks: LocalAgentCallbacks) => {
    isGenerating.value = true
    currentRunId.value = ''

    try {
      const requestModel = String(request.model || '').trim()
      const { provider } = await ensureAgentReady(
        request.apiKeyId,
        requestModel || undefined
      )
      const agentStatus = await window.api.agentHealth()
      const toolPermissionMode = request.toolPermissionMode || aiSettings.toolPermissionMode
      const executionMode = request.runtimePolicy?.executionMode || aiSettings.executionMode
      const planMode = executionMode === 'chat' ? false : aiSettings.planMode
      const terminalPermission =
        request.terminalPermission || resolveTerminalPermission(toolPermissionMode, planMode)
      const metadataWorkspace =
        request.metadata && typeof request.metadata === 'object'
          ? String(request.metadata.workspace || '').trim()
          : ''
      const workspace = executionMode === 'agent' ? metadataWorkspace : ''
      const runtimePolicy = {
        ...request.runtimePolicy,
        mode: request.runtimePolicy?.mode || request.runtimePolicy?.assistantMode,
        executionMode,
        toolPolicy: executionMode === 'chat' ? 'none' : request.runtimePolicy?.toolPolicy,
        skillPolicy: executionMode === 'chat' ? 'none' : request.runtimePolicy?.skillPolicy,
        skillOnly: executionMode === 'chat' ? false : request.runtimePolicy?.skillOnly
      }
      const dynamicTools =
        executionMode === 'agent' &&
        !Array.isArray(request.tools) &&
        !planMode &&
        toolPermissionMode !== 'off' &&
        runtimePolicy.toolPolicy === 'full'
          ? await fetchAvailableToolNames()
          : []

      const runPayload = {
        conversationId: request.conversationId,
        message: request.message,
        apiKeyId: request.apiKeyId || undefined,
        model: requestModel || provider.model || undefined,
        history: request.history || [],
        temperature: request.temperature ?? undefined,
        contextLength: provider.contextLength,
        reasoningEffort: aiSettings.reasoningEffort,
        systemPrompt: mergeSystemPrompt(
          request.systemPrompt,
          executionMode === 'chat' ? '' : resolvePermissionPrompt(toolPermissionMode, planMode),
          mergeSystemPrompt(
            buildLatexContextPrompt(request.metadata),
            '',
            buildAssistantReplyStylePrompt(runtimePolicy),
            false
          ),
          executionMode !== 'chat'
        ),
        tools: resolveRequestTools(
          request,
          toolPermissionMode,
          planMode,
          executionMode,
          dynamicTools
        ),
        workspace: workspace || undefined,
        sandboxWorkspace: agentStatus.workspaceDir || undefined,
        planMode,
        toolPermissionMode,
        toolPermissionRules: aiSettings.toolPermissionRules,
        terminalPermission: executionMode === 'chat' ? 'disabled' : terminalPermission,
        terminalPermissionRules: aiSettings.terminalPermissionRules,
        runtimePolicy,
        metadata: request.metadata
      }

      const ipcRunPayload = toJsonSafePayload(runPayload)

      if (getJsonPayloadBytes(ipcRunPayload) > LOCAL_AGENT_RUN_PAYLOAD_LIMIT_BYTES) {
        throw new Error(LOCAL_AGENT_PAYLOAD_TOO_LARGE_MESSAGE)
      }

      const createData = assertAgentProxySuccess(await window.api.agentCreateRun(ipcRunPayload))
      const runId = createData?.runId
      if (!runId) {
        throw new Error('创建本地 Agent 任务失败')
      }
      currentRunId.value = runId

      await consumeEvents(runId, request.conversationId, callbacks)
    } catch (error) {
      callbacks.onError(error instanceof Error ? error.message : '本地 Agent 调用失败')
    } finally {
      isGenerating.value = false
      currentRunId.value = ''
    }
  }

  const stopGeneration = () => {
    isGenerating.value = false
  }

  return {
    isGenerating,
    currentRunId,
    sendMessage,
    fetchRunEvents,
    resolveApproval,
    resolveAsk,
    stopGeneration
  }
}
