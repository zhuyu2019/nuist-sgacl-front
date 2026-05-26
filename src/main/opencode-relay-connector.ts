import { hostname, networkInterfaces } from 'os'

interface RelayStartOptions {
  backendUrl: string
  token: string
  deviceId?: string
  opencodeUrl?: string
  opencodePort?: number
}

interface RelayRequestMessage {
  type: string
  requestId: string
  method?: string
  path?: string
  query?: Record<string, string>
  headers?: Record<string, string>
  body?: unknown
}

interface RelayStatus {
  connected: boolean
  connecting: boolean
  deviceId: string
  backendUrl: string
  lanUrl: string
  opencodeUrl: string
  error?: string
}

type WebSocketLike = {
  readyState: number
  send: (data: string) => void
  close: () => void
  addEventListener: (event: string, callback: (event: { data?: unknown }) => void) => void
}

const WS_OPEN = 1

function normalizeBackendWsUrl(backendUrl: string): string {
  const url = new URL(backendUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = '/api/opencode/relay/pc'
  url.search = ''
  return url.toString()
}

function appendQuery(url: string, query?: Record<string, string>): string {
  const target = new URL(url)
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') {
      target.searchParams.set(key, String(value))
    }
  })
  return target.toString()
}

function getLanHost(): string {
  const nets = networkInterfaces()
  for (const values of Object.values(nets)) {
    for (const item of values || []) {
      if (item.family === 'IPv4' && !item.internal) {
        return item.address
      }
    }
  }
  return '127.0.0.1'
}

function createDeviceId(): string {
  return `pc-${hostname().replace(/[^a-zA-Z0-9_-]/g, '-')}`
}

export class OpenCodeRelayConnector {
  private ws: WebSocketLike | null = null
  private connected = false
  private connecting = false
  private deviceId = createDeviceId()
  private backendUrl = ''
  private lanUrl = ''
  private opencodeUrl = 'http://127.0.0.1:4096'
  private token = ''
  private error = ''
  private streamControllers = new Map<string, AbortController>()

  start(options: RelayStartOptions): RelayStatus {
    this.stop()
    this.backendUrl = options.backendUrl.replace(/\/+$/, '')
    this.token = options.token
    this.deviceId = options.deviceId || this.deviceId
    this.opencodeUrl = options.opencodeUrl || `http://127.0.0.1:${options.opencodePort || 4096}`
    this.lanUrl = `http://${getLanHost()}:${options.opencodePort || 4096}`
    this.error = ''
    this.connect()
    return this.getStatus()
  }

  stop(): RelayStatus {
    this.streamControllers.forEach((controller) => controller.abort())
    this.streamControllers.clear()
    this.ws?.close()
    this.ws = null
    this.connected = false
    this.connecting = false
    return this.getStatus()
  }

  getStatus(): RelayStatus {
    return {
      connected: this.connected,
      connecting: this.connecting,
      deviceId: this.deviceId,
      backendUrl: this.backendUrl,
      lanUrl: this.lanUrl,
      opencodeUrl: this.opencodeUrl,
      error: this.error
    }
  }

  private connect(): void {
    const WebSocketCtor = globalThis.WebSocket as unknown as
      | (new (url: string) => WebSocketLike)
      | undefined
    if (!WebSocketCtor) {
      this.error = '当前运行环境不支持 WebSocket'
      return
    }

    this.connecting = true
    const wsUrl = appendQuery(normalizeBackendWsUrl(this.backendUrl), {
      token: this.token,
      deviceId: this.deviceId,
      lanUrl: this.lanUrl,
      opencodeUrl: this.opencodeUrl
    })

    const ws = new WebSocketCtor(wsUrl)
    this.ws = ws

    ws.addEventListener('open', () => {
      this.connected = true
      this.connecting = false
      this.error = ''
    })

    ws.addEventListener('close', () => {
      this.connected = false
      this.connecting = false
    })

    ws.addEventListener('error', () => {
      this.error = 'Relay 连接失败'
      this.connected = false
      this.connecting = false
    })

    ws.addEventListener('message', (event) => {
      this.handleMessage(String(event.data)).catch((error) => {
        this.send({
          type: 'opencode.response',
          requestId: '',
          error: error instanceof Error ? error.message : 'Relay 请求失败'
        })
      })
    })
  }

  private async handleMessage(raw: string): Promise<void> {
    const message = JSON.parse(raw) as RelayRequestMessage
    if (message.type === 'opencode.request') {
      await this.handleRestRequest(message)
    } else if (message.type === 'opencode.stream') {
      this.handleStreamRequest(message)
    } else if (message.type === 'opencode.stream.close') {
      this.streamControllers.get(message.requestId)?.abort()
      this.streamControllers.delete(message.requestId)
    }
  }

  private async handleRestRequest(message: RelayRequestMessage): Promise<void> {
    try {
      const url = appendQuery(`${this.opencodeUrl}${message.path || '/'}`, message.query)
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      }
      const directory = message.headers?.['x-opencode-directory']
      if (directory) headers['x-opencode-directory'] = directory
      const response = await fetch(url, {
        method: message.method || 'GET',
        headers,
        body:
          message.body === undefined || message.body === null
            ? undefined
            : typeof message.body === 'string'
              ? message.body
              : JSON.stringify(message.body)
      })
      const body = await response.text()
      this.send({
        type: 'opencode.response',
        requestId: message.requestId,
        status: response.status,
        body
      })
    } catch (error) {
      this.send({
        type: 'opencode.response',
        requestId: message.requestId,
        error: error instanceof Error ? error.message : 'OpenCode 请求失败'
      })
    }
  }

  private handleStreamRequest(message: RelayRequestMessage): void {
    const controller = new AbortController()
    this.streamControllers.set(message.requestId, controller)
    this.pipeStream(message, controller).finally(() => {
      this.streamControllers.delete(message.requestId)
    })
  }

  private async pipeStream(
    message: RelayRequestMessage,
    controller: AbortController
  ): Promise<void> {
    try {
      const url = appendQuery(
        `${this.opencodeUrl}${message.path || '/global/event'}`,
        message.query
      )
      const headers: Record<string, string> = {
        Accept: 'text/event-stream',
        'Cache-Control': 'no-cache'
      }
      const directory = message.headers?.['x-opencode-directory']
      if (directory) headers['x-opencode-directory'] = directory
      const response = await fetch(url, {
        headers,
        signal: controller.signal
      })
      const reader = response.body?.getReader()
      if (!reader) throw new Error('OpenCode SSE 响应为空')

      const decoder = new TextDecoder()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        if (chunk) {
          this.send({
            type: 'opencode.stream.chunk',
            requestId: message.requestId,
            chunk
          })
        }
      }
      this.send({ type: 'opencode.stream.end', requestId: message.requestId })
    } catch (error) {
      if (!controller.signal.aborted) {
        this.send({
          type: 'opencode.stream.error',
          requestId: message.requestId,
          error: error instanceof Error ? error.message : 'OpenCode SSE 转发失败'
        })
      }
    }
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws?.readyState === WS_OPEN) {
      this.ws.send(JSON.stringify(payload))
    }
  }
}
