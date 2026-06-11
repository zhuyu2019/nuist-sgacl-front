import { ChildProcessWithoutNullStreams, spawn } from 'child_process'
import { app } from 'electron'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'fs'
import { dirname, join, resolve } from 'path'
import { safeStorage } from 'electron'

interface AgentStatus {
  running: boolean
  pid?: number
  host: string
  port: number
  url: string
  dataDir: string
  workspaceDir: string
  entry?: string
  version?: string
  buildTime?: string
  buildHash?: string
  startedAt?: string
  buildStale?: boolean
  sourceMtimeMs?: number
  distMtimeMs?: number
  lastError?: string
}

interface AgentStartResult extends AgentStatus {
  success: boolean
}

interface AgentProviderInfo {
  name: string
  configured: boolean
  model?: string
  baseUrl?: string
  contextLength?: number
  saved?: boolean
  maskedApiKey?: string
}

interface AgentProviderConfig {
  name: string
  apiKey?: string
  baseUrl?: string
  model?: string
  contextLength?: number
}

interface AgentProviderBalanceItem {
  currency: string
  totalBalance: string
  grantedBalance: string
  toppedUpBalance: string
}

interface AgentProviderBalanceInfo {
  providerName: string
  configured: boolean
  supported: boolean
  isAvailable?: boolean
  balances: AgentProviderBalanceItem[]
  checkedAt?: string
  error?: string
}

interface LocalProviderItem {
  id: string
  name: string
  displayName?: string
  apiBaseUrl?: string
  isActive: number
  createdAt: string
  updatedAt: string
}

interface LocalApiKeyItem {
  id: string
  providerId: string
  apiKey: string
  displayName?: string
  model?: string
  supportImage: number
  supportVideo: number
  supportDocument: number
  enableThinking: number
  contextLength: number
  isDefault: number
  createdAt: string
  updatedAt: string
}

interface LocalAgentCredentialStore {
  version: 2
  providers: LocalProviderItem[]
  apiKeys: LocalApiKeyItem[]
}

type LocalProviderCreate = {
  name: string
  displayName?: string
  apiBaseUrl?: string
  isActive?: number
}

type LocalProviderUpdate = Partial<LocalProviderCreate>

type LocalApiKeyCreate = {
  providerId: string
  apiKey: string
  displayName?: string
  model?: string
  supportImage?: number
  supportVideo?: number
  supportDocument?: number
  enableThinking?: number
  contextLength?: number
  isDefault?: number
}

type LocalApiKeyUpdate = Partial<LocalApiKeyCreate>

type LocalApiKeySearchParams = {
  providerId?: string
  model?: string
  isDefault?: number
  current?: number
  size?: number
}

type LocalApiKeyPublicItem = Omit<LocalApiKeyItem, 'apiKey'> & {
  providerName?: string
  maskedApiKey?: string
}

const DEFAULT_CONTEXT_LENGTH = 4096
const DEEPSEEK_V4_CONTEXT_LENGTH = 1_000_000

function inferModelContextLength(
  contextLength: number | undefined,
  model?: string,
  providerName?: string,
  baseUrl?: string
): number {
  const saved = Number(contextLength) || 0
  const normalizedModel = String(model || '').toLowerCase()
  const normalizedProvider = String(providerName || '').toLowerCase()
  const normalizedBaseUrl = String(baseUrl || '').toLowerCase()
  const isDeepSeek =
    normalizedProvider.includes('deepseek') || normalizedBaseUrl.includes('deepseek.com')
  if (isDeepSeek && /^deepseek-v4(?:-|$)/.test(normalizedModel)) {
    return Math.max(saved, DEEPSEEK_V4_CONTEXT_LENGTH)
  }
  return saved || DEFAULT_CONTEXT_LENGTH
}

type AgentToolItem = {
  name: string
  label: string
  icon: string
  category: string
  needs_network: boolean
  is_agent: boolean
  permission?: string
  risk?: string
}

type AgentSkillItem = {
  name: string
  description: string
  runAs: 'inline' | 'subagent'
  allowedTools: string[]
  scope: string
  path: string
  updatedAt?: string
  bodyBytes?: number
  bodyLines?: number
  frontmatterKeys?: string[]
  issues?: Array<{
    code: string
    severity: 'warning' | 'error'
    message: string
    paths?: string[]
  }>
}

type AgentSkillDocument = AgentSkillItem & {
  body: string
  frontmatter: Record<string, string>
}

type AgentDefinitionIssue = {
  code: string
  severity: 'warning' | 'error'
  message: string
  path?: string
}

type AgentDefinitionItem = {
  name: string
  title: string
  description: string
  mode: 'primary' | 'subagent'
  systemPrompt?: string
  model?: string
  tags?: string[]
  tools?: string[]
  disallowedTools?: string[]
  permission?: Record<string, string>
  memory?: {
    read?: boolean
    write?: boolean
    scopes?: Array<'user' | 'project' | 'local' | 'saved'>
  }
  budget?: {
    mode?: 'warn' | 'stop'
    maxTokens?: number
    maxCost?: number
    currency?: string
  }
  timeoutMs?: number
  maxSteps?: number
  runInBackgroundDefault?: boolean
  resultPolicy?: 'summary_only' | 'full_transcript' | 'artifacts_only'
  enabled: boolean
  hidden: boolean
  scope?: 'builtin' | 'workspace' | 'project' | 'user'
  path?: string
  issues?: AgentDefinitionIssue[]
}

