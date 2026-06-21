import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'http'
import { randomBytes } from 'crypto'
import { readFile, stat } from 'fs/promises'
import { basename, isAbsolute, relative, resolve } from 'path'
import { sshSessionManager } from './ssh-session-manager'

const MAX_LOCAL_UPLOAD_BYTES = 256 * 1024 * 1024

interface BridgeRequest {
  action?: string
  sessionId?: string
  command?: string
  timeoutMs?: number
  visible?: boolean
  path?: string
  maxBytes?: number
  localPath?: string
  remotePath?: string
  allowedLocalRoots?: string[]
}

export class SshAgentBridge {
  private server: Server | null = null
  private host = '127.0.0.1'
  private port = 0
  private readonly token = randomBytes(24).toString('hex')

  get baseUrl(): string {
    return this.port ? `http://${this.host}:${this.port}` : ''
  }

  get authToken(): string {
    return this.token
  }

  async start(): Promise<void> {
    if (this.server) return

    this.server = createServer((request, response) => {
      void this.handleRequest(request, response)
    })

    await new Promise<void>((resolve, reject) => {
      this.server?.once('error', reject)
      this.server?.listen(0, this.host, () => {
        const address = this.server?.address()
        this.port = typeof address === 'object' && address?.port ? address.port : 0
        this.server?.off('error', reject)
        resolve()
      })
    })
  }

  stop(): void {
    this.server?.close()
    this.server = null
    this.port = 0
  }

  private async handleRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
    try {
      if (request.method !== 'POST') {
        this.sendJson(response, 405, { code: 405, msg: 'method not allowed', data: null })
        return
      }

      if (request.headers.authorization !== `Bearer ${this.token}`) {
        this.sendJson(response, 401, { code: 401, msg: 'unauthorized', data: null })
        return
      }

      const payload = await this.readJsonBody(request)
      const data = await this.dispatch(payload)
      this.sendJson(response, 200, { code: 200, msg: 'success', data })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.sendJson(response, 500, { code: 500, msg: message, data: null })
    }
  }

  private async dispatch(payload: BridgeRequest): Promise<unknown> {
    const sessionId = String(payload.sessionId || '').trim()
    if (!sessionId) throw new Error('sessionId 不能为空')

    switch (payload.action) {
      case 'session_info':
        return sshSessionManager.getSessionInfo(sessionId)
      case 'execute_command':
        return payload.visible
          ? await sshSessionManager.execCommandVisible(
              sessionId,
              payload.command || '',
              payload.timeoutMs
            )
          : await sshSessionManager.execCommand(sessionId, payload.command || '', payload.timeoutMs)
      case 'server_info':
        return await sshSessionManager.execCommand(
          sessionId,
          'echo "=== 主机名 ===" && hostname && echo "=== 系统信息 ===" && uname -a && echo "=== 运行时间 ===" && uptime && echo "=== 内核版本 ===" && cat /proc/version 2>/dev/null || uname -r',
          payload.timeoutMs
        )
      case 'system_status':
        return await sshSessionManager.getMonitorSnapshot(sessionId)
      case 'list_directory':
        return await sshSessionManager.listDirectory(sessionId, payload.path || '/')
      case 'read_file':
        return await sshSessionManager.readTextFile(sessionId, payload.path || '', payload.maxBytes)
      case 'list_processes':
        return (await sshSessionManager.getMonitorSnapshot(sessionId)).processes
      case 'firewall_info':
        return await sshSessionManager.getFirewallInfo(sessionId)
      case 'upload_local_file':
        return await this.uploadLocalFile(sessionId, payload)
      default:
        throw new Error(`不支持的 SSH Agent 动作：${payload.action || ''}`)
    }
  }

  private async uploadLocalFile(
    sessionId: string,
    payload: BridgeRequest
  ): Promise<Record<string, unknown>> {
    const rawLocalPath = String(payload.localPath || '').trim()
    const remotePath = String(payload.remotePath || '')
      .trim()
      .replace(/\\/g, '/')
    if (!rawLocalPath) throw new Error('localPath 不能为空')
    if (!remotePath) throw new Error('remotePath 不能为空')
    const localPath = resolve(rawLocalPath)
    this.assertLocalPathAllowed(localPath, payload.allowedLocalRoots)

    const info = await stat(localPath)
    if (info.isDirectory()) throw new Error('暂不支持上传目录，请选择具体文件')
    if (info.size > MAX_LOCAL_UPLOAD_BYTES) {
      throw new Error(`文件过大：${info.size} bytes，最大允许 ${MAX_LOCAL_UPLOAD_BYTES} bytes`)
    }

    const data = await readFile(localPath)
    await sshSessionManager.uploadFile(sessionId, remotePath, data.toString('base64'))
    return {
      success: true,
      name: basename(localPath),
      localPath,
      remotePath,
      size: data.length
    }
  }

  private assertLocalPathAllowed(localPath: string, allowedLocalRoots?: string[]): void {
    const roots = Array.isArray(allowedLocalRoots)
      ? allowedLocalRoots.map((item) => resolve(String(item || '').trim())).filter(Boolean)
      : []
    if (!roots.length) {
      throw new Error('未配置 SSH 本机文件允许目录，拒绝读取本机文件')
    }
    const allowed = roots.some((root) => {
      const relativePath = relative(root, localPath)
      return (
        relativePath === '' ||
        Boolean(relativePath && !relativePath.startsWith('..') && !isAbsolute(relativePath))
      )
    })
    if (!allowed) {
      throw new Error(`本机文件不在允许目录内：${localPath}`)
    }
  }

  private async readJsonBody(request: IncomingMessage): Promise<BridgeRequest> {
    let text = ''
    for await (const chunk of request) {
      text += chunk.toString('utf8')
      if (Buffer.byteLength(text, 'utf8') > 1024 * 1024) {
        throw new Error('请求体过大')
      }
    }
    return text.trim() ? (JSON.parse(text) as BridgeRequest) : {}
  }

  private sendJson(
    response: ServerResponse,
    status: number,
    payload: { code: number; msg: string; data: unknown }
  ): void {
    response.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': 'http://localhost'
    })
    response.end(JSON.stringify(payload))
  }
}

export const sshAgentBridge = new SshAgentBridge()
