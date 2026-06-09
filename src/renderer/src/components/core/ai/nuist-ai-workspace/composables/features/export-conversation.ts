import { fetchLocalAiMessages } from '@/api/local-ai-chat'
import { useDownloadRecordsStore } from '@/store/modules/downloadRecords'
import { getMessageEvents } from '../infra/message-events'

export interface AiConversationExportOptions {
  conversation: {
    id: string
    title?: string
    contextType?: string
    contextId?: string
    createdAt?: string
    updatedAt?: string
  }
  contextType?: string
  contextTitle?: string
}

export type ExportMessage = {
  id?: string
  role?: string
  content?: string
  createdAt?: string
  events?: unknown[]
  segments?: unknown[]
  citations?: unknown[]
  [key: string]: unknown
}

const DEFAULT_TITLE = 'AI 会话'

function sanitizeFileName(value: string): string {
  const cleaned = String(value || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return cleaned || DEFAULT_TITLE
}

function formatDateTime(value?: string): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  const second = String(date.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`
}

function contextLabel(contextType?: string, contextTitle?: string): string {
  const title = String(contextTitle || '').trim()
  if (contextType === 'pdf') return title ? `PDF 助手：${title}` : 'PDF 助手'
  if (contextType === 'markdown') return title ? `笔记助手：${title}` : '笔记助手'
  return '独立对话'
}

function roleLabel(role?: string): string {
  if (role === 'user') return '我'
  if (role === 'assistant') return 'AI'
  return role || '消息'
}

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

function fence(content: unknown, language = ''): string {
  const text = stringifyValue(content).trim()
  if (!text) return ''
  return `\`\`\`${language}\n${text.replace(/```/g, '\\`\\`\\`')}\n\`\`\``
}

function renderToolCall(call: Record<string, unknown>, index: number): string {
  const fn = call.function as Record<string, unknown> | undefined
  const name = String(call.label || call.name || fn?.name || `工具 ${index + 1}`)
  const args = call.arguments ?? fn?.arguments
  const result = call.result
  const lines = [`#### ${name}`]
  if (args !== undefined) {
    lines.push('', '**参数**', fence(args, typeof args === 'string' ? '' : 'json'))
  }
  if (result !== undefined) {
    lines.push('', '**结果**', fence(result))
  }
  return lines.filter(Boolean).join('\n')
}

function renderAgentSegment(segment: Record<string, unknown>): string {
  const label = String(segment.label || segment.agentName || 'Agent')
  const lines = [`### Agent：${label}`]
  const result = stringifyValue(segment.result).trim()
  if (result) lines.push('', result)

  const agentMessages = Array.isArray(segment.agentMessages) ? segment.agentMessages : []
  if (agentMessages.length > 0) {
    lines.push('', '**Agent 消息**')
    agentMessages.forEach((message, index) => {
      lines.push('', renderToolCall(message as Record<string, unknown>, index))
    })
  }

  const tokenUsage = segment.tokenUsage
  if (tokenUsage) {
    lines.push('', '**消耗**', fence(tokenUsage, 'json'))
  }
  return lines.join('\n')
}

function renderSegment(segment: unknown, index: number): string {
  if (!segment || typeof segment !== 'object') return ''
  const item = segment as Record<string, unknown>
  const type = item.type

  if (type === 'reply') {
    const content = stringifyValue(item.content).trim()
    return content ? `### 回复 ${index + 1}\n\n${content}` : ''
  }

  if (type === 'thinking') {
    const content = stringifyValue(item.thinkingContent).trim()
    return content ? `### 思考过程 ${index + 1}\n\n${content}` : ''
  }

  if (type === 'tool_group') {
    const calls = Array.isArray(item.calls) ? item.calls : []
    if (calls.length === 0) return ''
    return [`### 工具调用 ${index + 1}`, ...calls.map((call, i) => renderToolCall(call, i))].join(
      '\n\n'
    )
  }

  if (type === 'tool_preview') {
    const call = item.call
    if (!call || typeof call !== 'object') return ''
    return ['### 编辑预览', renderToolCall(call as Record<string, unknown>, 0)].join('\n\n')
  }

  if (type === 'terminal') {
    const lines = [`### 终端执行 ${index + 1}`]
    if (item.description) lines.push('', String(item.description))
    if (item.workdir) lines.push('', `工作目录：\`${item.workdir}\``)
    if (item.command) lines.push('', '**命令**', fence(item.command, 'bash'))
    if (item.output) lines.push('', '**标准输出**', fence(item.output))
    if (item.stdout && !item.output) lines.push('', '**标准输出**', fence(item.stdout))
    if (item.stderr) lines.push('', '**错误输出**', fence(item.stderr))
    if (item.exitCode !== undefined && item.exitCode !== null) {
      lines.push('', `退出码：\`${item.exitCode}\``)
    }
    return lines.join('\n')
  }

  if (type === 'agent') {
    return renderAgentSegment(item)
  }

  return ''
}

