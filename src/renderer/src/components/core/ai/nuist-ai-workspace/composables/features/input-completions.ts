import type { SkillItem } from '../../types/settings'

export type InputCompletionKind =
  | 'builtin'
  | 'slash'
  | 'agent'
  | 'mcp-prompt'
  | 'skill'
  | 'mcp-resource'
  | 'file'
  | 'dir'

export interface InputCompletionItem {
  key: string
  kind: InputCompletionKind
  title: string
  insertText: string
  description?: string
  meta?: string
  icon?: string
  caretOffset?: number
}

export interface CompletionTrigger {
  type: '/' | '@'
  start: number
  end: number
  query: string
  token: string
}

export interface CompletionApplyResult {
  text: string
  caret: number
}

export interface CompletionAgentContext {
  workspace?: string
  sandboxWorkspace?: string
}

export interface CompletionAgentDefinition {
  name: string
  title?: string
  description?: string
  mode?: 'primary' | 'subagent'
  enabled?: boolean
  hidden?: boolean
  scope?: string
  tags?: string[]
}

const AGENT_COMPLETION_CACHE_TTL_MS = 30_000
const AGENT_COMPLETION_STALE_TTL_MS = 5 * 60_000

interface AgentCompletionCacheEntry {
  items: InputCompletionItem[]
  loadedAt: number
}

const agentCompletionCache = new Map<string, AgentCompletionCacheEntry>()

const BUILTIN_SLASH_COMMANDS: InputCompletionItem[] = [
  {
    key: 'builtin:compact',
    kind: 'builtin',
    title: '/compact',
    insertText: '/compact ',
    description: '压缩当前会话上下文',
    icon: 'ri:archive-line'
  },
  {
    key: 'builtin:new',
    kind: 'builtin',
    title: '/new',
    insertText: '/new ',
    description: '开启新会话',
    icon: 'ri:add-circle-line'
  },
  {
    key: 'builtin:branch',
    kind: 'builtin',
    title: '/branch',
    insertText: '/branch ',
    description: '从当前或指定 turn 创建分支',
    icon: 'ri:git-branch-line'
  },
  {
    key: 'builtin:tree',
    kind: 'builtin',
    title: '/tree',
    insertText: '/tree ',
    description: '查看会话分支树',
    icon: 'ri:node-tree'
  },
  {
    key: 'builtin:switch',
    kind: 'builtin',
    title: '/switch',
    insertText: '/switch ',
    description: '切换到指定分支会话',
    icon: 'ri:shuffle-line'
  },
  {
    key: 'builtin:approve-plan',
    kind: 'builtin',
    title: '/approve-plan',
    insertText: '/approve-plan ',
    description: '批准 auto-plan 并执行',
    icon: 'ri:checkbox-circle-line'
  },
  {
    key: 'builtin:reject-plan',
    kind: 'builtin',
    title: '/reject-plan',
    insertText: '/reject-plan ',
    description: '拒绝当前 auto-plan',
    icon: 'ri:close-circle-line'
  }
]

export function getBuiltinSlashCompletionItems(): InputCompletionItem[] {
  return BUILTIN_SLASH_COMMANDS.map((item) => ({ ...item }))
}

