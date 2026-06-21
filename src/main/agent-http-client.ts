export interface AgentEnvelope<T = unknown> {
  code?: number
  msg?: string
  data?: T
}

export interface AgentHttpErrorOptions {
  status: number
  message: string
  code?: number
  data?: unknown
}

export class AgentHttpError extends Error {
  status: number
  code?: number
  data?: unknown

  constructor(options: AgentHttpErrorOptions) {
    super(options.message)
    this.name = 'AgentHttpError'
    this.status = options.status
    this.code = options.code
    this.data = options.data
  }
}

export function getAgentSecurityToken(env: NodeJS.ProcessEnv = process.env): string {
  return String(env.NUIST_AGENT_TOKEN || '').trim()
}

export function normalizeAgentErrorMessage(status: number, message?: string): string {
  const detail = String(message || '').trim()
  if (status === 400) return detail || 'Agent 请求格式不正确，请检查输入内容'
  if (status === 401) return 'Agent 认证失败，请检查本地 Agent token 配置'
  if (status === 413) return '请求内容过大，请减少历史上下文、附件或长文本'
  if (status === 429) return 'Agent 请求过于频繁，请稍后再试'
  if (detail) return detail
  return `Agent 请求失败：${status}`
}

export function buildAgentHeaders(
  initHeaders?: HeadersInit,
  token = getAgentSecurityToken()
): Headers {
  const headers = new Headers(initHeaders)
  if (token && !headers.has('authorization')) {
    headers.set('authorization', `Bearer ${token}`)
  }
  return headers
}

async function readAgentEnvelope<T>(response: Response): Promise<AgentEnvelope<T> | null> {
  const text = await response.text().catch(() => '')
  if (!text) return null
  try {
    return JSON.parse(text) as AgentEnvelope<T>
  } catch {
    return { msg: text }
  }
}

export async function requestAgentJson<T>(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
  token = getAgentSecurityToken()
): Promise<T> {
  const url = `${baseUrl.replace(/\/+$/, '')}${path}`
  const response = await fetch(url, {
    ...init,
    headers: buildAgentHeaders(init.headers, token)
  })
  const payload = await readAgentEnvelope<T>(response)
  if (!response.ok || payload?.code !== 200) {
    const message = normalizeAgentErrorMessage(response.status, payload?.msg)
    throw new AgentHttpError({
      status: response.status,
      code: payload?.code,
      data: payload?.data,
      message
    })
  }
  return payload.data as T
}

export async function requestAgentResponse(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
  token = getAgentSecurityToken()
): Promise<Response> {
  const url = `${baseUrl.replace(/\/+$/, '')}${path}`
  const response = await fetch(url, {
    ...init,
    headers: buildAgentHeaders(init.headers, token)
  })
  if (!response.ok) {
    const payload = await readAgentEnvelope(response)
    const message = normalizeAgentErrorMessage(response.status, payload?.msg)
    throw new AgentHttpError({
      status: response.status,
      code: payload?.code,
      data: payload?.data,
      message
    })
  }
  return response
}
