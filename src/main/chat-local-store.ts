import { app, safeStorage } from 'electron'
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { createHash } from 'crypto'

export interface LocalChatMessage {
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

export interface LocalChatConversationPayload {
  conversationId: string
  messages: LocalChatMessage[]
  syncedAt?: string
}

export interface LocalAiConversation {
  id: string
  title: string
  contextType: string
  contextId?: string
  mode?: 'chat' | 'project'
  workspace?: string
  workspaceName?: string
  createdAt: string
  updatedAt: string
}

export interface LocalAiMessage {
  id: string
  conversationId: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  segments?: unknown[]
  citations?: unknown[]
  [key: string]: unknown
}

export interface LocalAiEvent {
  id: string
  conversationId: string
  type: string
  data: unknown
  createdAt: string
}

interface LocalChatConversationFile {
  version: number
  conversationId: string
  syncedAt: string
  messages: LocalChatMessage[]
}

const STORE_VERSION = 1

function getStoreDir(userId: string): string {
  const safeUserId = sanitizeSegment(userId || 'anonymous')
  return join(app.getPath('userData'), 'chat-store', safeUserId, 'messages')
}

function getAiStoreDir(userId: string): string {
  const safeUserId = sanitizeSegment(userId || 'anonymous')
  return join(app.getPath('userData'), 'ai-agent-store', safeUserId)
}

function getAiConversationIndexPath(userId: string): string {
  return join(getAiStoreDir(userId), 'conversations.enc')
}

function getAiConversationMessagePath(userId: string, conversationId: string): string {
  const hashedConversationId = createHash('sha256').update(String(conversationId)).digest('hex')
  return join(getAiStoreDir(userId), 'messages', `${hashedConversationId}.enc`)
}

function getAiConversationEventPath(userId: string, conversationId: string): string {
  const hashedConversationId = createHash('sha256').update(String(conversationId)).digest('hex')
  return join(getAiStoreDir(userId), 'events', `${hashedConversationId}.enc`)
}

function sanitizeSegment(value: string): string {
  return String(value || '')
    .replace(/[<>:"/\\|?*\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function getConversationPath(userId: string, conversationId: string): string {
  const hashedConversationId = createHash('sha256').update(String(conversationId)).digest('hex')
  return join(getStoreDir(userId), `${hashedConversationId}.enc`)
}

function encryptText(text: string): Buffer {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('系统安全存储不可用，已跳过本地聊天缓存写入')
  }
  return safeStorage.encryptString(text)
}

function decryptText(data: Buffer): string {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('系统安全存储不可用，已跳过本地聊天缓存读取')
  }
  return safeStorage.decryptString(data)
}

function normalizeMessages(messages: LocalChatMessage[]): LocalChatMessage[] {
  const messageMap = new Map<string, LocalChatMessage>()
  for (const message of messages || []) {
    if (!message?.id) continue
    messageMap.set(String(message.id), {
      ...message,
      id: String(message.id),
      conversationId: String(message.conversationId || ''),
      content: message.content || '',
      contentType: message.contentType || 'text'
    })
  }
  return Array.from(messageMap.values()).sort((a, b) => {
    const aTime = a.createdAt || a.time || ''
    const bTime = b.createdAt || b.time || ''
    return aTime.localeCompare(bTime)
  })
}

export function loadLocalChatMessages(
  userId: string,
  conversationId: string
): LocalChatConversationPayload {
  if (!userId || !conversationId) {
    return { conversationId, messages: [] }
  }

  const filePath = getConversationPath(userId, conversationId)
  if (!existsSync(filePath)) {
    return { conversationId, messages: [] }
  }

  try {
    const raw = readFileSync(filePath)
    const decrypted = decryptText(raw)
    const data = JSON.parse(decrypted) as LocalChatConversationFile
    return {
      conversationId,
      messages: normalizeMessages(data.messages || []),
      syncedAt: data.syncedAt || ''
    }
  } catch {
    return { conversationId, messages: [] }
  }
}

export function saveLocalChatMessages(
  userId: string,
  payload: LocalChatConversationPayload
): LocalChatConversationPayload {
  const conversationId = payload.conversationId
  if (!userId || !conversationId) {
    return { conversationId, messages: [] }
  }

  const storeDir = getStoreDir(userId)
  if (!existsSync(storeDir)) {
    mkdirSync(storeDir, { recursive: true })
  }

  const messages = normalizeMessages(payload.messages || [])
  const data: LocalChatConversationFile = {
    version: STORE_VERSION,
    conversationId,
    syncedAt: payload.syncedAt || new Date().toISOString(),
    messages
  }
  const encrypted = encryptText(JSON.stringify(data))
  writeFileSync(getConversationPath(userId, conversationId), encrypted)

  return {
    conversationId,
    messages,
    syncedAt: data.syncedAt
  }
}

export function upsertLocalChatMessage(
  userId: string,
  message: LocalChatMessage
): LocalChatConversationPayload {
  const conversationId = message.conversationId
  const current = loadLocalChatMessages(userId, conversationId)
  return saveLocalChatMessages(userId, {
    conversationId,
    messages: [...current.messages, message],
    syncedAt: new Date().toISOString()
  })
}

function readEncryptedJson<T>(filePath: string, fallback: T): T {
  if (!existsSync(filePath)) return fallback
  try {
    return JSON.parse(decryptText(readFileSync(filePath))) as T
  } catch {
    return fallback
  }
}

function writeEncryptedJson(filePath: string, data: unknown): void {
  const dir = dirname(filePath)
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  writeFileSync(filePath, encryptText(JSON.stringify(data)))
}

function loadAiConversationIndex(userId: string): LocalAiConversation[] {
  return readEncryptedJson<LocalAiConversation[]>(getAiConversationIndexPath(userId), [])
}

function saveAiConversationIndex(userId: string, conversations: LocalAiConversation[]): void {
  writeEncryptedJson(getAiConversationIndexPath(userId), conversations)
}

function normalizeAiMessages(messages: LocalAiMessage[]): LocalAiMessage[] {
  const messageMap = new Map<string, LocalAiMessage>()
  for (const message of messages || []) {
    if (!message?.id) continue
    const normalizedMessage: LocalAiMessage = {
      ...message,
      id: String(message.id),
      conversationId: String(message.conversationId || ''),
      role: message.role === 'user' ? 'user' : 'assistant',
      content: String(message.content || ''),
      createdAt: String(message.createdAt || new Date().toISOString())
    }
    const current = messageMap.get(normalizedMessage.id)
    const hasTrace =
      Array.isArray(normalizedMessage.agentEvents) ||
      Boolean((normalizedMessage.runTrace as { events?: unknown[] } | undefined)?.events?.length)
    if (
      !current ||
      normalizedMessage.content.length >= String(current.content || '').length ||
      (Array.isArray(normalizedMessage.segments) && normalizedMessage.segments.length) ||
      hasTrace
    ) {
      messageMap.set(normalizedMessage.id, normalizedMessage)
    }
  }
  return Array.from(messageMap.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

function normalizeAiEvents(events: LocalAiEvent[]): LocalAiEvent[] {
  const eventMap = new Map<string, LocalAiEvent>()
  for (const event of events || []) {
    if (!event?.id) continue
    eventMap.set(String(event.id), {
      id: String(event.id),
      conversationId: String(event.conversationId || ''),
      type: String(event.type || ''),
      data: event.data ?? null,
      createdAt: String(event.createdAt || new Date().toISOString())
    })
  }
  return Array.from(eventMap.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

function normalizeWorkspacePath(path: string): string {
  return String(path || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/\/+$/, '')
}

function getWorkspaceName(path: string): string {
  const normalized = normalizeWorkspacePath(path)
  return normalized.split('/').filter(Boolean).pop() || normalized || ''
}

function buildConversationWorkspacePatch(
  payload: { mode?: string; workspace?: string; workspaceName?: string } = {}
): Partial<LocalAiConversation> {
  const workspace = normalizeWorkspacePath(payload.workspace || '')
  const mode =
    payload.mode === 'project' || (payload.mode === 'agent' && workspace) || workspace
      ? 'project'
      : payload.mode === 'chat'
        ? 'chat'
        : undefined

  return {
    ...(mode ? { mode } : {}),
    ...(mode === 'chat'
      ? {
          workspace: undefined,
          workspaceName: undefined
        }
      : {}),
    ...(workspace
      ? {
          workspace,
          workspaceName: String(payload.workspaceName || getWorkspaceName(workspace)).trim()
        }
      : {})
  }
}

function readWorkspaceFromRunEvent(event: unknown): string {
  if (!event || typeof event !== 'object') return ''
  const record = event as Record<string, unknown>
  const data = record.data && typeof record.data === 'object'
    ? (record.data as Record<string, unknown>)
    : {}
  if (record.type === 'run.metadata') {
    return normalizeWorkspacePath(String(data.workspace || ''))
  }
  const traceEvent = data.event && typeof data.event === 'object'
    ? (data.event as Record<string, unknown>)
    : null
  if (record.type === 'assistant.trace.event' && traceEvent?.type === 'run.metadata') {
    const traceData = traceEvent.data && typeof traceEvent.data === 'object'
      ? (traceEvent.data as Record<string, unknown>)
      : {}
    return normalizeWorkspacePath(String(traceData.workspace || ''))
  }
  return ''
}

function readWorkspaceFromAiEvents(userId: string, conversationId: string): string {
  const events = readEncryptedJson<LocalAiEvent[]>(
    getAiConversationEventPath(userId, conversationId),
    []
  )
  for (const event of events || []) {
    const workspace = readWorkspaceFromRunEvent(event)
    if (workspace) return workspace
  }
  return ''
}

function readWorkspaceFromAiMessages(userId: string, conversationId: string): string {
  const messages = readEncryptedJson<LocalAiMessage[]>(
    getAiConversationMessagePath(userId, conversationId),
    []
  )
  for (const message of messages || []) {
    const workspace = normalizeWorkspacePath(String(message.workspace || ''))
    if (workspace) return workspace
    const runMeta = message.runMeta && typeof message.runMeta === 'object'
      ? (message.runMeta as Record<string, unknown>)
      : {}
    const runMetaWorkspace = normalizeWorkspacePath(String(runMeta.workspace || ''))
    if (runMetaWorkspace) return runMetaWorkspace
    const eventSources = [
      Array.isArray(message.agentEvents) ? message.agentEvents : [],
      Array.isArray((message.runTrace as { events?: unknown[] } | undefined)?.events)
        ? (message.runTrace as { events?: unknown[] }).events
        : []
    ].flat()
    for (const event of eventSources) {
      const eventWorkspace = readWorkspaceFromRunEvent(event)
      if (eventWorkspace) return eventWorkspace
    }
  }
  return ''
}

function readWorkspaceFromConversationFiles(userId: string, conversationId: string): string {
  return (
    readWorkspaceFromAiEvents(userId, conversationId) ||
    readWorkspaceFromAiMessages(userId, conversationId)
  )
}

function hydrateConversationWorkspaceFromEvents(
  userId: string,
  conversations: LocalAiConversation[]
): LocalAiConversation[] {
  let changed = false
  const next = conversations.map((conversation) => {
    if (conversation.workspace || conversation.mode === 'chat') return conversation
    const workspace = readWorkspaceFromConversationFiles(userId, conversation.id)
    if (!workspace) return conversation
    changed = true
    return {
      ...conversation,
      mode: 'project' as const,
      workspace,
      workspaceName: getWorkspaceName(workspace) || conversation.workspaceName
    }
  })
  if (changed) saveAiConversationIndex(userId, next)
  return next
}

export function listLocalAiConversations(
  userId: string,
  params: { contextType?: string; contextId?: string; sortOrder?: string } = {}
): { records: LocalAiConversation[]; total: number } {
  const records = hydrateConversationWorkspaceFromEvents(userId, loadAiConversationIndex(userId))
    .filter((conversation) => {
      if (params.contextType && conversation.contextType !== params.contextType) return false
      if (params.contextId && conversation.contextId !== params.contextId) return false
      return true
    })
    .sort((a, b) => {
      if (params.sortOrder === 'time-asc') return a.updatedAt.localeCompare(b.updatedAt)
      if (params.sortOrder === 'title') return a.title.localeCompare(b.title)
      return b.updatedAt.localeCompare(a.updatedAt)
    })
  return { records, total: records.length }
}

export function createLocalAiConversation(
  userId: string,
  payload: {
    contextType: string
    contextId?: string
    title?: string
    mode?: string
    workspace?: string
    workspaceName?: string
  }
): LocalAiConversation {
  const now = new Date().toISOString()
  const conversation: LocalAiConversation = {
    id: `local-ai-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: payload.title || '新会话',
    contextType: payload.contextType || 'global',
    contextId: payload.contextId,
    ...buildConversationWorkspacePatch(payload),
    createdAt: now,
    updatedAt: now
  }
  const conversations = loadAiConversationIndex(userId)
  saveAiConversationIndex(userId, [conversation, ...conversations])
  writeEncryptedJson(getAiConversationEventPath(userId, conversation.id), [])
  return conversation
}

export function updateLocalAiConversationTitle(
  userId: string,
  conversationId: string,
  title: string
): LocalAiConversation | null {
  const conversations = loadAiConversationIndex(userId)
  const index = conversations.findIndex((conversation) => conversation.id === conversationId)
  if (index === -1) return null
  conversations[index] = {
    ...conversations[index],
    title: title.trim() || conversations[index].title,
    updatedAt: new Date().toISOString()
  }
  saveAiConversationIndex(userId, conversations)
  return conversations[index]
}

export function updateLocalAiConversationMeta(
  userId: string,
  conversationId: string,
  payload: { mode?: string; workspace?: string; workspaceName?: string }
): LocalAiConversation | null {
  const conversations = loadAiConversationIndex(userId)
  const index = conversations.findIndex((conversation) => conversation.id === conversationId)
  if (index === -1) return null
  const patch = buildConversationWorkspacePatch(payload)
  if (!Object.keys(patch).length) return conversations[index]
  conversations[index] = {
    ...conversations[index],
    ...patch,
    updatedAt: new Date().toISOString()
  }
  saveAiConversationIndex(userId, conversations)
  return conversations[index]
}

export function deleteLocalAiConversation(userId: string, conversationId: string): boolean {
  const conversations = loadAiConversationIndex(userId)
  const next = conversations.filter((conversation) => conversation.id !== conversationId)
  saveAiConversationIndex(userId, next)
  const messagePath = getAiConversationMessagePath(userId, conversationId)
  if (existsSync(messagePath)) {
    try {
      unlinkSync(messagePath)
    } catch {}
  }
  const eventPath = getAiConversationEventPath(userId, conversationId)
  if (existsSync(eventPath)) {
    try {
      unlinkSync(eventPath)
    } catch {}
  }
  return next.length !== conversations.length
}

export function loadLocalAiEvents(
  userId: string,
  conversationId: string
): { records: LocalAiEvent[]; total: number } {
  const events = readEncryptedJson<LocalAiEvent[]>(
    getAiConversationEventPath(userId, conversationId),
    []
  )
  const records = normalizeAiEvents(events)
  return { records, total: records.length }
}

export function saveLocalAiEvents(
  userId: string,
  conversationId: string,
  events: LocalAiEvent[]
): { records: LocalAiEvent[]; total: number } {
  const records = normalizeAiEvents(events)
  writeEncryptedJson(getAiConversationEventPath(userId, conversationId), records)
  touchLocalAiConversation(userId, conversationId)
  return { records, total: records.length }
}

export function appendLocalAiEvent(
  userId: string,
  event: LocalAiEvent
): { records: LocalAiEvent[]; total: number } {
  const current = loadLocalAiEvents(userId, event.conversationId).records
  return saveLocalAiEvents(userId, event.conversationId, [...current, event])
}

export function loadLocalAiMessages(
  userId: string,
  conversationId: string
): { records: LocalAiMessage[]; total: number } {
  const messages = readEncryptedJson<LocalAiMessage[]>(
    getAiConversationMessagePath(userId, conversationId),
    []
  )
  const records = normalizeAiMessages(messages)
  return { records, total: records.length }
}

export function saveLocalAiMessages(
  userId: string,
  conversationId: string,
  messages: LocalAiMessage[]
): { records: LocalAiMessage[]; total: number } {
  const records = normalizeAiMessages(messages)
  writeEncryptedJson(getAiConversationMessagePath(userId, conversationId), records)
  touchLocalAiConversation(userId, conversationId)
  return { records, total: records.length }
}

export function upsertLocalAiMessage(
  userId: string,
  message: LocalAiMessage
): { records: LocalAiMessage[]; total: number } {
  const current = loadLocalAiMessages(userId, message.conversationId).records
  const next = current.filter((item) => item.id !== message.id)
  return saveLocalAiMessages(userId, message.conversationId, [...next, message])
}

export function deleteLocalAiMessage(
  userId: string,
  conversationId: string,
  messageId: string
): { records: LocalAiMessage[]; total: number } {
  const current = loadLocalAiMessages(userId, conversationId).records
  return saveLocalAiMessages(
    userId,
    conversationId,
    current.filter((message) => message.id !== messageId)
  )
}

function touchLocalAiConversation(userId: string, conversationId: string): void {
  const conversations = loadAiConversationIndex(userId)
  const index = conversations.findIndex((conversation) => conversation.id === conversationId)
  if (index === -1) return
  conversations[index] = {
    ...conversations[index],
    updatedAt: new Date().toISOString()
  }
  saveAiConversationIndex(userId, conversations)
}
