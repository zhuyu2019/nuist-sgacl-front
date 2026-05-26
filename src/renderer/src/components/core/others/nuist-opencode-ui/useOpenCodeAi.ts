const API_BASE = 'http://127.0.0.1:4096'

let authHeader = ''

type RequestBody = Record<string, unknown> | unknown[] | string | number | boolean | null

interface RequestOptions {
  method?: string
  body?: RequestBody
  directory?: string
}

export interface OpenCodePartUpdate {
  id?: string
  type?: string
  text?: string
}

export interface OpenCodeSessionItem {
  id: string
  title?: string
  slug?: string
  time?: {
    created?: number
    updated?: number
    completed?: boolean
  }
}

export interface OpenCodeModelItem {
  key: string
  providerId: string
  providerName: string
  id: string
  name: string
  status?: string
  context?: number
  output?: number
}

export interface OpenCodeFileItem {
  name: string
  path: string
  absolute?: string
  type: string
  ignored?: boolean
}

interface OpenCodeModelSource {
  id?: string
  name?: string
  status?: string
  providerID?: string
  limit?: {
    context?: number
    output?: number
  }
}

interface OpenCodeProviderSource {
  id?: string
  name?: string
  models?: Record<string, OpenCodeModelSource>
}

interface OpenCodeConfigResponse {
  provider?: Record<string, OpenCodeProviderSource>
}

interface OpenCodeProviderListResponse {
  providers?: OpenCodeProviderSource[]
  default?: Record<string, string>
}

interface OpenCodeEventPayload {
  type?: string
  properties?: {
    sessionID?: string
    sessionId?: string
    delta?: string
    field?: string
    partID?: string
    part?: OpenCodePartUpdate
    finish?: boolean | string
    error?: string
    status?: { type?: string } | string
    message?: string
    info?: { role?: string }
  }
}

interface OpenCodeEvent {
  payload?: OpenCodeEventPayload
  // 直接格式（无 payload 包裹）
  type?: string
  sessionID?: string
  sessionId?: string
  properties?: Record<string, unknown>
  delta?: string
  field?: string
  partID?: string
  part?: OpenCodePartUpdate
  finish?: boolean | string
  error?: string
  status?: { type?: string } | string
  message?: string
}

export function setAuth(username: string, password: string): void {
  authHeader = 'Basic ' + btoa(`${username || 'opencode'}:${password}`)
}

async function request<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(authHeader ? { Authorization: authHeader } : {})
  }
  if (options?.directory) {
    headers['x-opencode-directory'] = encodeURIComponent(options.directory)
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method: options?.method || 'GET',
    headers,
    body: options?.body ? JSON.stringify(options.body) : undefined
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`${res.status}: ${text || res.statusText}`)
  }
  if (res.status === 204 || res.headers.get('content-length') === '0') return undefined as T
  return res.json() as Promise<T>
}

export async function testConnection(): Promise<boolean> {
  try {
    await request('/project/current')
    return true
  } catch {
    return false
  }
}

export async function createSession(directory?: string): Promise<{ id: string }> {
  return request('/session', { method: 'POST', body: directory ? { directory } : {}, directory })
}

export async function sendMessage(
  sessionId: string,
  text: string,
  directory?: string
): Promise<void> {
  const path = directory
    ? `/session/${sessionId}/prompt_async?directory=${encodeURIComponent(directory)}`
    : `/session/${sessionId}/prompt_async`
  await request(path, { method: 'POST', body: { parts: [{ type: 'text', text }] }, directory })
}

export async function executeSlashCommand(
  sessionId: string,
  command: string,
  argumentsText = '',
  directory?: string
): Promise<void> {
  const path = directory
    ? `/session/${sessionId}/command?directory=${encodeURIComponent(directory)}`
    : `/session/${sessionId}/command`
  await request(path, {
    method: 'POST',
    body: {
      command,
      arguments: argumentsText
    },
    directory
  })
}

export async function getMessages<T = unknown>(
  sessionId: string,
  directory?: string
): Promise<T[]> {
  const path = directory
    ? `/session/${sessionId}/message?limit=50&directory=${encodeURIComponent(directory)}`
    : `/session/${sessionId}/message?limit=50`
  return request(path, { directory })
}

export async function listSessions(directory: string): Promise<OpenCodeSessionItem[]> {
  const result = await request(`/session?list&directory=${encodeURIComponent(directory)}`, {
    directory
  })
  return Array.isArray(result) ? result : []
}

export async function listOpenCodeFiles(
  path: string,
  directory: string
): Promise<OpenCodeFileItem[]> {
  const result = await request<OpenCodeFileItem[]>(
    `/file?path=${encodeURIComponent(path)}&directory=${encodeURIComponent(directory)}`,
    { directory }
  )
  return Array.isArray(result) ? result : []
}

