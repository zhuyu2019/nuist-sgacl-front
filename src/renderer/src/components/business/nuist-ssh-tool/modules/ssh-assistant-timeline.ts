import type {
  ToolCallItem,
  ToolRenderHelpers
} from '@/components/core/ai/nuist-ai-workspace/types/tools'

export type SshAssistantToolStatus =
  | 'pending'
  | 'running'
  | 'approval_required'
  | 'rejected'
  | 'done'
  | 'error'
  | 'stopped'

export interface SshAssistantToolCallView {
  id: string
  name: string
  label?: string
  icon?: string
  category?: string
  args: Record<string, unknown>
  status: SshAssistantToolStatus
  statusText: string
  result: string
  rawResult?: unknown
  readOnly?: boolean
  risk?: string
  approvalId?: string
  startedAt: number
  endedAt?: number
}

export interface SshTimelineToolCallItem extends ToolCallItem {
  _sshRawResult?: unknown
  _sshDisplayResult?: string
  _sshStartedAt?: number
  _sshEndedAt?: number
}

const sshToolLabels: Record<string, string> = {
  ssh_execute_command: '执行远端命令',
  ssh_get_server_info: '读取服务器信息',
  ssh_get_system_status: '读取系统状态',
  ssh_list_directory: '列出远端目录',
  ssh_read_file: '读取远端文件',
  ssh_list_processes: '读取进程列表',
  ssh_get_firewall_info: '读取防火墙信息',
  ssh_list_local_directory: '列出本地目录',
  ssh_read_local_file: '读取本地文件',
  ssh_upload_local_file: '上传本地文件'
}

const sshToolIcons: Record<string, string> = {
  ssh_execute_command: 'ri:terminal-box-line',
  ssh_get_server_info: 'ri:server-line',
  ssh_get_system_status: 'ri:pulse-line',
  ssh_list_directory: 'ri:folder-3-line',
  ssh_read_file: 'ri:file-text-line',
  ssh_list_processes: 'ri:list-check-2',
  ssh_get_firewall_info: 'ri:shield-keyhole-line',
  ssh_list_local_directory: 'ri:folder-open-line',
  ssh_read_local_file: 'ri:file-search-line',
  ssh_upload_local_file: 'ri:upload-cloud-2-line'
}

const sshQuietTools = new Set([
  'ssh_get_server_info',
  'ssh_get_system_status',
  'ssh_list_directory',
  'ssh_read_file',
  'ssh_list_processes',
  'ssh_get_firewall_info',
  'ssh_list_local_directory',
  'ssh_read_local_file'
])