type AgentDefinitionListResult = {
  agents: AgentDefinitionItem[]
  workspace?: string
  dataDir?: string
}

type AgentDefinitionExportResult = {
  name: string
  format: 'json' | 'md'
  filename: string
  contentType: string
  content: string
}

type AgentTaskJobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

type AgentTaskJobItem = {
  type: 'task'
  jobId: string
  id: string
  taskId: string
  sessionId: string
  parentSessionId?: string
  agentType?: string
  description?: string
  promptPreview: string
  promptTruncated: boolean
  tools?: string[]
  model?: string
  contextMode?: 'isolated' | 'summary'
  effectiveModel?: string
  effectiveTools?: string[]
  usageTotals?: Record<string, number>
  status: AgentTaskJobStatus
  ok: boolean
  answer?: string
  result?: string
  error?: string
  cancelReason?: string
  durationMs: number
  startedAt: string
  updatedAt: string
  endedAt?: string
  summary: string
}

type AgentTaskJobListResult = {
  jobs: AgentTaskJobItem[]
  count: number
  status?: AgentTaskJobStatus
}

type AgentTaskJobActionResult = {
  cancelled?: boolean
  done?: boolean
  timeoutMs?: number
  sessionSynced?: boolean
  job: AgentTaskJobItem
}

type AgentConversationStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

type AgentConversationInfo = {
  id: string
  name?: string
  kind?: 'conversation' | 'subagent'
  parentId?: string
  taskId?: string
  agentType?: string
  model?: string
  tools?: string[]
  status?: AgentConversationStatus
  result?: string
  error?: string
  createdAt: string
  updatedAt: string
  turns: number
  preview: string
}

type AgentConversationMessage = {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  name?: string
  toolCallId?: string
  tool_call_id?: string
  metadata?: Record<string, unknown>
}

type AgentDoctorReport = {
  summary?: { status: 'ok' | 'warning' | 'error'; ok: number; warning: number; error: number }
  checks?: Array<{ id: string; status: 'ok' | 'warning' | 'error'; title: string; message: string; action?: string }>
  agents?: {
    total: number
    builtin: number
    user: number
    workspace: number
    hidden: number
    disabled: number
    warnings: number
    errors: number
    diagnostics: number
    invalidTools: number
  }
}

interface AgentMemoryDoc {
  id: string
  path: string
  scope: 'user' | 'project' | 'local'
  body: string
  exists?: boolean
  defaultTarget?: boolean
}

interface AgentMemoryOverview {
  cwd: string
  storeDir: string
  docs: AgentMemoryDoc[]
  saved: Array<{
    name?: string
    description: string
    type?: string
    body: string
  }>
  index: string
}

export class AgentServiceManager {
  private child: ChildProcessWithoutNullStreams | null = null
  private startPromise: Promise<AgentStartResult> | null = null
  private lastError = ''
  private readonly host = process.env.NUIST_AGENT_HOST || '127.0.0.1'
  private readonly port = Number(process.env.NUIST_AGENT_PORT || 41870)
  private readonly dataDir = join(app.getPath('userData'), 'agent')
  private readonly workspaceDir = join(this.dataDir, 'workspace')
  private readonly providerConfigPath = join(this.dataDir, 'provider.enc')
  private readonly credentialStorePath = join(this.dataDir, 'credentials.enc')
  private agentEntry = ''
  private healthMeta: Partial<AgentStatus> = {}

  get url(): string {
    return `http://${this.host}:${this.port}`
  }

  getStatus(): AgentStatus {
    const buildState = this.getBuildState()
    return {
      running: this.child !== null && !this.child.killed,
      pid: this.child?.pid,
      host: this.host,
      port: this.port,
      url: this.url,
      dataDir: this.dataDir,
      workspaceDir: this.workspaceDir,
      entry: this.agentEntry || buildState.entry,
      ...this.healthMeta,
      buildStale: buildState.buildStale,
      sourceMtimeMs: buildState.sourceMtimeMs,
      distMtimeMs: buildState.distMtimeMs,
      lastError: this.lastError || undefined
    }
  }

  async start(): Promise<AgentStartResult> {
    if (this.startPromise) {
      return await this.startPromise
    }
    this.startPromise = this.startInternal().finally(() => {
      this.startPromise = null
    })
    return await this.startPromise
  }