export function getCompletionTrigger(text: string, caret: number): CompletionTrigger | null {
  const end = Math.max(0, Math.min(caret, text.length))
  const before = text.slice(0, end)
  const match = before.match(/(^|[\s([{])([/@][^\s]*)$/)
  if (!match) return null
  const token = match[2]
  const start = end - token.length
  if (!token.startsWith('/') && !token.startsWith('@')) return null
  const type = token[0] as '/' | '@'
  return {
    type,
    start,
    end,
    token,
    query: token.slice(1)
  }
}

export function filterCompletionItems(
  items: InputCompletionItem[],
  query: string,
  limit = 12
): InputCompletionItem[] {
  const normalized = normalizeQuery(query)
  const scored = items
    .map((item, index) => ({
      item,
      score: scoreItem(item, normalized),
      index
    }))
    .filter((entry) => entry.score >= 0)
    .sort((left, right) => left.score - right.score || left.index - right.index)
  return scored.slice(0, limit).map((entry) => entry.item)
}

export function applyCompletion(
  text: string,
  caret: number,
  trigger: CompletionTrigger,
  item: InputCompletionItem
): CompletionApplyResult {
  const insertText = normalizeInsertedText(item.insertText, item.kind)
  const nextText = `${text.slice(0, trigger.start)}${insertText}${text.slice(caret)}`
  return {
    text: nextText,
    caret: trigger.start + (item.caretOffset ?? insertText.length)
  }
}

export async function loadSlashCompletionItems(workspace?: string): Promise<InputCompletionItem[]> {
  const [slashCommands, mcpItems, skillItems] = await Promise.all([
    loadCustomSlashCommands(workspace),
    loadMcpPromptItems(),
    loadSkillItems(workspace)
  ])
  return uniqueCompletionItems([
    ...getBuiltinSlashCompletionItems(),
    ...slashCommands,
    ...mcpItems,
    ...skillItems
  ])
}

export async function loadAtCompletionItems(
  context: CompletionAgentContext,
  query: string
): Promise<InputCompletionItem[]> {
  const [agentItems, mcpItems, pathItems] = await Promise.all([
    loadAgentItems(context.workspace),
    loadMcpResourceItems(),
    loadPathItems(context, query)
  ])
  return uniqueCompletionItems([...agentItems, ...mcpItems, ...pathItems])
}

async function loadCustomSlashCommands(workspace?: string): Promise<InputCompletionItem[]> {
  try {
    const { baseUrl, sandboxWorkspace } = await getAgentEndpoint()
    const payload = await callAgentTool(baseUrl, 'slash_command', {
      command: 'list',
      workspace: workspace || undefined,
      sandboxWorkspace
    })
    const commands = Array.isArray(payload?.commands) ? payload.commands : []
    return commands
      .map((command: any) => {
        const name = String(command?.name || '').trim()
        if (!name) return null
        const hint = String(command?.argHint || '').trim()
        return {
          key: `slash:${name}`,
          kind: 'slash' as const,
          title: `/${name}`,
          insertText: `/${name}${hint ? ' ' : ' '}`,
          description: String(command?.description || '').trim() || undefined,
          meta: hint || String(command?.source || '').trim() || undefined,
          icon: 'ri:terminal-box-line'
        }
      })
      .filter(Boolean) as InputCompletionItem[]
  } catch {
    return []
  }
}

async function loadMcpPromptItems(): Promise<InputCompletionItem[]> {
  try {
    const status = await fetchMcpStatus()
    const prompts = Array.isArray(status?.prompts) ? status.prompts : []
    return prompts
      .map((prompt: any) => {
        const server = String(prompt?.server || '').trim()
        const name = String(prompt?.name || '').trim()
        if (!server || !name) return null
        const command = `mcp__${server}__${name}`
        const args = Array.isArray(prompt?.arguments)
          ? prompt.arguments.map((item: any) => item?.name).filter(Boolean).join(' ')
          : ''
        return {
          key: `mcp-prompt:${server}:${name}`,
          kind: 'mcp-prompt' as const,
          title: `/${command}`,
          insertText: `/${command} `,
          description: String(prompt?.description || prompt?.title || '').trim() || undefined,
          meta: args ? `参数：${args}` : `MCP ${server}`,
          icon: 'ri:plug-2-line'
        }
      })
      .filter(Boolean) as InputCompletionItem[]
  } catch {
    return []
  }
}

async function loadSkillItems(workspace?: string): Promise<InputCompletionItem[]> {
  try {
    const skills = await window.api?.agentSkills?.(workspace)
    return (skills || []).map((skill: SkillItem) => ({
      key: `skill:${skill.name}`,
      kind: 'skill',
      title: `/${skill.name}`,
      insertText: `/${skill.name} `,
      description: skill.description || 'Skill 快捷入口',
      meta: `${skill.runAs} · ${skill.scope}`,
      icon: skill.runAs === 'subagent' ? 'ri:robot-2-line' : 'ri:booklet-line'
    }))
  } catch {
    return []
  }
}

async function loadAgentItems(workspace?: string): Promise<InputCompletionItem[]> {
  const cacheKey = getAgentCompletionCacheKey(workspace)
  const cached = agentCompletionCache.get(cacheKey)
  const now = Date.now()
  if (cached && now - cached.loadedAt <= AGENT_COMPLETION_CACHE_TTL_MS) {
    return cloneCompletionItems(cached.items)
  }

  try {
    const result = await window.api?.agentAgents?.(workspace)
    const items = toAgentCompletionItems(result?.agents || [])
    agentCompletionCache.set(cacheKey, {
      items: cloneCompletionItems(items),
      loadedAt: now
    })
    return items
  } catch {
    if (cached && Date.now() - cached.loadedAt <= AGENT_COMPLETION_STALE_TTL_MS) {
      return markAgentCompletionItemsAsStale(cached.items)
    }
    return []
  }
}

export function clearAgentCompletionCache(workspace?: string): void {
  if (typeof workspace === 'string') {
    agentCompletionCache.delete(getAgentCompletionCacheKey(workspace))
    return
  }
  agentCompletionCache.clear()
}

export async function loadAgentCompletionItemsForTest(
  workspace: string | undefined,
  loader: () => Promise<CompletionAgentDefinition[]>,
  now = Date.now()
): Promise<InputCompletionItem[]> {
  const cacheKey = getAgentCompletionCacheKey(workspace)
  const cached = agentCompletionCache.get(cacheKey)
  if (cached && now - cached.loadedAt <= AGENT_COMPLETION_CACHE_TTL_MS) {
    return cloneCompletionItems(cached.items)
  }

  try {
    const items = toAgentCompletionItems(await loader())
    agentCompletionCache.set(cacheKey, {
      items: cloneCompletionItems(items),
      loadedAt: now
    })
    return items
  } catch (error) {
    if (cached && now - cached.loadedAt <= AGENT_COMPLETION_STALE_TTL_MS) {
      return markAgentCompletionItemsAsStale(cached.items)
    }
    throw error
  }
}

function getAgentCompletionCacheKey(workspace?: string): string {
  const normalized = String(workspace || '').trim().replace(/\\/g, '/').replace(/\/+$/, '')
  return normalized || '__default__'
}

function cloneCompletionItems(items: InputCompletionItem[]): InputCompletionItem[] {
  return items.map((item) => ({ ...item }))
}

function markAgentCompletionItemsAsStale(items: InputCompletionItem[]): InputCompletionItem[] {
  return items.map((item) => ({
    ...item,
    meta: appendMetaLabel(item.meta, '离线缓存')
  }))
}

export function toAgentCompletionItems(
  agents: CompletionAgentDefinition[]
): InputCompletionItem[] {
  return (agents || [])
    .filter((agent) => agent?.name)
    .filter((agent) => (agent.mode || 'subagent') === 'subagent')
    .filter((agent) => agent.enabled !== false && agent.hidden !== true)
    .map((agent) => {
      const { insertText, caretOffset } = buildAgentTaskInsert(agent.name)
      return {
        key: `agent:${agent.name}`,
        kind: 'agent' as const,
        title: `@${agent.name}`,
        insertText,
        caretOffset,
        description: agent.description || agent.title || '显式委派给子 Agent',
        meta: buildAgentCompletionMeta(agent),
        icon: 'ri:robot-2-line'
      }
    })
}

export function buildAgentCompletionMeta(agent: CompletionAgentDefinition): string {
  const parts = [
    formatAgentScopeLabel(agent.scope),
    ...normalizeAgentTags(agent.tags)
  ].filter(Boolean)
  return parts.join(' · ') || '子 Agent'
}

function formatAgentScopeLabel(scope?: string): string {
  const normalized = String(scope || '').trim().toLowerCase()
  if (normalized === 'builtin') return '内置'
  if (normalized === 'user') return '用户'
  if (normalized === 'workspace' || normalized === 'project') return '项目'
  if (normalized) return normalized
  return '子 Agent'
}

function normalizeAgentTags(tags?: string[]): string[] {
  return Array.from(
    new Set((tags || []).map((tag) => String(tag || '').trim()).filter(Boolean))
  ).sort((left, right) => left.localeCompare(right))
}

function appendMetaLabel(meta: string | undefined, label: string): string {
  const parts = String(meta || '')
    .split(' · ')
    .map((part) => part.trim())
    .filter(Boolean)
  if (!parts.includes(label)) parts.push(label)
  return parts.join(' · ') || label
}

export function buildAgentTaskInsert(agentName: string): { insertText: string; caretOffset: number } {
  const rawAgentName = String(agentName || '')
  const displayAgentName = rawAgentName.replace(/[\r\n]+/g, ' ')
  const promptPlaceholder = '请在这里填写要委派给子 Agent 的任务说明'
  const insertText = [
    `请调用 task 工具委派给 @${displayAgentName} 子 Agent：`,
    '',
    '```json',
    JSON.stringify(
      {
        subagent_type: rawAgentName,
        prompt: promptPlaceholder
      },
      null,
      2
    ),
    '```'
  ].join('\n')
  const placeholderIndex = insertText.indexOf(promptPlaceholder)
  return {
    insertText,
    caretOffset: placeholderIndex >= 0 ? placeholderIndex : insertText.length
  }
}

async function loadMcpResourceItems(): Promise<InputCompletionItem[]> {
  try {
    const status = await fetchMcpStatus()
    const resources = Array.isArray(status?.resources) ? status.resources : []
    return resources
      .map((resource: any) => {
        const server = String(resource?.server || '').trim()
        const uri = String(resource?.uri || '').trim()
        if (!server || !uri) return null
        return {
          key: `mcp-resource:${server}:${uri}`,
          kind: 'mcp-resource' as const,
          title: `@${server}:${uri}`,
          insertText: `@${server}:${uri} `,
          description: String(resource?.description || resource?.title || resource?.name || '').trim() || undefined,
          meta: resource?.mimeType ? String(resource.mimeType) : `MCP ${server}`,
          icon: 'ri:database-2-line'
        }
      })
      .filter(Boolean) as InputCompletionItem[]
  } catch {
    return []
  }
}

async function loadPathItems(
  context: CompletionAgentContext,
  query: string
): Promise<InputCompletionItem[]> {
  try {
    const { baseUrl, sandboxWorkspace } = await getAgentEndpoint()
    const parsed = parsePathQuery(query)
    const payload = await callAgentTool(baseUrl, 'ls', {
      path: parsed.dir || '.',
      depth: 1,
      limit: 80,
      workspace: context.workspace || undefined,
      sandboxWorkspace: context.sandboxWorkspace || sandboxWorkspace
    })
    const entries = Array.isArray(payload?.entries) ? payload.entries : []
    return entries
      .filter((entry: any) => {
        const name = getPathName(String(entry?.path || ''))
        return !parsed.basename || name.toLowerCase().includes(parsed.basename.toLowerCase())
      })
      .map((entry: any) => {
        const rawPath = String(entry?.path || '').replace(/\\/g, '/')
        const isDir = Boolean(entry?.isDirectory) || entry?.type === 'directory' || rawPath.endsWith('/')
        const path = isDir && !rawPath.endsWith('/') ? `${rawPath}/` : rawPath
        const insert = isDir ? `@${path}` : `@${path} `
        return {
          key: `path:${path}`,
          kind: isDir ? ('dir' as const) : ('file' as const),
          title: `@${path}`,
          insertText: insert,
          description: isDir ? '工作区目录' : '工作区文件',
          meta: formatPathMeta(entry),
          icon: isDir ? 'ri:folder-3-line' : 'ri:file-text-line'
        }
      })
  } catch {
    return []
  }
}

async function getAgentEndpoint(): Promise<{ baseUrl: string; sandboxWorkspace?: string }> {
  const started = await window.api?.agentStart?.()
  if (!started?.success || !started.url) {
    throw new Error(started?.lastError || '本地 Agent 未启动')
  }
  const health = await window.api?.agentHealth?.().catch(() => undefined)
  return {
    baseUrl: started.url,
    sandboxWorkspace: health?.workspaceDir || started.workspaceDir
  }
}

async function fetchMcpStatus(): Promise<Record<string, any>> {
  const { baseUrl } = await getAgentEndpoint()
  const res = await fetch(`${baseUrl}/mcp`)
  const body = await res.json()
  if (!res.ok || body.code !== 200) throw new Error(body.msg || 'MCP 状态读取失败')
  return body.data || {}
}

async function callAgentTool(
  baseUrl: string,
  toolName: string,
  args: Record<string, unknown>
): Promise<Record<string, any>> {
  const res = await fetch(`${baseUrl}/tools/${encodeURIComponent(toolName)}/call`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(args)
  })
  const body = await res.json()
  if (!res.ok || body.code !== 200) throw new Error(body.msg || '工具调用失败')
  return body.data || {}
}

function parsePathQuery(query: string): { dir: string; basename: string } {
  const normalized = query.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!normalized || normalized.endsWith('/')) {
    return {
      dir: normalized || '.',
      basename: ''
    }
  }
  const index = normalized.lastIndexOf('/')
  if (index < 0) {
    return {
      dir: '.',
      basename: normalized
    }
  }
  return {
    dir: normalized.slice(0, index + 1) || '.',
    basename: normalized.slice(index + 1)
  }
}

function getPathName(path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/\/$/, '')
  return normalized.split('/').filter(Boolean).pop() || normalized
}

function formatPathMeta(entry: Record<string, any>): string {
  if (entry.isDirectory || entry.type === 'directory') return '目录'
  const size = Number(entry.size ?? entry.bytes)
  if (!Number.isFinite(size) || size <= 0) return '文件'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function normalizeInsertedText(value: string, kind: InputCompletionKind): string {
  if (kind === 'dir') return value
  return value.endsWith(' ') ? value : `${value} `
}

function normalizeQuery(value: string): string {
  return String(value || '').trim().toLowerCase().replace(/^[/@]/, '')
}

function scoreItem(item: InputCompletionItem, query: string): number {
  if (!query) return 0
  const values = [item.title, item.insertText, item.description, item.meta]
    .map((value) => normalizeQuery(value || ''))
    .filter(Boolean)
  if (values.some((value) => value === query)) return 0
  if (values.some((value) => value.startsWith(query))) return 1
  if (values.some((value) => value.includes(query))) return 2
  return -1
}

function uniqueCompletionItems(items: InputCompletionItem[]): InputCompletionItem[] {
  const seen = new Set<string>()
  const out: InputCompletionItem[] = []
  for (const item of items) {
    const key = item.key || `${item.kind}:${item.insertText}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}