function renderSegments(message: ExportMessage): string {
  const rendered = getMessageEvents(message).map(renderSegment).filter(Boolean)
  if (rendered.length === 0) return ''
  return [
    '<details>',
    '<summary>思考过程 / 工具调用</summary>',
    '',
    ...rendered,
    '',
    '</details>'
  ].join('\n')
}

function renderCitations(message: ExportMessage): string {
  const citations = Array.isArray(message.citations) ? message.citations : []
  if (citations.length === 0) return ''
  const lines = ['**引用**']
  citations.forEach((citation, index) => {
    const item = citation as Record<string, unknown>
    lines.push(
      `${index + 1}. ${String(item.title || item.doc_title || item.docId || item.doc_id || '引用')}`
    )
  })
  return lines.join('\n')
}

export function buildAiConversationMarkdown(
  options: AiConversationExportOptions,
  messages: ExportMessage[]
): { fileName: string; content: string } {
  const conversation = options.conversation
  const title = String(conversation.title || '').trim() || DEFAULT_TITLE
  const now = new Date()
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(
    now.getMinutes()
  ).padStart(2, '0')}`
  const contextType = options.contextType || conversation.contextType

  const lines = [
    `# ${title}`,
    '',
    `- 来源：${contextLabel(contextType, options.contextTitle)}`,
    `- 创建时间：${formatDateTime(conversation.createdAt)}`,
    `- 更新时间：${formatDateTime(conversation.updatedAt)}`,
    `- 导出时间：${formatDateTime(now.toISOString())}`,
    '',
    '## 对话记录',
    ''
  ]

  const validMessages = messages.filter(
    (message) =>
      (message.role === 'user' || message.role === 'assistant') &&
      (String(message.content || '').trim() || getMessageEvents(message).length > 0)
  )

  if (validMessages.length === 0) {
    lines.push('暂无消息。')
  } else {
    validMessages.forEach((message) => {
      lines.push(`### ${roleLabel(message.role)} · ${formatDateTime(message.createdAt)}`, '')
      lines.push(String(message.content || '').trim() || '_无文本内容_', '')
      const citations = renderCitations(message)
      if (citations) lines.push(citations, '')
      const segments = renderSegments(message)
      if (segments) lines.push(segments, '')
    })
  }

  return {
    fileName: `${sanitizeFileName(title)}-${stamp}.md`,
    content: `${lines.join('\n').replace(/\n{4,}/g, '\n\n\n').trim()}\n`
  }
}

export async function exportAiConversationMarkdown(
  options: AiConversationExportOptions
): Promise<{ recordId: string; name: string; filePath: string }> {
  const response = await fetchLocalAiMessages(options.conversation.id)
  const messages = response.records || []
  const markdown = buildAiConversationMarkdown(options, messages)
  const result = await window.api.exportLocalAiConversationMarkdown({
    name: markdown.fileName,
    content: markdown.content
  })

  const store = useDownloadRecordsStore()
  store.addRecord({
    id: result.recordId,
    url: '',
    name: result.name,
    status: 'completed',
    progress: 100,
    filePath: result.filePath
  })

  return result
}

export async function exportAiMessageMarkdown(options: {
  title?: string
  message: ExportMessage
  contextType?: string
  contextTitle?: string
}): Promise<{ recordId: string; name: string; filePath: string }> {
  const messageTitle =
    String(options.title || '').trim() ||
    String(options.message.content || '')
      .slice(0, 50)
      .replace(/[\n\r]/g, ' ')
      .trim() ||
    'AI 消息'

  const markdown = buildAiConversationMarkdown(
    {
      conversation: {
        id: String(options.message.conversationId || options.message.id || ''),
        title: messageTitle,
        contextType: options.contextType,
        createdAt: options.message.createdAt,
        updatedAt: options.message.createdAt
      },
      contextType: options.contextType,
      contextTitle: options.contextTitle
    },
    [options.message]
  )

  const result = await window.api.exportLocalAiConversationMarkdown({
    name: markdown.fileName,
    content: markdown.content
  })

  const store = useDownloadRecordsStore()
  store.addRecord({
    id: result.recordId,
    url: '',
    name: result.name,
    status: 'completed',
    progress: 100,
    filePath: result.filePath
  })

  return result
}