export async function fetchOpenCodeModels(): Promise<OpenCodeModelItem[]> {
  const modelMap = new Map<string, OpenCodeModelItem>()
  const addProviders = (providers: OpenCodeProviderSource[] | undefined): void => {
    for (const provider of providers || []) {
      const providerId = provider.id || ''
      if (!providerId) continue
      const providerName = provider.name || providerId
      for (const [modelKey, model] of Object.entries(provider.models || {})) {
        const modelId = model.id || modelKey
        if (!modelId) continue
        const key = `${providerId}:${modelId}`
        const existed = modelMap.get(key)
        modelMap.set(key, {
          key,
          providerId,
          providerName,
          id: modelId,
          name: model.name || existed?.name || modelId,
          status: model.status || existed?.status,
          context: model.limit?.context ?? existed?.context,
          output: model.limit?.output ?? existed?.output
        })
      }
    }
  }

  const results = await Promise.allSettled([
    request<OpenCodeProviderListResponse>('/config/providers'),
    request<OpenCodeConfigResponse>('/config')
  ])

  const providersResult = results[0]
  if (providersResult.status === 'fulfilled') {
    addProviders(providersResult.value.providers)
  }

  const configResult = results[1]
  if (configResult.status === 'fulfilled') {
    addProviders(
      Object.entries(configResult.value.provider || {}).map(([providerId, provider]) => ({
        ...provider,
        id: provider.id || providerId
      }))
    )
  }

  if (modelMap.size === 0) {
    const rejected = results.find((result) => result.status === 'rejected')
    if (rejected?.status === 'rejected') throw rejected.reason
  }

  return Array.from(modelMap.values()).sort((a, b) => {
    const providerCompare = a.providerName.localeCompare(b.providerName, 'zh-CN')
    if (providerCompare !== 0) return providerCompare
    return a.name.localeCompare(b.name, 'zh-CN')
  })
}

export interface DeltaInfo {
  field?: string
  partID?: string
}

export interface SSECallback {
  onDelta?: (text: string, info?: DeltaInfo) => void
  onPartUpdated?: (part: OpenCodePartUpdate) => void
  onDone?: () => void
  onError?: (err: Error) => void
}

export function connectSSE(
  sessionId: string,
  directory: string | undefined,
  callbacks: SSECallback
): () => void {
  const abortController = new AbortController()
  const headers: Record<string, string> = {}
  if (authHeader) headers['Authorization'] = authHeader
  if (directory) headers['x-opencode-directory'] = encodeURIComponent(directory)

  let hasDone = false
  const doneOnce = (): void => {
    if (!hasDone) {
      hasDone = true
      callbacks.onDone?.()
    }
  }

  fetch(`${API_BASE}/global/event`, { headers, signal: abortController.signal })
    .then(async (res) => {
      if (!res.ok) {
        callbacks.onError?.(new Error(`${res.status}`))
        return
      }
      const reader = res.body?.getReader()
      if (!reader) return
      const decoder = new TextDecoder()
      let buffer = ''

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue
            try {
              const raw = JSON.parse(line.slice(6)) as OpenCodeEvent
              // 兼容两种格式：{payload: {type, properties}} 和 {type, sessionID, delta, ...}
              const evtType: string = raw.payload?.type || raw.type || ''
              const props: Record<string, unknown> = raw.payload?.properties || raw.properties || {}
              const eventSessionId: string =
                (props.sessionID as string) ||
                (props.sessionId as string) ||
                (raw.sessionID as string) ||
                (raw.sessionId as string) ||
                ''
              if (eventSessionId && eventSessionId !== sessionId) continue

              const evt = evtType.toLowerCase()

              if (evt === 'message.part.delta') {
                const delta = (props.delta as string) || (raw.delta as string) || ''
                const info: DeltaInfo = {
                  field: (props.field as string) || (raw.field as string),
                  partID: (props.partID as string) || (raw.partID as string)
                }
                callbacks.onDelta?.(delta, info)
              } else if (evt === 'message.part.updated') {
                const part = (props.part as OpenCodePartUpdate) || (raw.part as OpenCodePartUpdate)
                if (part) {
                  callbacks.onPartUpdated?.(part)
                }
              } else if (evt === 'session.idle') {
                doneOnce()
              } else if (evt === 'message.updated') {
                if (props.finish || raw.finish) {
                  callbacks.onPartUpdated?.({ id: '', type: 'completed' })
                }
                if (props.error || raw.error) {
                  callbacks.onError?.(new Error((props.error as string) || (raw.error as string)))
                }
              } else if (evt === 'session.status') {
                const statusVal =
                  (props.status as { type?: string }) || (raw.status as { type?: string })
                const statusStr = typeof statusVal === 'string' ? statusVal : statusVal?.type
                if (statusStr === 'idle') {
                  doneOnce()
                }
              } else if (evt === 'session.error') {
                callbacks.onError?.(
                  new Error((props.message as string) || (raw.message as string) || '会话错误')
                )
              } else if (evt === 'message.part.completed') {
                callbacks.onPartUpdated?.({
                  id: (props.partID as string) || (raw.partID as string) || '',
                  type: 'completed'
                })
              }
            } catch {
              /* skip */
            }
          }
        }
      } catch {
        /* aborted */
      }
      doneOnce()
    })
    .catch((err) => {
      if (err.name !== 'AbortError') callbacks.onError?.(err)
    })

  return () => abortController.abort()
}
