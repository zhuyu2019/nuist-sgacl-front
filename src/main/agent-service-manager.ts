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
import {
  inferAgentContextLength,
  normalizeAgentBaseUrl,
  normalizeAgentReasoningContentMode,
  resolveAgentProviderProfile
} from './agent-provider-profiles'
import {
  AgentHttpError,
  buildAgentHeaders,
  normalizeAgentErrorMessage,
  requestAgentJson,
  requestAgentResponse
} from './agent-http-client'
import { sshAgentBridge } from './ssh-agent-bridge'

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
  profileId?: string
  profileName?: string
  model?: string
  baseUrl?: string
  contextLength?: number
  reasoningContentMode?: string
  supportedReasoningEfforts?: string[]
  saved?: boolean
  maskedApiKey?: string
}

interface AgentProviderConfig {
  profileId?: string
  name: string
  apiKey?: string
  baseUrl?: string
  model?: string
  contextLength?: number
  reasoningContentMode?: string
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
  profileId?: string
  apiBaseUrl?: string
  isActive: number
  createdAt: string
  updatedAt: string
}

interface LocalApiKeyItem {
  id: string
  providerId: string
  apiKey: string
  reasoningContentMode?: string
  displayName?: string
  defaultModel?: string
  supportImage: number
  supportVideo: number
  supportDocument: number
  enableThinking: number
  contextLength: number
  isDefaultKey: number
  createdAt: string
  updatedAt: string
}

interface LocalAgentCredentialStore {
  version: 3
  providers: LocalProviderItem[]
  apiKeys: LocalApiKeyItem[]
}

type LocalProviderCreate = {
  name: string
  displayName?: string
  profileId?: string
  apiBaseUrl?: string
  isActive?: number
}

type LocalProviderUpdate = Partial<LocalProviderCreate>

type LocalApiKeyCreate = {
  providerId: string
  apiKey: string
  reasoningContentMode?: string
  displayName?: string
  defaultModel?: string
  supportImage?: number
  supportVideo?: number
  supportDocument?: number
  enableThinking?: number
  contextLength?: number
  isDefaultKey?: number
}

type LocalApiKeyUpdate = Partial<LocalApiKeyCreate>

type LocalApiKeySearchParams = {
  providerId?: string
  defaultModel?: string
  isDefaultKey?: number
  current?: number
  size?: number
}

type LocalApiKeyPublicItem = Omit<LocalApiKeyItem, 'apiKey'> & {
  providerName?: string
  providerProfileId?: string
  supportedReasoningEfforts?: string[]
  maskedApiKey?: string
}