  private async startInternal(): Promise<AgentStartResult> {
    const current = await this.health()
    if (current.healthy) {
      return { ...this.getStatus(), success: true }
    }

    if (this.child && !this.child.killed) {
      const healthy = await this.waitForHealth()
      if (healthy) {
        return { ...this.getStatus(), success: true }
      }
      this.lastError = this.lastError || 'Agent 服务进程存在，但健康检查未通过，已尝试重启'
      this.stop()
      await new Promise((resolve) => setTimeout(resolve, 250))
    }

    mkdirSync(this.dataDir, { recursive: true })
    mkdirSync(this.workspaceDir, { recursive: true })

    const agentEntry = this.resolveAgentEntry()
    if (!agentEntry) {
      this.lastError = '未找到 nuist-sgacl-agent 服务入口，请先构建或检查目录'
      return { ...this.getStatus(), success: false }
    }
    this.agentEntry = agentEntry

    const command = process.env.NUIST_AGENT_NODE_PATH || 'node'
    const child = spawn(command, [agentEntry], {
      env: this.createAgentEnv(),
      windowsHide: true
    })
    this.child = child

    child.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf-8').trim()
      if (text) {
        console.log(`[agent] ${text}`)
      }
    })

    child.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf-8').trim()
      if (text) {
        this.lastError = text
        console.error(`[agent] ${text}`)
      }
    })

    child.on('error', (error) => {
      this.lastError = error instanceof Error ? error.message : String(error)
      if (this.child === child) {
        this.child = null
      }
    })

    child.on('exit', (code, signal) => {
      if (code !== 0 && signal !== 'SIGTERM') {
        this.lastError = `Agent 服务退出：code=${code ?? 'null'}, signal=${signal ?? 'null'}`
      }
      if (this.child === child) {
        this.child = null
      }
    })

    const healthy = await this.waitForHealth()
    return { ...this.getStatus(), success: healthy }
  }

  stop(): AgentStatus {
    if (this.child && !this.child.killed) {
      this.child.kill()
    }
    this.child = null
    this.healthMeta = {}
    return this.getStatus()
  }

  async restart(): Promise<AgentStartResult> {
    this.stop()
    await new Promise((resolve) => setTimeout(resolve, 250))
    return await this.start()
  }

  async health(): Promise<AgentStatus & { healthy: boolean }> {
    try {
      const response = await fetch(`${this.url}/health`)
      const payload = response.ok
        ? ((await response.json().catch(() => null)) as {
            data?: {
              version?: string
              buildTime?: string
              buildHash?: string
              startedAt?: string
            }
          } | null)
        : null
      this.healthMeta = {
        version: payload?.data?.version,
        buildTime: payload?.data?.buildTime,
        buildHash: payload?.data?.buildHash,
        startedAt: payload?.data?.startedAt
      }
      if (response.ok) {
        this.lastError = ''
      }
      return { ...this.getStatus(), healthy: response.ok }
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return { ...this.getStatus(), healthy: false }
    }
  }

  async provider(): Promise<AgentProviderInfo | null> {
    const saved = this.getDefaultProviderConfig()
    try {
      const response = await fetch(`${this.url}/providers`)
      if (!response.ok) return saved ? this.toProviderInfo(saved) : null
      const payload = (await response.json()) as { data?: AgentProviderInfo }
      return {
        name: payload.data?.name || saved?.name || 'deepseek',
        configured: payload.data?.configured ?? Boolean(saved?.apiKey),
        model: payload.data?.model || saved?.model,
        baseUrl: payload.data?.baseUrl || saved?.baseUrl,
        contextLength: payload.data?.contextLength || saved?.contextLength,
        saved: Boolean(saved),
        maskedApiKey: saved?.apiKey ? this.maskApiKey(saved.apiKey) : undefined
      }
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return saved ? this.toProviderInfo(saved) : null
    }
  }

  async providerBalance(): Promise<AgentProviderBalanceInfo> {
    const config = this.getDefaultProviderConfig()
    if (!config?.apiKey) {
      return {
        providerName: config?.name || '',
        configured: false,
        supported: false,
        balances: [],
        error: '未配置默认 API Key'
      }
    }

    const providerName = config.name || 'deepseek'
    if (!this.isDeepSeekProvider(providerName, config.baseUrl)) {
      return {
        providerName,
        configured: true,
        supported: false,
        balances: [],
        error: '当前供应商未提供余额查询接口'
      }
    }

    const baseUrl = this.normalizeDeepSeekBaseUrl(config.baseUrl)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)
    try {
      const response = await fetch(`${baseUrl}/user/balance`, {
        method: 'GET',
        headers: {
          authorization: `Bearer ${config.apiKey}`
        },
        signal: controller.signal
      })
      const payload = (await response.json().catch(() => null)) as {
        is_available?: boolean
        balance_infos?: Array<{
          currency?: string
          total_balance?: string
          granted_balance?: string
          topped_up_balance?: string
        }>
        error?: { message?: string }
        message?: string
      } | null

      if (!response.ok) {
        return {
          providerName,
          configured: true,
          supported: true,
          balances: [],
          checkedAt: new Date().toISOString(),
          error: payload?.error?.message || payload?.message || `余额查询失败：${response.status}`
        }
      }

      return {
        providerName,
        configured: true,
        supported: true,
        isAvailable: Boolean(payload?.is_available),
        balances: (payload?.balance_infos || []).map((item) => ({
          currency: String(item.currency || ''),
          totalBalance: String(item.total_balance || '0'),
          grantedBalance: String(item.granted_balance || '0'),
          toppedUpBalance: String(item.topped_up_balance || '0')
        })),
        checkedAt: new Date().toISOString()
      }
    } catch (error) {
      return {
        providerName,
        configured: true,
        supported: true,
        balances: [],
        checkedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error)
      }
    } finally {
      clearTimeout(timeout)
    }
  }

  async configure(config: AgentProviderConfig): Promise<AgentProviderInfo | null> {
    const current = this.getDefaultProviderConfig()
    const apiKey = config.apiKey?.trim() || current?.apiKey || ''
    if (!apiKey) {
      this.lastError = 'API Key 不能为空'
      return null
    }

    const provider = this.upsertProviderFromConfig(config)
    this.upsertDefaultApiKey(provider.id, {
      providerId: provider.id,
      apiKey,
      model: config.model || 'deepseek-chat',
      displayName: config.model || 'deepseek-chat',
      isDefault: 1
    })

    return await this.applySavedProviderConfig()
  }

  clearProviderConfig(): boolean {
    try {
      if (existsSync(this.providerConfigPath)) {
        unlinkSync(this.providerConfigPath)
      }
      return true
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return false
    }
  }

  listProviders(): { records: LocalProviderItem[]; total: number } {
    const store = this.loadCredentialStore()
    return { records: store.providers, total: store.providers.length }
  }

  createProvider(payload: LocalProviderCreate): LocalProviderItem {
    const store = this.loadCredentialStore()
    const now = new Date().toISOString()
    const provider: LocalProviderItem = {
      id: this.createId('provider'),
      name: payload.name.trim(),
      displayName: payload.displayName || payload.name.trim(),
      apiBaseUrl: payload.apiBaseUrl || '',
      isActive: payload.isActive ?? 1,
      createdAt: now,
      updatedAt: now
    }
    store.providers.push(provider)
    this.saveCredentialStore(store)
    return provider
  }

  updateProvider(providerId: string, payload: LocalProviderUpdate): LocalProviderItem | null {
    const store = this.loadCredentialStore()
    const provider = store.providers.find((item) => item.id === providerId)
    if (!provider) return null
    if (payload.name !== undefined) provider.name = payload.name
    if (payload.displayName !== undefined) provider.displayName = payload.displayName
    if (payload.apiBaseUrl !== undefined) provider.apiBaseUrl = payload.apiBaseUrl
    if (payload.isActive !== undefined) provider.isActive = payload.isActive
    provider.updatedAt = new Date().toISOString()
    this.saveCredentialStore(store)
    return provider
  }

  deleteProvider(providerId: string): boolean {
    const store = this.loadCredentialStore()
    const before = store.providers.length
    store.providers = store.providers.filter((item) => item.id !== providerId)
    store.apiKeys = store.apiKeys.filter((item) => item.providerId !== providerId)
    this.saveCredentialStore(store)
    return store.providers.length !== before
  }

  listApiKeys(params: LocalApiKeySearchParams = {}): {
    records: LocalApiKeyPublicItem[]
    total: number
  } {
    const store = this.loadCredentialStore()
    let records = store.apiKeys
    if (params.providerId) {
      records = records.filter((item) => item.providerId === params.providerId)
    }
    if (params.model) {
      records = records.filter((item) => String(item.model || '').includes(String(params.model)))
    }
    if (params.isDefault !== undefined) {
      records = records.filter((item) => item.isDefault === Number(params.isDefault))
    }
    const total = records.length
    const current = Math.max(1, Number(params.current || 1))
    const size = Math.max(1, Number(params.size || 100))
    const pageRecords = records.slice((current - 1) * size, current * size)
    return {
      records: pageRecords.map((item) => this.toPublicApiKey(item, store.providers)),
      total
    }
  }

  createApiKey(payload: LocalApiKeyCreate): LocalApiKeyPublicItem {
    const store = this.loadCredentialStore()
    const now = new Date().toISOString()
    const provider = store.providers.find((item) => item.id === payload.providerId)
    const key: LocalApiKeyItem = {
      id: this.createId('key'),
      providerId: payload.providerId,
      apiKey: payload.apiKey.trim(),
      displayName: payload.displayName || payload.model || '',
      model: payload.model || '',
      supportImage: payload.supportImage ?? 0,
      supportVideo: payload.supportVideo ?? 0,
      supportDocument: payload.supportDocument ?? 0,
      enableThinking: payload.enableThinking ?? 0,
      contextLength:
        payload.contextLength ??
        inferModelContextLength(undefined, payload.model, provider?.name, provider?.apiBaseUrl),
      isDefault: payload.isDefault ?? 0,
      createdAt: now,
      updatedAt: now
    }
    if (key.isDefault === 1) {
      store.apiKeys.forEach((item) => (item.isDefault = 0))
    }
    store.apiKeys.push(key)
    if (!store.apiKeys.some((item) => item.isDefault === 1)) {
      key.isDefault = 1
    }
    this.saveCredentialStore(store)
    return this.toPublicApiKey(key, store.providers)
  }

  updateApiKey(keyId: string, payload: LocalApiKeyUpdate): LocalApiKeyPublicItem | null {
    const store = this.loadCredentialStore()
    const key = store.apiKeys.find((item) => item.id === keyId)
    if (!key) return null
    const nextProviderId = payload.providerId ?? key.providerId
    const nextProvider = store.providers.find((item) => item.id === nextProviderId)
    if (payload.providerId !== undefined) key.providerId = payload.providerId
    if (payload.apiKey !== undefined && payload.apiKey.trim()) key.apiKey = payload.apiKey.trim()
    if (payload.displayName !== undefined) key.displayName = payload.displayName
    if (payload.model !== undefined) key.model = payload.model
    if (payload.supportImage !== undefined) key.supportImage = payload.supportImage
    if (payload.supportVideo !== undefined) key.supportVideo = payload.supportVideo
    if (payload.supportDocument !== undefined) key.supportDocument = payload.supportDocument
    if (payload.enableThinking !== undefined) key.enableThinking = payload.enableThinking
    if (payload.contextLength !== undefined) {
      key.contextLength = inferModelContextLength(
        payload.contextLength,
        payload.model ?? key.model,
        nextProvider?.name,
        nextProvider?.apiBaseUrl
      )
    }
    if (payload.isDefault !== undefined) key.isDefault = payload.isDefault
    if (key.isDefault === 1) {
      store.apiKeys.forEach((item) => {
        if (item.id !== key.id) item.isDefault = 0
      })
    }
    key.updatedAt = new Date().toISOString()
    this.saveCredentialStore(store)
    return this.toPublicApiKey(key, store.providers)
  }

  deleteApiKey(keyId: string): boolean {
    const store = this.loadCredentialStore()
    const deleted = store.apiKeys.find((item) => item.id === keyId)
    store.apiKeys = store.apiKeys.filter((item) => item.id !== keyId)
    if (deleted?.isDefault === 1 && store.apiKeys.length > 0) {
      store.apiKeys[0].isDefault = 1
    }
    this.saveCredentialStore(store)
    return Boolean(deleted)
  }

  setDefaultApiKey(keyId: string): boolean {
    const store = this.loadCredentialStore()
    const target = store.apiKeys.find((item) => item.id === keyId)
    if (!target) return false
    store.apiKeys.forEach((item) => (item.isDefault = item.id === keyId ? 1 : 0))
    this.saveCredentialStore(store)
    return true
  }

  async configureSavedProvider(): Promise<AgentProviderInfo | null> {
    const started = await this.start()
    if (!started.success) {
      return null
    }
    return await this.applySavedProviderConfig()
  }

  async tools(): Promise<AgentToolItem[]> {
    const started = await this.start()
    if (!started.success) {
      return []
    }
    try {
      const response = await fetch(`${this.url}/tools`)
      if (!response.ok) return []
      const payload = (await response.json()) as { data?: unknown[] }
      return (payload.data || []).map((tool) => this.toToolItem(tool as Record<string, unknown>))
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return []
    }
  }

  async skills(workspace?: string): Promise<AgentSkillItem[]> {
    return (await this.fetchAgentJson<AgentSkillItem[]>(`/skills${this.toWorkspaceQuery(workspace)}`)) || []
  }

  async skill(name: string, workspace?: string): Promise<AgentSkillDocument | null> {
    const skillName = String(name || '').trim()
    if (!skillName) return null
    return await this.fetchAgentJson<AgentSkillDocument>(
      `/skills/${encodeURIComponent(skillName)}${this.toWorkspaceQuery(workspace)}`
    )
  }

  async agents(workspace?: string): Promise<AgentDefinitionListResult> {
    return (
      (await this.fetchAgentJson<AgentDefinitionListResult>(
        `/agents${this.toWorkspaceQuery(workspace, { includeHidden: '1' })}`
      )) || { agents: [] }
    )
  }

  async agent(name: string, workspace?: string): Promise<AgentDefinitionItem | null> {
    const agentName = String(name || '').trim()
    if (!agentName) return null
    return await this.fetchAgentJson<AgentDefinitionItem>(
      `/agents/${encodeURIComponent(agentName)}${this.toWorkspaceQuery(workspace, { includeHidden: '1' })}`
    )
  }

  async saveAgent(payload: Partial<AgentDefinitionItem>): Promise<AgentDefinitionItem | null> {
    return await this.fetchAgentJson<AgentDefinitionItem>('/agents', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    })
  }

  async deleteAgent(name: string): Promise<boolean> {
    const result = await this.fetchAgentJson<{ removed?: boolean }>(
      `/agents/${encodeURIComponent(String(name || '').trim())}`,
      { method: 'DELETE' }
    )
    return result?.removed === true
  }

  async exportAgent(
    name: string,
    format: 'json' | 'md'
  ): Promise<AgentDefinitionExportResult | null> {
    return await this.fetchAgentJson<AgentDefinitionExportResult>(
      `/agents/${encodeURIComponent(String(name || '').trim())}/export?format=${format}`
    )
  }

  async doctor(): Promise<AgentDoctorReport | null> {
    return await this.fetchAgentJson<AgentDoctorReport>('/doctor')
  }

  async taskJobs(status?: string): Promise<AgentTaskJobListResult> {
    const normalizedStatus = this.normalizeTaskJobStatus(status)
    const query = normalizedStatus ? `?status=${encodeURIComponent(normalizedStatus)}` : ''
    return (await this.fetchAgentJson<AgentTaskJobListResult>(`/task-jobs${query}`)) || { jobs: [], count: 0 }
  }

  async taskJob(jobId: string): Promise<AgentTaskJobItem | null> {
    const id = String(jobId || '').trim()
    if (!id) return null
    return await this.fetchAgentJson<AgentTaskJobItem>(`/task-jobs/${encodeURIComponent(id)}`)
  }

  async cancelTaskJob(jobId: string, reason?: string): Promise<AgentTaskJobActionResult | null> {
    const id = String(jobId || '').trim()
    if (!id) return null
    return await this.fetchAgentJson<AgentTaskJobActionResult>(
      `/task-jobs/${encodeURIComponent(id)}/cancel`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: reason || '用户通过桌面端任务面板取消' })
      }
    )
  }

  async waitTaskJob(jobId: string, timeoutMs = 1000): Promise<AgentTaskJobActionResult | null> {
    const id = String(jobId || '').trim()
    if (!id) return null
    return await this.fetchAgentJson<AgentTaskJobActionResult>(
      `/task-jobs/${encodeURIComponent(id)}/wait`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ timeout_ms: timeoutMs })
      }
    )
  }

  async conversations(): Promise<AgentConversationInfo[]> {
    return (await this.fetchAgentJson<AgentConversationInfo[]>('/conversations')) || []
  }

  async conversationHistory(conversationId: string): Promise<AgentConversationMessage[]> {
    const id = String(conversationId || '').trim()
    if (!id) return []
    return await this.fetchAgentJsonStrict<AgentConversationMessage[]>(
      `/conversations/${encodeURIComponent(id)}/history`
    )
  }

  private normalizeTaskJobStatus(status?: string): AgentTaskJobStatus | undefined {
    const value = String(status || '').trim()
    if (
      value === 'pending' ||
      value === 'running' ||
      value === 'completed' ||
      value === 'failed' ||
      value === 'cancelled'
    ) {
      return value
    }
    return undefined
  }

  async memoryList(workspace?: string): Promise<AgentMemoryOverview | null> {
    return await this.fetchAgentJson<AgentMemoryOverview>(
      `/memory${this.toWorkspaceQuery(workspace)}`
    )
  }

  async memoryRead(docId: string, workspace?: string): Promise<AgentMemoryDoc | null> {
    return await this.fetchAgentJson<AgentMemoryDoc>(
      `/memory/docs/${encodeURIComponent(docId)}${this.toWorkspaceQuery(workspace)}`
    )
  }

  async memoryWrite(
    docId: string,
    body: string,
    workspace?: string
  ): Promise<AgentMemoryDoc | null> {
    return await this.fetchAgentJson<AgentMemoryDoc>(
      `/memory/docs/${encodeURIComponent(docId)}${this.toWorkspaceQuery(workspace)}`,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ body })
      }
    )
  }

  async memoryQuickAdd(payload: {
    note: string
    docId?: string
    workspace?: string
  }): Promise<AgentMemoryDoc | null> {
    return await this.fetchAgentJson<AgentMemoryDoc>('/memory/quick-add', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    })
  }

  private async fetchAgentJson<T>(path: string, init?: RequestInit): Promise<T | null> {
    const started = await this.start()
    if (!started.success) return null
    try {
      const response = await fetch(`${this.url}${path}`, init)
      const payload = (await response.json().catch(() => null)) as {
        code?: number
        msg?: string
        data?: T
      } | null
      if (!response.ok || payload?.code !== 200) {
        this.lastError = payload?.msg || `Agent 请求失败：${response.status}`
        return null
      }
      return payload.data ?? null
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return null
    }
  }

  private async fetchAgentJsonStrict<T>(path: string, init?: RequestInit): Promise<T> {
    const started = await this.start()
    if (!started.success) {
      throw new Error(this.lastError || 'Agent 服务未启动')
    }
    try {
      const response = await fetch(`${this.url}${path}`, init)
      const payload = (await response.json().catch(() => null)) as {
        code?: number
        msg?: string
        data?: T
      } | null
      if (!response.ok || payload?.code !== 200) {
        throw new Error(payload?.msg || `Agent 请求失败：${response.status}`)
      }
      return payload.data as T
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      throw error
    }
  }

  private toWorkspaceQuery(workspace?: string, extra?: Record<string, string>): string {
    const params = new URLSearchParams(extra || {})
    const value = String(workspace || '').trim()
    if (value) params.set('workspace', value)
    const text = params.toString()
    return text ? `?${text}` : ''
  }

  private resolveAgentEntry(): string | null {
    const candidates = this.getAgentEntryCandidates()
    return candidates.find((candidate) => existsSync(candidate)) ?? null
  }

  private resolveSkillRoots(): string[] {
    const root = resolve(app.getAppPath(), '..')
    const candidates = [
      resolve(root, '.agents', 'skills'),
      resolve(root, '..', '.agents', 'skills'),
      resolve(process.cwd(), '.agents', 'skills'),
      resolve(process.cwd(), '..', '.agents', 'skills')
    ]
    return Array.from(new Set(candidates)).filter((item) => existsSync(item))
  }

  private getAgentEntryCandidates(): string[] {
    const root = resolve(app.getAppPath(), '..')
    return [
      resolve(root, 'nuist-sgacl-agent', 'dist', 'main.js'),
      resolve(root, '..', 'nuist-sgacl-agent', 'dist', 'main.js'),
      resolve(process.cwd(), '..', 'nuist-sgacl-agent', 'dist', 'main.js'),
      resolve(process.cwd(), 'nuist-sgacl-agent', 'dist', 'main.js')
    ]
  }

  private getBuildState(): {
    entry?: string
    buildStale?: boolean
    sourceMtimeMs?: number
    distMtimeMs?: number
  } {
    const entry = this.agentEntry || this.resolveAgentEntry() || undefined
    if (!entry) return {}

    const distRoot = dirname(entry)
    const agentRoot = resolve(distRoot, '..')
    const srcRoot = join(agentRoot, 'src')
    const sourceMtimeMs = this.getLatestMtime(srcRoot)
    const distMtimeMs = this.getLatestMtime(distRoot)
    return {
      entry,
      sourceMtimeMs,
      distMtimeMs,
      buildStale: Boolean(sourceMtimeMs && distMtimeMs && sourceMtimeMs > distMtimeMs + 1000)
    }
  }

  private getLatestMtime(target: string): number {
    if (!existsSync(target)) return 0
    const stat = statSync(target)
    if (!stat.isDirectory()) return stat.mtimeMs
    let latest = stat.mtimeMs
    for (const entry of readdirSync(target, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.agent-data') continue
      const child = join(target, entry.name)
      latest = Math.max(latest, this.getLatestMtime(child))
    }
    return latest
  }

  private createAgentEnv(): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      NUIST_AGENT_HOST: this.host,
      NUIST_AGENT_PORT: String(this.port),
      NUIST_AGENT_DATA_DIR: this.dataDir,
      NUIST_AGENT_WORKSPACE: this.workspaceDir,
      NUIST_AGENT_SKILL_ROOTS: this.resolveSkillRoots().join(';')
    }

    if (env.NODE_OPTIONS) {
      env.NODE_OPTIONS = env.NODE_OPTIONS.replace(/--input-type(?:=|\s+)\S+/g, '').trim()
      if (!env.NODE_OPTIONS) {
        delete env.NODE_OPTIONS
      }
    }

    return env
  }

  private async applySavedProviderConfig(): Promise<AgentProviderInfo | null> {
    const config = this.getDefaultProviderConfig()
    if (!config?.apiKey) {
      this.lastError = '未配置本地 Agent 模型'
      return null
    }

    const result = await this.fetchAgentJson<AgentProviderInfo>('/providers/config', {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify(config)
    })

    if (!result) return null
    return {
      name: result.name || config.name || 'deepseek',
      configured: result.configured ?? Boolean(config.apiKey),
      model: result.model || config.model,
      baseUrl: result.baseUrl || config.baseUrl,
      contextLength: result.contextLength || config.contextLength,
      saved: true,
      maskedApiKey: this.maskApiKey(config.apiKey)
    }
  }

  private loadProviderConfig(): AgentProviderConfig | null {
    if (!existsSync(this.providerConfigPath)) return null
    try {
      const data = readFileSync(this.providerConfigPath)
      const raw = safeStorage.isEncryptionAvailable()
        ? safeStorage.decryptString(data)
        : data.toString('utf-8')
      return JSON.parse(raw) as AgentProviderConfig
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return null
    }
  }

  private loadCredentialStore(): LocalAgentCredentialStore {
    if (!existsSync(this.credentialStorePath)) {
      const migrated = this.migrateLegacyProviderConfig()
      if (migrated) return migrated
      return { version: 2, providers: [], apiKeys: [] }
    }

    try {
      const data = readFileSync(this.credentialStorePath)
      const raw = safeStorage.isEncryptionAvailable()
        ? safeStorage.decryptString(data)
        : data.toString('utf-8')
      const parsed = JSON.parse(raw) as LocalAgentCredentialStore
      return {
        version: 2,
        providers: Array.isArray(parsed.providers) ? parsed.providers : [],
        apiKeys: Array.isArray(parsed.apiKeys) ? parsed.apiKeys : []
      }
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return { version: 2, providers: [], apiKeys: [] }
    }
  }

  private saveCredentialStore(store: LocalAgentCredentialStore): void {
    mkdirSync(this.dataDir, { recursive: true })
    const raw = JSON.stringify(store)
    const data = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(raw)
      : Buffer.from(raw, 'utf-8')
    writeFileSync(this.credentialStorePath, data)
  }

  private migrateLegacyProviderConfig(): LocalAgentCredentialStore | null {
    const legacy = this.loadProviderConfig()
    if (!legacy?.apiKey) return null
    const now = new Date().toISOString()
    const provider: LocalProviderItem = {
      id: this.createId('provider'),
      name: legacy.name || 'deepseek',
      displayName: legacy.name || 'DeepSeek',
      apiBaseUrl: legacy.baseUrl || 'https://api.deepseek.com',
      isActive: 1,
      createdAt: now,
      updatedAt: now
    }
    const key: LocalApiKeyItem = {
      id: this.createId('key'),
      providerId: provider.id,
      apiKey: legacy.apiKey,
      displayName: legacy.model || '默认模型',
      model: legacy.model || 'deepseek-chat',
      supportImage: 0,
      supportVideo: 0,
      supportDocument: 0,
      enableThinking: 0,
      contextLength: inferModelContextLength(undefined, legacy.model || 'deepseek-chat', 'deepseek', legacy.baseUrl),
      isDefault: 1,
      createdAt: now,
      updatedAt: now
    }
    const store: LocalAgentCredentialStore = { version: 2, providers: [provider], apiKeys: [key] }
    this.saveCredentialStore(store)
    return store
  }

  private getDefaultProviderConfig(): AgentProviderConfig | null {
    const store = this.loadCredentialStore()
    const key = store.apiKeys.find((item) => item.isDefault === 1) || store.apiKeys[0]
    if (!key) return null
    const provider = store.providers.find((item) => item.id === key.providerId)
    if (!provider || provider.isActive !== 1) return null
    return {
      name: provider.name,
      apiKey: key.apiKey,
      baseUrl: provider.apiBaseUrl || 'https://api.deepseek.com',
      model: key.model || 'deepseek-chat',
      contextLength: inferModelContextLength(
        key.contextLength,
        key.model,
        provider.name,
        provider.apiBaseUrl
      )
    }
  }

  private isDeepSeekProvider(name?: string, baseUrl?: string): boolean {
    const normalizedName = String(name || '').toLowerCase()
    const normalizedBaseUrl = String(baseUrl || '').toLowerCase()
    return normalizedName.includes('deepseek') || normalizedBaseUrl.includes('deepseek.com')
  }

  private normalizeDeepSeekBaseUrl(baseUrl?: string): string {
    const value = String(baseUrl || 'https://api.deepseek.com')
      .trim()
      .replace(/\/+$/, '')
    return value.replace(/\/v1$/i, '') || 'https://api.deepseek.com'
  }

  private upsertProviderFromConfig(config: AgentProviderConfig): LocalProviderItem {
    const store = this.loadCredentialStore()
    const name = config.name || 'deepseek'
    let provider = store.providers.find((item) => item.name === name)
    const now = new Date().toISOString()
    if (!provider) {
      provider = {
        id: this.createId('provider'),
        name,
        displayName: name,
        apiBaseUrl: config.baseUrl || 'https://api.deepseek.com',
        isActive: 1,
        createdAt: now,
        updatedAt: now
      }
      store.providers.push(provider)
    } else {
      provider.apiBaseUrl = config.baseUrl || provider.apiBaseUrl
      provider.updatedAt = now
    }
    this.saveCredentialStore(store)
    return provider
  }

  private upsertDefaultApiKey(
    providerId: string,
    payload: LocalApiKeyCreate
  ): LocalApiKeyPublicItem {
    const store = this.loadCredentialStore()
    const now = new Date().toISOString()
    const provider = store.providers.find((item) => item.id === providerId)
    store.apiKeys.forEach((item) => (item.isDefault = 0))
    let key = store.apiKeys.find((item) => item.providerId === providerId)
    if (!key) {
      key = {
        id: this.createId('key'),
        providerId,
        apiKey: payload.apiKey.trim(),
        displayName: payload.displayName || payload.model || '',
        model: payload.model || '',
        supportImage: payload.supportImage ?? 0,
        supportVideo: payload.supportVideo ?? 0,
        supportDocument: payload.supportDocument ?? 0,
        enableThinking: payload.enableThinking ?? 0,
        contextLength:
          payload.contextLength ??
          inferModelContextLength(undefined, payload.model, provider?.name, provider?.apiBaseUrl),
        isDefault: 1,
        createdAt: now,
        updatedAt: now
      }
      store.apiKeys.push(key)
    } else {
      key.apiKey = payload.apiKey.trim()
      key.displayName = payload.displayName || key.displayName
      key.model = payload.model || key.model
      key.contextLength = inferModelContextLength(
        payload.contextLength ?? key.contextLength,
        key.model,
        provider?.name,
        provider?.apiBaseUrl
      )
      key.isDefault = 1
      key.updatedAt = now
    }
    this.saveCredentialStore(store)
    return this.toPublicApiKey(key, store.providers)
  }

  private toPublicApiKey(
    key: LocalApiKeyItem,
    providers: LocalProviderItem[]
  ): LocalApiKeyPublicItem {
    const provider = providers.find((item) => item.id === key.providerId)
    const { apiKey, ...rest } = key
    return {
      ...rest,
      contextLength: inferModelContextLength(
        key.contextLength,
        key.model,
        provider?.name,
        provider?.apiBaseUrl
      ),
      providerName: provider?.displayName || provider?.name,
      maskedApiKey: this.maskApiKey(apiKey)
    }
  }

  private createId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }

  private toProviderInfo(config: AgentProviderConfig | null): AgentProviderInfo | null {
    if (!config) return null
    return {
      name: config.name || 'deepseek',
      configured: Boolean(config.apiKey),
      model: config.model,
      baseUrl: config.baseUrl,
      contextLength: config.contextLength,
      saved: true,
      maskedApiKey: config.apiKey ? this.maskApiKey(config.apiKey) : undefined
    }
  }

  private maskApiKey(apiKey: string): string {
    if (!apiKey) return ''
    if (apiKey.length <= 8) return '********'
    return `${apiKey.slice(0, 4)}****${apiKey.slice(-4)}`
  }

  private toToolItem(tool: Record<string, unknown>): AgentToolItem {
    const name = String(tool.name || '')
    const permission = String(tool.permission || 'none')
    return {
      name,
      label: String(tool.label || name),
      icon: this.resolveToolIcon(String(tool.category || permission || 'other'), name),
      category: String(tool.category || 'other'),
      needs_network: permission === 'network',
      is_agent: false,
      permission,
      risk: String(tool.risk || 'low')
    }
  }

  private resolveToolIcon(category: string, name: string): string {
    if (name.includes('search')) return 'search-line'
    if (name.includes('read')) return 'file-text-line'
    if (name.includes('write') || name.includes('edit')) return 'edit-line'
    if (name.includes('list')) return 'folder-line'
    if (category === 'filesystem') return 'folder-3-line'
    if (category === 'terminal') return 'terminal-box-line'
    if (category === 'network') return 'global-line'
    return 'tools-line'
  }

  private async waitForHealth(): Promise<boolean> {
    for (let i = 0; i < 40; i++) {
      const status = await this.health()
      if (status.healthy) {
        return true
      }
      await new Promise((resolve) => setTimeout(resolve, 150))
    }
    return false
  }
}