const toRecord = (value: unknown): Record<string, any> | null => {
  if (!value) return null
  if (typeof value === 'object') return value as Record<string, any>
  if (typeof value !== 'string') return null
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

const truncate = (value: unknown, max = 96): string => {
  const text = String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return ''
  return text.length > max ? `${text.slice(0, max)}...` : text
}

const cleanTerminalText = (value: unknown): string =>
  String(value || '')
    .replace(/\x1b\][^\x07]*(?:\x07|\x1b\\)/g, '')
    .replace(/\x1b[P^_].*?\x1b\\/g, '')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\x9b[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\ufffd\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(
      /__nuist_ai_exi[tz]=\$\?;\s*echo\s+__NUIST_SSH_AI_DONE_[A-Za-z0-9_]+__:\$__nuist_ai_exi[tz]\r?\n?/g,
      ''
    )
    .replace(/(?:\r?\n)?__NUIST_SSH_AI_DONE_[A-Za-z0-9_]+__:\d*\r?\n?/g, '')
    .replace(/\r/g, '')
    .trim()

const formatBytes = (value: unknown): string => {
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`
}

const formatDuration = (value: unknown): string => {
  const duration = Number(value)
  if (!Number.isFinite(duration) || duration <= 0) return ''
  if (duration < 1000) return `${Math.round(duration)}ms`
  return `${(duration / 1000).toFixed(duration < 10000 ? 1 : 0)}s`
}

const normalizeToolName = (name: unknown): string => String(name || '').trim()

const getRawResult = (tool: ToolCallItem): unknown => {
  const sshTool = tool as SshTimelineToolCallItem
  return sshTool._sshRawResult ?? tool.result
}

const parseToolResult = (tool: ToolCallItem): Record<string, any> | null =>
  toRecord(getRawResult(tool))

const listToLines = (
  items: unknown[],
  mapper: (item: Record<string, any>, index: number) => string
) =>
  items
    .slice(0, 80)
    .map((item, index) => mapper(toRecord(item) || {}, index))
    .filter(Boolean)
    .join('\n')

const formatDirectoryResult = (result: Record<string, any>): string => {
  const files = Array.isArray(result.files) ? result.files : []
  if (!files.length) return `${result.path || '/'}\n空目录`
  const lines = listToLines(files, (file) => {
    const type = file.isDirectory ? '目录' : file.isSymbolicLink ? '链接' : '文件'
    const size = file.isDirectory ? '-' : formatBytes(file.size)
    const mode = file.mode ? ` ${file.mode}` : ''
    return `${type.padEnd(2, ' ')}  ${String(file.name || '').padEnd(24, ' ')}  ${size || '-'}${mode}`
  })
  return [
    `路径：${result.path || '/'}`,
    lines,
    files.length > 80 ? `... 还有 ${files.length - 80} 项` : ''
  ]
    .filter(Boolean)
    .join('\n')
}

const formatProcessResult = (raw: unknown): string => {
  const processes = Array.isArray(raw)
    ? raw
    : Array.isArray(toRecord(raw)?.processes)
      ? toRecord(raw)?.processes
      : []
  if (!processes.length) return '未读取到进程列表'
  const lines = listToLines(processes, (process) => {
    const pid = String(process.pid || '').padStart(6, ' ')
    const cpu = `${Number(process.cpuPercent || 0).toFixed(1)}%`.padStart(7, ' ')
    const memory = `${Number(process.memoryPercent || 0).toFixed(1)}%`.padStart(7, ' ')
    const user = truncate(process.username || process.user, 12).padEnd(12, ' ')
    const command = truncate(process.command || process.name, 96)
    return `${pid}  CPU ${cpu}  MEM ${memory}  ${user}  ${command}`
  })
  return [`PID     CPU        MEM        USER          COMMAND`, lines].join('\n')
}

const formatSystemStatusResult = (result: Record<string, any>): string => {
  const cpu = toRecord(result.cpu) || {}
  const memory = toRecord(result.memory) || {}
  const disk = toRecord(result.disk) || {}
  const network = toRecord(result.network) || {}
  const parts = [
    `运行时间：${result.uptime || '--'}`,
    `CPU：${Number(cpu.usagePercent || 0).toFixed(1)}% · ${cpu.cores || 0} 核 · 负载 ${cpu.load1 || 0}/${cpu.load5 || 0}/${cpu.load15 || 0}`,
    `内存：${Number(memory.usedPercent || 0).toFixed(1)}% · ${formatBytes(memory.used)} / ${formatBytes(memory.total)}`,
    `磁盘：${Number(disk.usedPercent || 0).toFixed(1)}% · ${formatBytes(disk.used)} / ${formatBytes(disk.total)}`,
    `网络：RX ${formatBytes(network.rxBytes)} · TX ${formatBytes(network.txBytes)}`
  ]
  const processes = Array.isArray(result.processes) ? result.processes : []
  if (processes.length) {
    parts.push('', '高资源进程：', formatProcessResult(processes))
  }
  return parts.filter((item) => item !== undefined).join('\n')
}

const formatFirewallResult = (result: Record<string, any>): string => {
  const rules = Array.isArray(result.rules) ? result.rules : []
  const summary = `类型：${result.type || 'unknown'} · 状态：${result.status || 'unknown'} · 规则 ${rules.length} 条`
  if (result.rawOutput) return `${summary}\n\n${result.rawOutput}`
  if (!rules.length) return summary
  const lines = listToLines(rules, (rule) => {
    const index = String(rule.index || '').padStart(3, ' ')
    const chain = String(rule.chain || '-').padEnd(8, ' ')
    const target = String(rule.target || '-').padEnd(8, ' ')
    const protocol = String(rule.protocol || '-').padEnd(6, ' ')
    return `${index}  ${chain}  ${target}  ${protocol}  ${rule.source || '-'} -> ${rule.dest || '-'} ${rule.port || ''}`
  })
  return [summary, lines].join('\n')
}

const formatReadableResult = (name: string, rawResult: unknown, fallback: string): string => {
  const result = toRecord(rawResult) || toRecord(fallback)
  if (!result) return fallback || ''

  if (name === 'ssh_execute_command' || result.command || result.stdout || result.stderr) {
    const stdout = cleanTerminalText(result.stdout || result.output || '')
    const stderr = cleanTerminalText(result.stderr || result.error || '')
    return [stdout, stderr ? `stderr:\n${stderr}` : ''].filter(Boolean).join('\n\n')
  }

  if (name === 'ssh_read_file') {
    const content = typeof result.content === 'string' ? result.content : ''
    const head = [`路径：${result.path || ''}`, result.truncated ? '内容已截断' : ''].filter(
      Boolean
    )
    return [...head, content].filter(Boolean).join('\n')
  }

  if (name === 'ssh_read_local_file') {
    const content = typeof result.content === 'string' ? result.content : ''
    const head = [`本地路径：${result.path || ''}`, result.truncated ? '内容已截断' : ''].filter(
      Boolean
    )
    return [...head, content].filter(Boolean).join('\n')
  }

  if (name === 'ssh_list_local_directory') return formatDirectoryResult(result)

  if (name === 'ssh_upload_local_file') {
    const size = formatBytes(result.size)
    return [
      `本地文件：${result.localPath || result.name || ''}`,
      `远端路径：${result.remotePath || ''}`,
      size ? `大小：${size}` : '',
      result.success ? '上传完成' : ''
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (name === 'ssh_list_directory') return formatDirectoryResult(result)
  if (name === 'ssh_get_system_status') return formatSystemStatusResult(result)
  if (name === 'ssh_list_processes') return formatProcessResult(rawResult)
  if (name === 'ssh_get_firewall_info') return formatFirewallResult(result)

  if (name === 'ssh_get_server_info') {
    return String(result.stdout || result.output || result.content || fallback || '').trim()
  }

  return JSON.stringify(result, null, 2)
}

export const getSshToolLabel = (name: string): string => sshToolLabels[name] || name

export const getSshToolResultStatus = (
  name: string,
  rawResult: unknown,
  fallback = ''
): SshAssistantToolStatus => {
  const result = toRecord(rawResult) || toRecord(fallback)
  if (!result) return 'done'
  if (result.success === false) return 'error'
  if (
    name === 'ssh_execute_command' &&
    typeof result.exitCode === 'number' &&
    result.exitCode !== 0
  ) {
    return 'error'
  }
  if (result.error && !result.stdout && !result.content) return 'error'
  return 'done'
}

export const toSshTimelineToolCall = (call: SshAssistantToolCallView): SshTimelineToolCallItem => {
  const displayResult = call.result
    ? formatReadableResult(call.name, call.rawResult ?? call.result, call.result)
    : ''
  return {
    id: call.id,
    name: call.name,
    label: call.label || getSshToolLabel(call.name),
    icon: call.icon || sshToolIcons[call.name] || 'ri:tools-line',
    category: 'ssh',
    arguments: call.args,
    result: displayResult || undefined,
    status: call.status,
    approvalId: call.approvalId,
    risk: call.risk,
    readOnly: call.readOnly,
    _sshRawResult: call.rawResult ?? call.result,
    _sshDisplayResult: displayResult,
    _sshStartedAt: call.startedAt,
    _sshEndedAt: call.endedAt
  }
}

export const toSshToolGroupCall = (call: SshAssistantToolCallView): SshTimelineToolCallItem => ({
  ...toSshTimelineToolCall(call),
  _expanded: false
})

export const toSshTerminalEvent = (
  call: SshAssistantToolCallView
): {
  id: string
  type: 'terminal'
  toolCallId: string
  command: string
  description: string
  workdir: string
  output: string
  stdout: string
  stderr: string
  exitCode: number | null
  status: 'pending' | 'running' | 'approval_required' | 'rejected' | 'done' | 'error' | 'stopped'
  approvalId?: string
  approved?: boolean
  duration?: number
  showTerminal?: boolean
} => {
  const result = toRecord(call.rawResult) || toRecord(call.result) || {}
  const exitCode = typeof result.exitCode === 'number' ? result.exitCode : null
  const durationMs = Number(result.durationMs || result.duration_ms || 0)
  return {
    id: `terminal-${call.id}`,
    type: 'terminal',
    toolCallId: call.id,
    command: String(call.args.command || result.command || '').trim(),
    description: getSshToolLabel(call.name),
    workdir: String(call.args.workdir || result.workdir || '').trim(),
    output: cleanTerminalText(result.output || result.stdout || ''),
    stdout: cleanTerminalText(result.stdout || result.output || ''),
    stderr: cleanTerminalText(result.stderr || result.error || ''),
    exitCode,
    status: call.status,
    approvalId: call.approvalId,
    approved: call.status !== 'approval_required' ? call.status !== 'rejected' : undefined,
    duration: Number.isFinite(durationMs) && durationMs > 0 ? durationMs / 1000 : undefined,
    showTerminal: true
  }
}

const isToolSettled = (tool: ToolCallItem): boolean =>
  Boolean(
    tool.result !== undefined ||
    tool.status === 'approval_required' ||
    tool.status === 'rejected' ||
    tool.status === 'done' ||
    tool.status === 'error' ||
    tool.status === 'stopped'
  )

const isToolRunning = (tool: ToolCallItem): boolean =>
  !isToolSettled(tool) && (tool.status === undefined || tool.status === 'running')

const getTerminalCommand = (tool: ToolCallItem): string => {
  const result = parseToolResult(tool)
  return String(tool.arguments?.command || result?.command || '').trim()
}

const getTerminalCommandPreview = (tool: ToolCallItem): string =>
  truncate(getTerminalCommand(tool), 96)

const getTerminalOutput = (tool: ToolCallItem): string => {
  const result = parseToolResult(tool)
  return cleanTerminalText(result?.stdout || result?.output || '')
}

const getTerminalStderr = (tool: ToolCallItem): string => {
  const result = parseToolResult(tool)
  return cleanTerminalText(result?.stderr || result?.error || '')
}

const getTerminalExitCode = (tool: ToolCallItem): number | null => {
  const result = parseToolResult(tool)
  return typeof result?.exitCode === 'number' ? result.exitCode : null
}

const getTerminalWorkdir = (tool: ToolCallItem): string => {
  const result = parseToolResult(tool)
  return String(tool.arguments?.workdir || result?.workdir || '').trim()
}

const getToolTargetPath = (tool: ToolCallItem): string => {
  const result = parseToolResult(tool)
  return String(result?.path || tool.arguments?.path || '').trim()
}

const getReadableContent = (tool: ToolCallItem): string => {
  const sshTool = tool as SshTimelineToolCallItem
  return String(sshTool._sshDisplayResult || tool.result || '').trim()
}

const getToolResultError = (tool: ToolCallItem): string => {
  const result = parseToolResult(tool)
  return String(result?.error || result?.stderr || result?.msg || '').trim()
}

const getToolMeta = (tool: ToolCallItem): string => {
  const name = normalizeToolName(tool.name)
  const result = parseToolResult(tool)
  const parts: string[] = []

  if (name === 'ssh_execute_command') {
    const exitCode = getTerminalExitCode(tool)
    if (exitCode !== null) parts.push(`exit ${exitCode}`)
    if (result?.durationMs) parts.push(formatDuration(result.durationMs))
    if (result?.timedOut) parts.push('超时')
  } else if (name === 'ssh_read_file') {
    if (result?.size !== undefined) parts.push(formatBytes(result.size))
    if (result?.truncated) parts.push('已截断')
  } else if (name === 'ssh_read_local_file') {
    if (result?.size !== undefined) parts.push(formatBytes(result.size))
    if (result?.truncated) parts.push('已截断')
  } else if (name === 'ssh_list_local_directory') {
    if (Array.isArray(result?.files)) parts.push(`${result.files.length} 项`)
    if (result?.truncated) parts.push('已截断')
  } else if (name === 'ssh_upload_local_file') {
    if (result?.size !== undefined) parts.push(formatBytes(result.size))
    if (result?.remotePath) parts.push(String(result.remotePath))
  } else if (name === 'ssh_list_directory') {
    if (Array.isArray(result?.files)) parts.push(`${result.files.length} 项`)
  } else if (name === 'ssh_get_system_status') {
    const cpu = toRecord(result?.cpu) || {}
    const memory = toRecord(result?.memory) || {}
    if (cpu.usagePercent !== undefined) parts.push(`CPU ${Number(cpu.usagePercent).toFixed(1)}%`)
    if (memory.usedPercent !== undefined)
      parts.push(`内存 ${Number(memory.usedPercent).toFixed(1)}%`)
  } else if (name === 'ssh_list_processes') {
    const processes = Array.isArray(getRawResult(tool)) ? getRawResult(tool) : result?.processes
    if (Array.isArray(processes)) parts.push(`${processes.length} 个进程`)
  } else if (name === 'ssh_get_firewall_info') {
    if (result?.type) parts.push(String(result.type))
    if (result?.status) parts.push(String(result.status))
    if (Array.isArray(result?.rules)) parts.push(`${result.rules.length} 条规则`)
  }

  const startedAt = Number((tool as SshTimelineToolCallItem)._sshStartedAt || 0)
  const endedAt = Number((tool as SshTimelineToolCallItem)._sshEndedAt || 0)
  if (!parts.some((item) => /ms|s$/.test(item)) && startedAt > 0 && endedAt > startedAt) {
    parts.push(formatDuration(endedAt - startedAt))
  }

  if (tool.status === 'error') {
    const error = getToolResultError(tool)
    if (error) parts.push(`失败：${truncate(error, 42)}`)
  }
  if (tool.readOnly) parts.push('只读')
  return parts.filter(Boolean).join(' · ')
}

const getToolSummary = (tool: ToolCallItem): string => {
  const name = normalizeToolName(tool.name)
  const path = getToolTargetPath(tool)
  if (name === 'ssh_execute_command') {
    const command = getTerminalCommandPreview(tool)
    return command ? `运行远端命令 ${command}` : '运行远端命令'
  }
  if (name === 'ssh_list_directory') return path ? `列出目录 ${path}` : '列出远端目录'
  if (name === 'ssh_read_file') return path ? `读取文件 ${path}` : '读取远端文件'
  if (name === 'ssh_list_local_directory') return path ? `列出本地目录 ${path}` : '列出本地目录'
  if (name === 'ssh_read_local_file') return path ? `读取本地文件 ${path}` : '读取本地文件'
  if (name === 'ssh_upload_local_file') {
    const localPath = String(tool.arguments?.localPath || tool.arguments?.local_path || '').trim()
    const remotePath = String(
      tool.arguments?.remotePath || tool.arguments?.remote_path || ''
    ).trim()
    return localPath || remotePath
      ? `上传 ${localPath || '本地文件'} 到 ${remotePath || '远端'}`
      : '上传本地文件'
  }
  return tool.label || getSshToolLabel(name)
}

export const createSshToolRenderHelpers = (): ToolRenderHelpers => ({
  resolveToolIcon: (tool?: ToolCallItem | string) => {
    const name = typeof tool === 'string' ? tool : normalizeToolName(tool?.name)
    const icon = typeof tool === 'string' ? '' : String(tool?.icon || '')
    return icon || sshToolIcons[name] || 'ri:tools-line'
  },
  getToolSummary,
  getToolMeta,
  isToolSettled,
  isToolRunning,
  getToolStatusClass: (tool) => {
    if (tool.status === 'approval_required') return 'is-waiting'
    if (tool.status === 'rejected' || tool.status === 'stopped') return 'is-rejected'
    if (tool.status === 'error') return 'is-error'
    return 'is-done'
  },
  getToolStatusIcon: (tool) => {
    if (tool.status === 'approval_required') return 'ri:question-line'
    if (tool.status === 'rejected') return 'ri:close-line'
    if (tool.status === 'error') return 'ri:error-warning-line'
    if (tool.status === 'stopped') return 'ri:stop-circle-line'
    return 'ri:check-line'
  },
  getToolStatusText: (tool) => {
    if (tool.status === 'approval_required') return '待确认'
    if (tool.status === 'rejected') return '已拒绝'
    if (tool.status === 'error') return '失败'
    if (tool.status === 'stopped') return '已停止'
    if (tool.status === 'done' || tool.result !== undefined) return '完成'
    return '执行中'
  },
  useCompactToolStatus: (tool) => sshQuietTools.has(normalizeToolName(tool.name)),
  canExpandTool: (tool) =>
    Boolean(tool.result || normalizeToolName(tool.name) === 'ssh_execute_command'),
  isQuietTool: (tool) =>
    sshQuietTools.has(normalizeToolName(tool.name)) &&
    !['approval_required', 'rejected', 'error'].includes(String(tool.status || '')),
  isTerminalToolCall: (tool) => normalizeToolName(tool.name) === 'ssh_execute_command',
  isTaskToolCall: () => false,
  shouldShowNestedPanel: () => false,
  getNestedToolCalls: () => [],
  getNestedPanelTitle: () => '',
  getTaskAgentMeta: () => '',
  getTaskAgentResult: () => '',
  getTaskAutoSelectionPanel: () => null,
  getToolAbsolutePath: () => '',
  getToolTargetPath,
  getReadableContent,
  getToolPreviewChange: () => null,
  getToolPreviewDiffLines: () => [],
  getDiffLineClass: () => 'context',
  getToolPreviewMeta: () => '',
  getTerminalCommand,
  getTerminalCommandPreview,
  getTerminalExitCode,
  getTerminalOutput,
  getTerminalStderr,
  getTerminalWorkdir,
  hasTerminalResult: (tool) =>
    Boolean(
      getTerminalOutput(tool) || getTerminalStderr(tool) || getTerminalExitCode(tool) !== null
    ),
  isTerminalPending: (tool) => isToolRunning(tool),
  getMarkdownContent: (content) => content
})

export const getSshToolGroupTitle = (tools: ToolCallItem[]): string => {
  if (!tools.length) return 'SSH 工具调用'
  const last = tools[tools.length - 1]
  const count = tools.length
  const summary = getToolSummary(last)
  return count > 1 ? `${summary} 等 ${count} 项` : summary
}

export const getSshToolGroupStatus = (tools: ToolCallItem[], expanded: boolean): string => {
  if (!tools.length) return '等待执行'
  if (tools.some((tool) => tool.status === 'approval_required')) return '等待确认'
  if (tools.some((tool) => tool.status === 'error')) return '失败'
  if (tools.some((tool) => tool.status === 'rejected')) return '已拒绝'
  if (tools.every((tool) => isToolSettled(tool))) return expanded ? '已展开' : '已收起'
  return '执行中'
}

export const isSshToolGroupActive = (tools: ToolCallItem[]): boolean =>
  tools.some((tool) => isToolRunning(tool))

export const getSshToolGroupIcon = (tools: ToolCallItem[]): string => {
  const last = tools[tools.length - 1]
  if (!last) return 'ri:tools-line'
  return sshToolIcons[normalizeToolName(last.name)] || 'ri:tools-line'
}