function inferModelContextLength(
  contextLength: number | undefined,
  model?: string,
  providerName?: string,
  baseUrl?: string,
  profileId?: string
): number {
  return inferAgentContextLength({ contextLength, model, providerName, baseUrl, profileId })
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
  checks?: Array<{
    id: string
    status: 'ok' | 'warning' | 'error'
    title: string
    message: string
    action?: string
  }>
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

interface AgentProxyResult<T = unknown> {
  success: boolean
  data?: T
  error?: string
  status?: number
}

interface AgentCreateRunResult {
  runId?: string
  [key: string]: unknown
}

type AgentEventChunkHandler = (chunk: string) => void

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
    await sshAgentBridge.start()
    const current = await this.health()
    if (current.healthy) {
      await this.configureSshBridge()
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
    if (healthy) {
      await this.configureSshBridge()
    }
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
      const response = await fetch(`${this.url}/health`, {
        headers: buildAgentHeaders()
      })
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
    const savedProfile = saved
      ? resolveAgentProviderProfile({
          profileId: saved.profileId,
          name: saved.name,
          baseUrl: saved.baseUrl,
          model: saved.model
        })
      : undefined
    try {
      const data = await requestAgentJson<AgentProviderInfo>(this.url, '/providers')
      const profile = resolveAgentProviderProfile({
        profileId: data?.profileId || saved?.profileId,
        name: data?.name || saved?.name,
        baseUrl: data?.baseUrl || saved?.baseUrl,
        model: data?.model || saved?.model
      })
      return {
        name: data?.name || saved?.name || 'deepseek',
        configured: data?.configured ?? Boolean(saved?.apiKey),
        profileId: data?.profileId || saved?.profileId || profile.id,
        profileName: data?.profileName || savedProfile?.displayName || profile.displayName,
        model: data?.model || saved?.model,
        baseUrl: data?.baseUrl || saved?.baseUrl,
        contextLength: data?.contextLength || saved?.contextLength,
        reasoningContentMode: data?.reasoningContentMode || saved?.reasoningContentMode,
        supportedReasoningEfforts: data?.supportedReasoningEfforts || profile.supportedReasoningEfforts,
        saved: Boolean(saved),
        maskedApiKey: saved?.apiKey ? this.maskApiKey(saved.apiKey) : undefined
      }
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return saved ? this.toProviderInfo(saved) : null
    }
  }

  async providerBalance(apiKeyId?: string): Promise<AgentProviderBalanceInfo> {
    const config = this.getProviderConfig(apiKeyId)
    if (!config?.apiKey) {
      return {
        providerName: config?.name || '',
        configured: false,
        supported: false,
        balances: [],
        error: apiKeyId ? '未配置当前选择的 API Key' : '未配置默认 API Key'
      }
    }

    const rawProviderName = config.name || 'deepseek'
    const profile = resolveAgentProviderProfile({
      profileId: config.profileId,
      name: rawProviderName,
      baseUrl: config.baseUrl,
      model: config.model
    })
    const providerName = profile.displayName || rawProviderName
    if (profile.id !== 'deepseek') {
      return {
        providerName,
        configured: true,
        supported: false,
        balances: [],
        error: '当前供应商未提供余额查询接口'
      }
    }

    const baseUrl = normalizeAgentBaseUrl({
      profileId: profile.id,
      name: providerName,
      baseUrl: config.baseUrl,
      model: config.model
    })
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
    const profile = resolveAgentProviderProfile({
      profileId: config.profileId || provider.profileId,
      name: provider.name,
      baseUrl: provider.apiBaseUrl,
      model: config.model
    })
    const model = config.model || profile.defaultModel
    const reasoningContentMode = normalizeAgentReasoningContentMode(
      config.reasoningContentMode,
      profile
    )
    this.upsertDefaultApiKey(provider.id, {
      providerId: provider.id,
      apiKey,
      defaultModel: model,
      displayName: model,
      reasoningContentMode,
      contextLength: config.contextLength,
      enableThinking: profile.id === 'generic-openai-compatible' ? 0 : 1,
      isDefaultKey: 1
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
      profileId: resolveAgentProviderProfile({
        profileId: payload.profileId,
        name: payload.name,
        baseUrl: payload.apiBaseUrl
      }).id,
      apiBaseUrl: normalizeAgentBaseUrl({
        profileId: payload.profileId,
        name: payload.name,
        baseUrl: payload.apiBaseUrl
      }),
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
    if (payload.profileId !== undefined) provider.profileId = payload.profileId
    if (
      payload.apiBaseUrl !== undefined ||
      payload.profileId !== undefined ||
      payload.name !== undefined
    ) {
      const profile = resolveAgentProviderProfile({
        profileId: provider.profileId,
        name: provider.name,
        baseUrl: payload.apiBaseUrl ?? provider.apiBaseUrl
      })
      provider.profileId = profile.id
      provider.apiBaseUrl = normalizeAgentBaseUrl({
        profileId: provider.profileId,
        name: provider.name,
        baseUrl: payload.apiBaseUrl ?? provider.apiBaseUrl
      })
    }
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
    if (params.defaultModel) {
      records = records.filter((item) =>
        String(item.defaultModel || '').includes(String(params.defaultModel))
      )
    }
    if (params.isDefaultKey !== undefined) {
      records = records.filter((item) => item.isDefaultKey === Number(params.isDefaultKey))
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
    const profile = resolveAgentProviderProfile({
      profileId: provider?.profileId,
      name: provider?.name,
      baseUrl: provider?.apiBaseUrl,
      model: payload.defaultModel
    })
    const defaultModel = payload.defaultModel || profile.defaultModel
    const reasoningContentMode = normalizeAgentReasoningContentMode(
      payload.reasoningContentMode,
      profile
    )
    const key: LocalApiKeyItem = {
      id: this.createId('key'),
      providerId: payload.providerId,
      apiKey: payload.apiKey.trim(),
      reasoningContentMode,
      displayName: payload.displayName || defaultModel,
      defaultModel,
      supportImage: payload.supportImage ?? 0,
      supportVideo: payload.supportVideo ?? 0,
      supportDocument: payload.supportDocument ?? 0,
      enableThinking:
        payload.enableThinking ?? (profile.id === 'generic-openai-compatible' ? 0 : 1),
      contextLength: inferModelContextLength(
        payload.contextLength,
        defaultModel,
        provider?.name,
        provider?.apiBaseUrl,
        provider?.profileId
      ),
      isDefaultKey: payload.isDefaultKey ?? 0,
      createdAt: now,
      updatedAt: now
    }
    if (key.isDefaultKey === 1) {
      store.apiKeys.forEach((item) => (item.isDefaultKey = 0))
    }
    store.apiKeys.push(key)
    if (!store.apiKeys.some((item) => item.isDefaultKey === 1)) {
      key.isDefaultKey = 1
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
    const nextDefaultModel = payload.defaultModel ?? key.defaultModel
    const profile = resolveAgentProviderProfile({
      profileId: nextProvider?.profileId,
      name: nextProvider?.name,
      baseUrl: nextProvider?.apiBaseUrl,
      model: nextDefaultModel
    })
    if (payload.providerId !== undefined) key.providerId = payload.providerId
    if (payload.apiKey !== undefined && payload.apiKey.trim()) key.apiKey = payload.apiKey.trim()
    if (payload.displayName !== undefined) key.displayName = payload.displayName
    if (payload.defaultModel !== undefined) {
      key.defaultModel = payload.defaultModel || profile.defaultModel
    }
    if (payload.reasoningContentMode !== undefined) {
      key.reasoningContentMode = normalizeAgentReasoningContentMode(
        payload.reasoningContentMode,
        profile
      )
    } else if (!key.reasoningContentMode) {
      key.reasoningContentMode = normalizeAgentReasoningContentMode(undefined, profile)
    }
    if (payload.supportImage !== undefined) key.supportImage = payload.supportImage
    if (payload.supportVideo !== undefined) key.supportVideo = payload.supportVideo
    if (payload.supportDocument !== undefined) key.supportDocument = payload.supportDocument
    if (payload.enableThinking !== undefined) key.enableThinking = payload.enableThinking
    if (
      payload.contextLength !== undefined ||
      payload.defaultModel !== undefined ||
      payload.providerId !== undefined
    ) {
      key.contextLength = inferModelContextLength(
        payload.contextLength ?? key.contextLength,
        key.defaultModel,
        nextProvider?.name,
        nextProvider?.apiBaseUrl,
        nextProvider?.profileId
      )
    }
    if (payload.isDefaultKey !== undefined) key.isDefaultKey = payload.isDefaultKey
    if (key.isDefaultKey === 1) {
      store.apiKeys.forEach((item) => {
        if (item.id !== key.id) item.isDefaultKey = 0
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
    if (deleted?.isDefaultKey === 1 && store.apiKeys.length > 0) {
      store.apiKeys[0].isDefaultKey = 1
    }
    this.saveCredentialStore(store)
    return Boolean(deleted)
  }

  setDefaultApiKey(keyId: string): boolean {
    const store = this.loadCredentialStore()
    const target = store.apiKeys.find((item) => item.id === keyId)
    if (!target) return false
    store.apiKeys.forEach((item) => (item.isDefaultKey = item.id === keyId ? 1 : 0))
    this.saveCredentialStore(store)
    return true
  }

  async configureSavedProvider(
    apiKeyId?: string,
    model?: string
  ): Promise<AgentProviderInfo | null> {
    const started = await this.start()
    if (!started.success) {
      return null
    }
    return await this.applySavedProviderConfig(apiKeyId, model)
  }

  async tools(): Promise<AgentToolItem[]> {
    const tools = (await this.fetchAgentJson<unknown[]>('/tools')) || []
    return tools.map((tool) => this.toToolItem(tool as Record<string, unknown>))
  }

  async skills(workspace?: string): Promise<AgentSkillItem[]> {
    return (
      (await this.fetchAgentJson<AgentSkillItem[]>(`/skills${this.toWorkspaceQuery(workspace)}`)) ||
      []
    )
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
    return (
      (await this.fetchAgentJson<AgentTaskJobListResult>(`/task-jobs${query}`)) || {
        jobs: [],
        count: 0
      }
    )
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

  async createRun(payload: Record<string, unknown>): Promise<AgentProxyResult<AgentCreateRunResult>> {
    return await this.agentProxyJson<AgentCreateRunResult>('/runs', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    })
  }

  async resolveApproval(approvalId: string, approved: boolean): Promise<AgentProxyResult> {
    const id = String(approvalId || '').trim()
    if (!id) return { success: false, error: '缺少审批 ID', status: 400 }
    const action = approved ? 'approve' : 'reject'
    return await this.agentProxyJson(`/tool-approvals/${encodeURIComponent(id)}/${action}`, {
      method: 'POST'
    })
  }

  async resolveAsk(
    askId: string,
    answers: Array<{ questionId: string; selected: string[] }>
  ): Promise<AgentProxyResult> {
    const id = String(askId || '').trim()
    if (!id) return { success: false, error: '缺少问询 ID', status: 400 }
    return await this.agentProxyJson(`/tool-asks/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ answers })
    })
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<AgentProxyResult> {
    const toolName = String(name || '').trim()
    if (!toolName) return { success: false, error: '缺少工具名称', status: 400 }
    return await this.agentProxyJson(`/tools/${encodeURIComponent(toolName)}/call`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(args || {})
    })
  }

  async mcpStatus(): Promise<AgentProxyResult<Record<string, unknown>>> {
    return await this.agentProxyJson<Record<string, unknown>>('/mcp')
  }

  async cancelRun(runId: string): Promise<AgentProxyResult> {
    const id = String(runId || '').trim()
    if (!id) return { success: false, error: '缺少运行 ID', status: 400 }
    return await this.agentProxyJson(`/runs/${encodeURIComponent(id)}/cancel`, {
      method: 'POST'
    })
  }

  async fetchRunEvents(runId: string): Promise<AgentProxyResult<string>> {
    const id = String(runId || '').trim()
    if (!id) return { success: false, error: '缺少运行 ID', status: 400 }
    return await this.agentProxyText(`/runs/${encodeURIComponent(id)}/events?snapshot=1`, {
      headers: { accept: 'text/event-stream' }
    })
  }

  async streamRunEvents(
    runId: string,
    onChunk: AgentEventChunkHandler,
    signal?: AbortSignal
  ): Promise<AgentProxyResult<{ ended: boolean }>> {
    const id = String(runId || '').trim()
    if (!id) return { success: false, error: '缺少运行 ID', status: 400 }
    const started = await this.start()
    if (!started.success) {
      return { success: false, error: this.lastError || 'Agent 服务未启动', status: 0 }
    }

    try {
      const response = await requestAgentResponse(
        this.url,
        `/runs/${encodeURIComponent(id)}/events`,
        {
          headers: { accept: 'text/event-stream' },
          signal
        }
      )
      if (!response.body) {
        return { success: false, error: '本地 Agent 事件流不可用', status: response.status }
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      while (true) {
        const { done, value } = await reader.read()
        if (value) onChunk(decoder.decode(value, { stream: true }))
        if (done) break
      }
      const tail = decoder.decode()
      if (tail) onChunk(tail)
      return { success: true, data: { ended: true }, status: response.status }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return { success: true, data: { ended: true }, status: 0 }
      }
      return this.toAgentProxyError(error)
    }
  }

  private async fetchAgentJson<T>(path: string, init?: RequestInit): Promise<T | null> {
    const started = await this.start()
    if (!started.success) return null
    try {
      return await requestAgentJson<T>(this.url, path, init)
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
      return await requestAgentJson<T>(this.url, path, init)
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      throw error
    }
  }

  private async agentProxyJson<T>(path: string, init?: RequestInit): Promise<AgentProxyResult<T>> {
    const started = await this.start()
    if (!started.success) {
      return { success: false, error: this.lastError || 'Agent 服务未启动', status: 0 }
    }
    try {
      const data = await requestAgentJson<T>(this.url, path, init)
      return { success: true, data, status: 200 }
    } catch (error) {
      return this.toAgentProxyError(error)
    }
  }

  private async agentProxyText(path: string, init?: RequestInit): Promise<AgentProxyResult<string>> {
    const started = await this.start()
    if (!started.success) {
      return { success: false, error: this.lastError || 'Agent 服务未启动', status: 0 }
    }
    try {
      const response = await requestAgentResponse(this.url, path, init)
      return { success: true, data: await response.text(), status: response.status }
    } catch (error) {
      return this.toAgentProxyError(error)
    }
  }

  private toAgentProxyError(error: unknown): AgentProxyResult<never> {
    if (error instanceof AgentHttpError) {
      this.lastError = error.message
      return { success: false, error: error.message, status: error.status }
    }
    const message = error instanceof Error ? error.message : String(error)
    this.lastError = message
    return { success: false, error: normalizeAgentErrorMessage(0, message), status: 0 }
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
      NUIST_AGENT_SKILL_ROOTS: this.resolveSkillRoots().join(';'),
      NUIST_AGENT_INTEGRATION_TOKEN: sshAgentBridge.authToken,
      NUIST_SSH_AGENT_BRIDGE_URL: sshAgentBridge.baseUrl,
      NUIST_SSH_AGENT_BRIDGE_TOKEN: sshAgentBridge.authToken
    }

    if (env.NODE_OPTIONS) {
      env.NODE_OPTIONS = env.NODE_OPTIONS.replace(/--input-type(?:=|\s+)\S+/g, '').trim()
      if (!env.NODE_OPTIONS) {
        delete env.NODE_OPTIONS
      }
    }

    return env
  }

  private async configureSshBridge(): Promise<void> {
    if (!sshAgentBridge.baseUrl || !sshAgentBridge.authToken) return
    try {
      await requestAgentJson(this.url, '/integrations/ssh-bridge', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-nuist-integration-token': sshAgentBridge.authToken
        },
        body: JSON.stringify({
          url: sshAgentBridge.baseUrl,
          token: sshAgentBridge.authToken
        })
      })
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
    }
  }

  private async applySavedProviderConfig(
    apiKeyId?: string,
    model?: string
  ): Promise<AgentProviderInfo | null> {
    const config = this.getProviderConfig(apiKeyId, model)
    if (!config?.apiKey) {
      this.lastError = '未配置本地 Agent 模型'
      return null
    }
    const profile = resolveAgentProviderProfile({
      profileId: config.profileId,
      name: config.name,
      baseUrl: config.baseUrl,
      model: config.model
    })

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
      profileId: result.profileId || config.profileId || profile.id,
      profileName: result.profileName || profile.displayName,
      model: result.model || config.model,
      baseUrl: result.baseUrl || config.baseUrl,
      contextLength: result.contextLength || config.contextLength,
      reasoningContentMode:
        result.reasoningContentMode ||
        config.reasoningContentMode ||
        profile.defaultReasoningContentMode,
      supportedReasoningEfforts:
        result.supportedReasoningEfforts || profile.supportedReasoningEfforts,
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
      return { version: 3, providers: [], apiKeys: [] }
    }

    try {
      const data = readFileSync(this.credentialStorePath)
      const raw = safeStorage.isEncryptionAvailable()
        ? safeStorage.decryptString(data)
        : data.toString('utf-8')
      const parsed = JSON.parse(raw) as LocalAgentCredentialStore
      const store: LocalAgentCredentialStore = {
        version: 3,
        providers: Array.isArray(parsed.providers) ? parsed.providers : [],
        apiKeys: Array.isArray(parsed.apiKeys)
          ? parsed.apiKeys.map((item) => this.normalizeApiKeySchema(item))
          : []
      }
      const normalized = this.normalizeCredentialStore(store)
      if (normalized.changed) this.saveCredentialStore(normalized.store)
      return normalized.store
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : String(error)
      return { version: 3, providers: [], apiKeys: [] }
    }
  }

  private saveCredentialStore(store: LocalAgentCredentialStore): void {
    mkdirSync(this.dataDir, { recursive: true })
    const raw = JSON.stringify({ ...store, version: 3 })
    const data = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(raw)
      : Buffer.from(raw, 'utf-8')
    writeFileSync(this.credentialStorePath, data)
  }

  private normalizeApiKeySchema(raw: any): LocalApiKeyItem {
    const defaultModel = String(raw?.defaultModel || '').trim()
    const isDefaultKey = raw?.isDefaultKey ?? 0
    return {
      id: String(raw?.id || this.createId('key')),
      providerId: String(raw?.providerId || ''),
      apiKey: String(raw?.apiKey || ''),
      reasoningContentMode: raw?.reasoningContentMode,
      displayName: raw?.displayName,
      defaultModel,
      supportImage: Number(raw?.supportImage) || 0,
      supportVideo: Number(raw?.supportVideo) || 0,
      supportDocument: Number(raw?.supportDocument) || 0,
      enableThinking: Number(raw?.enableThinking) || 0,
      contextLength: Number(raw?.contextLength) || 0,
      isDefaultKey: Number(isDefaultKey) || 0,
      createdAt: String(raw?.createdAt || new Date().toISOString()),
      updatedAt: String(raw?.updatedAt || raw?.createdAt || new Date().toISOString())
    }
  }

  private normalizeCredentialStore(store: LocalAgentCredentialStore): {
    store: LocalAgentCredentialStore
    changed: boolean
  } {
    let changed = false
    for (const provider of store.providers) {
      const firstKey = store.apiKeys.find((item) => item.providerId === provider.id)
      const profile = resolveAgentProviderProfile({
        profileId: provider.profileId,
        name: provider.name,
        baseUrl: provider.apiBaseUrl,
        model: firstKey?.defaultModel
      })
      const normalizedBaseUrl = normalizeAgentBaseUrl({
        profileId: profile.id,
        name: provider.name,
        baseUrl: provider.apiBaseUrl,
        model: firstKey?.defaultModel
      })
      if (provider.profileId !== profile.id) {
        provider.profileId = profile.id
        changed = true
      }
      if (!provider.apiBaseUrl || provider.apiBaseUrl !== normalizedBaseUrl) {
        provider.apiBaseUrl = normalizedBaseUrl
        changed = true
      }
      if (!provider.displayName) {
        provider.displayName = profile.displayName
        changed = true
      }
    }

    for (const key of store.apiKeys) {
      const provider = store.providers.find((item) => item.id === key.providerId)
      const profile = resolveAgentProviderProfile({
        profileId: provider?.profileId,
        name: provider?.name,
        baseUrl: provider?.apiBaseUrl,
        model: key.defaultModel
      })
      if (!key.defaultModel) {
        key.defaultModel = profile.defaultModel
        changed = true
      }
      const reasoningContentMode = normalizeAgentReasoningContentMode(
        key.reasoningContentMode,
        profile
      )
      if (key.reasoningContentMode !== reasoningContentMode) {
        key.reasoningContentMode = reasoningContentMode
        changed = true
      }
      const contextLength = inferModelContextLength(
        key.contextLength,
        key.defaultModel,
        provider?.name,
        provider?.apiBaseUrl,
        provider?.profileId
      )
      if (key.contextLength !== contextLength) {
        key.contextLength = contextLength
        changed = true
      }
      if (key.enableThinking === undefined || key.enableThinking === null) {
        key.enableThinking = profile.id === 'generic-openai-compatible' ? 0 : 1
        changed = true
      }
    }

    return { store, changed }
  }

  private migrateLegacyProviderConfig(): LocalAgentCredentialStore | null {
    const legacy = this.loadProviderConfig()
    if (!legacy?.apiKey) return null
    const now = new Date().toISOString()
    const profile = resolveAgentProviderProfile({
      profileId: legacy.profileId,
      name: legacy.name || 'deepseek',
      baseUrl: legacy.baseUrl,
      model: legacy.model
    })
    const model = legacy.model || profile.defaultModel
    const provider: LocalProviderItem = {
      id: this.createId('provider'),
      name: legacy.name || 'deepseek',
      displayName: profile.displayName,
      profileId: profile.id,
      apiBaseUrl: normalizeAgentBaseUrl({
        profileId: profile.id,
        name: legacy.name || 'deepseek',
        baseUrl: legacy.baseUrl,
        model
      }),
      isActive: 1,
      createdAt: now,
      updatedAt: now
    }
    const key: LocalApiKeyItem = {
      id: this.createId('key'),
      providerId: provider.id,
      apiKey: legacy.apiKey,
      reasoningContentMode: normalizeAgentReasoningContentMode(
        legacy.reasoningContentMode,
        profile
      ),
      displayName: model,
      defaultModel: model,
      supportImage: 0,
      supportVideo: 0,
      supportDocument: 0,
      enableThinking: profile.id === 'generic-openai-compatible' ? 0 : 1,
      contextLength: inferModelContextLength(
        legacy.contextLength,
        model,
        provider.name,
        provider.apiBaseUrl,
        provider.profileId
      ),
      isDefaultKey: 1,
      createdAt: now,
      updatedAt: now
    }
    const store: LocalAgentCredentialStore = { version: 3, providers: [provider], apiKeys: [key] }
    this.saveCredentialStore(store)
    return store
  }

  private getDefaultProviderConfig(): AgentProviderConfig | null {
    return this.getProviderConfig()
  }

  private getProviderConfig(apiKeyId?: string, modelOverride?: string): AgentProviderConfig | null {
    const store = this.loadCredentialStore()
    const selectedKeyId = String(apiKeyId || '').trim()
    const selectedModel = String(modelOverride || '').trim()
    const key = selectedKeyId
      ? store.apiKeys.find((item) => item.id === selectedKeyId)
      : store.apiKeys.find((item) => item.isDefaultKey === 1) || store.apiKeys[0]
    if (!key) return null
    const provider = store.providers.find((item) => item.id === key.providerId)
    if (!provider || provider.isActive !== 1) return null
    const profile = resolveAgentProviderProfile({
      profileId: provider.profileId,
      name: provider.name,
      baseUrl: provider.apiBaseUrl,
      model: selectedModel || key.defaultModel
    })
    const model = selectedModel || key.defaultModel || profile.defaultModel
    const baseUrl = normalizeAgentBaseUrl({
      profileId: profile.id,
      name: provider.name,
      baseUrl: provider.apiBaseUrl,
      model
    })
    return {
      profileId: profile.id,
      name: provider.name,
      apiKey: key.apiKey,
      baseUrl,
      model,
      contextLength: inferModelContextLength(
        selectedModel ? undefined : key.contextLength,
        model,
        provider.name,
        baseUrl,
        profile.id
      ),
      reasoningContentMode: normalizeAgentReasoningContentMode(key.reasoningContentMode, profile)
    }
  }

  private upsertProviderFromConfig(config: AgentProviderConfig): LocalProviderItem {
    const store = this.loadCredentialStore()
    const name = config.name || 'deepseek'
    const profile = resolveAgentProviderProfile({
      profileId: config.profileId,
      name,
      baseUrl: config.baseUrl,
      model: config.model
    })
    const baseUrl = normalizeAgentBaseUrl({
      profileId: profile.id,
      name,
      baseUrl: config.baseUrl,
      model: config.model
    })
    let provider = store.providers.find((item) => item.name === name)
    const now = new Date().toISOString()
    if (!provider) {
      provider = {
        id: this.createId('provider'),
        name,
        displayName: profile.displayName || name,
        profileId: profile.id,
        apiBaseUrl: baseUrl,
        isActive: 1,
        createdAt: now,
        updatedAt: now
      }
      store.providers.push(provider)
    } else {
      provider.profileId = profile.id
      provider.apiBaseUrl = baseUrl || provider.apiBaseUrl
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
    const profile = resolveAgentProviderProfile({
      profileId: provider?.profileId,
      name: provider?.name,
      baseUrl: provider?.apiBaseUrl,
      model: payload.defaultModel
    })
    const defaultModel = payload.defaultModel || profile.defaultModel
    const reasoningContentMode = normalizeAgentReasoningContentMode(
      payload.reasoningContentMode,
      profile
    )
    store.apiKeys.forEach((item) => (item.isDefaultKey = 0))
    let key = store.apiKeys.find((item) => item.providerId === providerId)
    if (!key) {
      key = {
        id: this.createId('key'),
        providerId,
        apiKey: payload.apiKey.trim(),
        reasoningContentMode,
        displayName: payload.displayName || defaultModel,
        defaultModel,
        supportImage: payload.supportImage ?? 0,
        supportVideo: payload.supportVideo ?? 0,
        supportDocument: payload.supportDocument ?? 0,
        enableThinking:
          payload.enableThinking ?? (profile.id === 'generic-openai-compatible' ? 0 : 1),
        contextLength: inferModelContextLength(
          payload.contextLength,
          defaultModel,
          provider?.name,
          provider?.apiBaseUrl,
          provider?.profileId
        ),
        isDefaultKey: 1,
        createdAt: now,
        updatedAt: now
      }
      store.apiKeys.push(key)
    } else {
      key.apiKey = payload.apiKey.trim()
      key.displayName = payload.displayName || key.displayName
      key.defaultModel = defaultModel
      key.reasoningContentMode = reasoningContentMode
      key.enableThinking =
        payload.enableThinking ?? (profile.id === 'generic-openai-compatible' ? 0 : 1)
      key.contextLength = inferModelContextLength(
        payload.contextLength ?? key.contextLength,
        key.defaultModel,
        provider?.name,
        provider?.apiBaseUrl,
        provider?.profileId
      )
      key.isDefaultKey = 1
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
    const profile = resolveAgentProviderProfile({
      profileId: provider?.profileId,
      name: provider?.name,
      baseUrl: provider?.apiBaseUrl,
      model: key.defaultModel
    })
    const { apiKey, ...rest } = key
    return {
      ...rest,
      reasoningContentMode: normalizeAgentReasoningContentMode(key.reasoningContentMode, profile),
      contextLength: inferModelContextLength(
        key.contextLength,
        key.defaultModel,
        provider?.name,
        provider?.apiBaseUrl,
        provider?.profileId
      ),
      providerName: provider?.displayName || provider?.name,
      providerProfileId: profile.id,
      supportedReasoningEfforts: profile.supportedReasoningEfforts,
      maskedApiKey: this.maskApiKey(apiKey)
    }
  }

  private createId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }

  private toProviderInfo(config: AgentProviderConfig | null): AgentProviderInfo | null {
    if (!config) return null
    const profile = resolveAgentProviderProfile({
      profileId: config.profileId,
      name: config.name,
      baseUrl: config.baseUrl,
      model: config.model
    })
    return {
      name: config.name || 'deepseek',
      configured: Boolean(config.apiKey),
      profileId: profile.id,
      profileName: profile.displayName,
      model: config.model,
      baseUrl: config.baseUrl,
      contextLength: config.contextLength,
      reasoningContentMode: normalizeAgentReasoningContentMode(
        config.reasoningContentMode,
        profile
      ),
      supportedReasoningEfforts: profile.supportedReasoningEfforts,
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
