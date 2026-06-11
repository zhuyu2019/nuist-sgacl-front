import { ElectronAPI } from '@electron-toolkit/preload'

interface DownloadProgressData {
  recordId: string
  progress: number
  receivedBytes: number
  totalBytes: number
}

interface DownloadCompleteData {
  recordId: string
  filePath: string
  url?: string
  name?: string
}

interface DownloadErrorData {
  recordId: string
  error: string
}

interface LocalChatMessage {
  id: string
  conversationId: string
  senderUserId: string
  senderName: string
  senderAvatar: string
  senderRole: string
  content: string
  contentType: string
  isMe: boolean
  createdAt: string
  time: string
}

interface AgentServiceStatus {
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

interface AgentProviderInfo {
  name: string
  configured: boolean
  model?: string
  baseUrl?: string
  contextLength?: number
  saved?: boolean
  maskedApiKey?: string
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

interface AgentToolItem {
  name: string
  label: string
  icon: string
  category: string
  needs_network: boolean
  is_agent: boolean
  permission?: string
  risk?: string
}

interface AgentSkillItem {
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

interface AgentSkillDocument extends AgentSkillItem {
  body: string
  frontmatter: Record<string, string>
}

interface AgentDefinitionIssue {
  code: string
  severity: 'warning' | 'error'
  message: string
  path?: string
}

interface AgentDefinitionItem {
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

interface AgentDefinitionListResult {
  agents: AgentDefinitionItem[]
  workspace?: string
  dataDir?: string
}

interface AgentDefinitionExportResult {
  name: string
  format: 'json' | 'md'
  filename: string
  contentType: string
  content: string
}

type AgentTaskJobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

interface AgentTaskJobItem {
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

interface AgentTaskJobListResult {
  jobs: AgentTaskJobItem[]
  count: number
  status?: AgentTaskJobStatus
}

interface AgentTaskJobActionResult {
  cancelled?: boolean
  done?: boolean
  timeoutMs?: number
  sessionSynced?: boolean
  job: AgentTaskJobItem
}

type AgentConversationStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

interface AgentConversationInfo {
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

interface AgentConversationMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  name?: string
  toolCallId?: string
  tool_call_id?: string
  metadata?: Record<string, unknown>
}

interface AgentDoctorReport {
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

interface LocalAiConversation {
  id: string
  title: string
  contextType: string
  contextId?: string
  createdAt: string
  updatedAt: string
}

interface LocalAiMessage {
  id: string
  conversationId: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  segments?: unknown[]
  citations?: unknown[]
  [key: string]: unknown
}

interface LocalAiEvent {
  id: string
  conversationId: string
  type: string
  data: unknown
  createdAt: string
}

interface Api {
  loginSuccess: () => void
  silentLoginSuccess: () => void
  closeSplash: () => void
  logout: () => void
  minimizeWindow: () => void
  maximizeWindow: () => void
  closeWindow: () => void
  mainLayoutReady: () => void
  pinWindow: () => Promise<boolean | null>
  navigateMain: (path: string) => void
  onNavigateMain: (callback: (path: string) => void) => void
  removeNavigateMainListeners: () => void
  openPdfReader: (pdfUrl: string, title?: string, paperId?: string, convId?: string) => void
  openPdfReaderWithOptions: (params: {
    pdfUrl: string
    title?: string
    paperId?: string
    convId?: string
    messageId?: string
  }) => void
  openNoteEditor: (notebookId: string, noteId?: string, convId?: string) => void
  openNoteEditorWithOptions: (params: {
    notebookId: string
    noteId?: string
    convId?: string
    messageId?: string
  }) => void
  openLatexEditor: (params: { projectId: string }) => void
  updateMaxInstances: (type: string, count: number) => void
  openDownloadWindow: (url?: string, name?: string) => void
  getPathForFile: (file: File) => string
  openAiAssistant: (convId?: string) => void
  openAiAssistantWithOptions: (params: { convId?: string; messageId?: string }) => void
  onAiAssistantOpenParams: (callback: (params: Record<string, string>) => void) => void
  removeAiAssistantOpenParamsListeners: () => void
  openChat: (params?: { targetId?: string; targetName?: string; share?: unknown }) => void
  onChatOpenParams: (callback: (params: Record<string, string>) => void) => void
  removeChatOpenParamsListeners: () => void
  getPendingChatShare: (shareId: string) => Promise<unknown | null>
  selectDirectory: () => Promise<string | null>
  fileExists: (filePath: string) => Promise<boolean>
  readDirectory: (dirPath: string) => Promise<
    {
      name: string
      path: string
      isDirectory: boolean
      leaf: boolean
      extension?: string
      size?: number
      mtimeMs?: number
    }[]
  >
  getPendingDownloadUrl: () => Promise<string | null>
  getPendingDownloadName: () => Promise<string | null>
  getDirectorySize: (dirPath: string) => Promise<number>
  startDownload: (url: string, name: string, recordId: string, scope?: 'default' | 'chat') => void
  getDownloadPath: () => Promise<string>
  setDownloadPath: (path: string) => Promise<boolean>
  selectDownloadPath: () => Promise<string | null>
  openDownloadFolder: (filePath: string) => Promise<boolean>
  deleteDownloadFile: (filePath: string) => Promise<boolean>
  onDownloadStarted: (
    callback: (data: { name: string; recordId: string; url?: string }) => void
  ) => void
  onDownloadProgress: (callback: (data: DownloadProgressData) => void) => void
  onDownloadComplete: (callback: (data: DownloadCompleteData) => void) => void
  onDownloadError: (callback: (data: DownloadErrorData) => void) => void
  onNewDownloadUrl: (callback: (url: string) => void) => void
  onNewDownloadName: (callback: (name: string) => void) => void
  removeDownloadListeners: () => void
  onWindowResizing: (callback: () => void) => void
  onWindowResized: (callback: () => void) => void
  removeResizeListeners: () => void
  getTheme: () => Promise<'light' | 'dark'>
  setTheme: (themeMode: 'auto' | 'light' | 'dark') => void
  saveCredentials: (username: string, password: string) => Promise<boolean>
  loadCredentials: () => Promise<{ username: string; password: string } | null>
  clearCredentials: () => Promise<boolean>
  opencodeStatus: (port?: number) => Promise<{ status: string; port: number; url: string }>
  opencodeStartService: (port?: number) => Promise<{ success: boolean; error?: string }>
  opencodeNetworkDiagnostics: (port?: number) => Promise<{
    port: number
    localUrl: string
    lanHosts: string[]
    lanUrls: string[]
    probes: {
      url: string
      ok: boolean
      status?: number
      error?: string
    }[]
    bindAddress: string
    firewallHint: string
  }>
  opencodeRelayStart: (options: {
    backendUrl: string
    token: string
    deviceId?: string
    opencodeUrl?: string
    opencodePort?: number
  }) => Promise<{
    connected: boolean
    connecting: boolean
    deviceId: string
    backendUrl: string
    lanUrl: string
    opencodeUrl: string
    error?: string
  }>
  opencodeRelayStop: () => Promise<{
    connected: boolean
    connecting: boolean
    deviceId: string
    backendUrl: string
    lanUrl: string
    opencodeUrl: string
    error?: string
  }>
  opencodeRelayStatus: () => Promise<{
    connected: boolean
    connecting: boolean
    deviceId: string
    backendUrl: string
    lanUrl: string
    opencodeUrl: string
    error?: string
  }>
  agentStatus: () => Promise<AgentServiceStatus>
  agentStart: () => Promise<AgentServiceStatus & { success: boolean }>
  agentStop: () => Promise<AgentServiceStatus>
  agentRestart: () => Promise<AgentServiceStatus & { success: boolean }>
  agentHealth: () => Promise<AgentServiceStatus & { healthy: boolean }>
  agentOpenPath: (filePath: string) => Promise<boolean>
  agentProvider: () => Promise<AgentProviderInfo | null>
  agentProviderBalance: () => Promise<AgentProviderBalanceInfo>
  agentConfigureProvider: (config: {
    name?: string
    apiKey?: string
    baseUrl?: string
    model?: string
  }) => Promise<AgentProviderInfo | null>
  agentConfigureSavedProvider: () => Promise<AgentProviderInfo | null>
  agentClearProviderConfig: () => Promise<boolean>
  agentTools: () => Promise<AgentToolItem[]>
  agentSkills: (workspace?: string) => Promise<AgentSkillItem[]>
  agentSkill: (name: string, workspace?: string) => Promise<AgentSkillDocument | null>
  agentAgents: (workspace?: string) => Promise<AgentDefinitionListResult>
  agentAgent: (name: string, workspace?: string) => Promise<AgentDefinitionItem | null>
  agentSaveAgent: (payload: Partial<AgentDefinitionItem>) => Promise<AgentDefinitionItem | null>
  agentDeleteAgent: (name: string) => Promise<boolean>
  agentExportAgent: (
    name: string,
    format: 'json' | 'md'
  ) => Promise<AgentDefinitionExportResult | null>
  agentDoctor: () => Promise<AgentDoctorReport | null>
  agentTaskJobs: (status?: AgentTaskJobStatus) => Promise<AgentTaskJobListResult>
  agentTaskJob: (jobId: string) => Promise<AgentTaskJobItem | null>
  agentCancelTaskJob: (jobId: string, reason?: string) => Promise<AgentTaskJobActionResult | null>
  agentWaitTaskJob: (jobId: string, timeoutMs?: number) => Promise<AgentTaskJobActionResult | null>
  agentConversations: () => Promise<AgentConversationInfo[]>
  agentConversationHistory: (conversationId: string) => Promise<AgentConversationMessage[]>
  agentMemoryList: (workspace?: string) => Promise<AgentMemoryOverview | null>
  agentMemoryRead: (docId: string, workspace?: string) => Promise<AgentMemoryDoc | null>
  agentMemoryWrite: (
    docId: string,
    body: string,
    workspace?: string
  ) => Promise<AgentMemoryDoc | null>
  agentMemoryQuickAdd: (payload: {
    note: string
    docId?: string
    workspace?: string
  }) => Promise<AgentMemoryDoc | null>
  agentListProviders: () => Promise<{ records: Api.AiManage.ProviderItem[]; total: number }>
  agentCreateProvider: (payload: Api.AiManage.ProviderCreate) => Promise<Api.AiManage.ProviderItem>
  agentUpdateProvider: (
    providerId: string,
    payload: Api.AiManage.ProviderUpdate
  ) => Promise<Api.AiManage.ProviderItem | null>
  agentDeleteProvider: (providerId: string) => Promise<boolean>
  agentListApiKeys: (
    params?: Api.AiManage.ApiKeySearchParams
  ) => Promise<{ records: Api.AiManage.ApiKeyItem[]; total: number }>
  agentCreateApiKey: (payload: Api.AiManage.ApiKeyCreate) => Promise<Api.AiManage.ApiKeyItem>
  agentUpdateApiKey: (
    keyId: string,
    payload: Api.AiManage.ApiKeyUpdate
  ) => Promise<Api.AiManage.ApiKeyItem | null>
  agentDeleteApiKey: (keyId: string) => Promise<boolean>
  agentSetDefaultApiKey: (keyId: string) => Promise<boolean>
  loadLocalChatMessages: (
    userId: string,
    conversationId: string
  ) => Promise<{
    conversationId: string
    messages: LocalChatMessage[]
    syncedAt?: string
  }>
  saveLocalChatMessages: (
    userId: string,
    payload: {
      conversationId: string
      messages: LocalChatMessage[]
      syncedAt?: string
    }
  ) => Promise<{
    conversationId: string
    messages: LocalChatMessage[]
    syncedAt?: string
  }>
  upsertLocalChatMessage: (
    userId: string,
    message: LocalChatMessage
  ) => Promise<{
    conversationId: string
    messages: LocalChatMessage[]
    syncedAt?: string
  }>
  listLocalAiConversations: (
    userId: string,
    params?: { contextType?: string; contextId?: string; sortOrder?: string }
  ) => Promise<{ records: LocalAiConversation[]; total: number }>
  createLocalAiConversation: (
    userId: string,
    payload: { contextType: string; contextId?: string; title?: string }
  ) => Promise<LocalAiConversation>
  updateLocalAiConversationTitle: (
    userId: string,
    conversationId: string,
    title: string
  ) => Promise<LocalAiConversation | null>
  deleteLocalAiConversation: (userId: string, conversationId: string) => Promise<boolean>
  listLocalAiMessages: (
    userId: string,
    conversationId: string
  ) => Promise<{ records: LocalAiMessage[]; total: number }>
  saveLocalAiMessages: (
    userId: string,
    conversationId: string,
    messages: LocalAiMessage[]
  ) => Promise<{ records: LocalAiMessage[]; total: number }>
  upsertLocalAiMessage: (
    userId: string,
    message: LocalAiMessage
  ) => Promise<{ records: LocalAiMessage[]; total: number }>
  deleteLocalAiMessage: (
    userId: string,
    conversationId: string,
    messageId: string
  ) => Promise<{ records: LocalAiMessage[]; total: number }>
  listLocalAiEvents: (
    userId: string,
    conversationId: string
  ) => Promise<{ records: LocalAiEvent[]; total: number }>
  saveLocalAiEvents: (
    userId: string,
    conversationId: string,
    events: LocalAiEvent[]
  ) => Promise<{ records: LocalAiEvent[]; total: number }>
  appendLocalAiEvent: (
    userId: string,
    event: LocalAiEvent
  ) => Promise<{ records: LocalAiEvent[]; total: number }>
  exportLocalAiConversationMarkdown: (payload: {
    name: string
    content: string
  }) => Promise<{ recordId: string; name: string; filePath: string }>
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
