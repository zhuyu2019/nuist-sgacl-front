import { spawn, ChildProcess } from 'child_process'
import { join } from 'path'
import { request as httpRequest } from 'http'
import { existsSync, unlinkSync } from 'fs'

const SERVER_PORT = 19789

let serverProcess: ChildProcess | null = null
let sseReconnectTimer: ReturnType<typeof setTimeout> | null = null
let readyResolve: (() => void) | null = null
let readyPromise: Promise<void> = new Promise((r) => { readyResolve = r })

const terminalDataCallbacks = new Map<string, (id: string, data: string) => void>()
const terminalExitCallbacks = new Map<string, (id: string, code: number | null) => void>()
const restoredTerminals: any[] = []

export function getRestoredTerminals(): any[] { return restoredTerminals }
export function clearRestoredTerminals(): void { restoredTerminals.length = 0 }

function getServerPath(): string {
  return join(__dirname, 'terminal-server.js')
}

function getPidFilePath(): string {
  const { app } = require('electron')
  return join(app.getPath('userData'), 'terminal-server.pid')
}

function cleanupPidFile(): void {
  const pidFile = getPidFilePath()
  try { if (existsSync(pidFile)) unlinkSync(pidFile) } catch { }
}

async function command(cmd: any): Promise<any> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(cmd)
    const options = {
      hostname: '127.0.0.1',
      port: SERVER_PORT,
      path: '/command',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
    }
    const req = httpRequest(options, (res) => {
      let body = ''
      res.on('data', (chunk) => body += chunk)
      res.on('end', () => { try { resolve(JSON.parse(body)) } catch { reject(new Error(body)) } })
    })
    req.on('error', (err) => reject(err))
    req.write(data)
    req.end()
  })
}

async function healthCheck(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = httpRequest({ hostname: '127.0.0.1', port: SERVER_PORT, path: '/health', method: 'GET' }, (res) => {
      let body = ''
      res.on('data', (chunk) => body += chunk)
      res.on('end', () => { try { resolve(JSON.parse(body).status === 'ok') } catch { resolve(false) } })
    })
    req.on('error', () => resolve(false))
    req.setTimeout(3000, () => { req.destroy(); resolve(false) })
    req.end()
  })
}

function connectSSE(): void {
  if (sseReconnectTimer) { clearTimeout(sseReconnectTimer); sseReconnectTimer = null }

  const req = httpRequest({ hostname: '127.0.0.1', port: SERVER_PORT, path: '/events', method: 'GET' }, (res) => {
    let buffer = ''

    res.on('data', (chunk: Buffer) => {
      buffer += chunk.toString()
      const lines = buffer.split('\n\n')
      buffer = lines.pop() || ''
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        try {
          const msg = JSON.parse(line.slice(6))
          handleSSEMessage(msg)
        } catch { /* skip parse errors */ }
      }
    })

    res.on('close', () => {
      sseReconnectTimer = setTimeout(() => connectSSE(), 2000)
    })

    res.on('error', () => {
      sseReconnectTimer = setTimeout(() => connectSSE(), 2000)
    })
  })

  req.on('error', () => {
    sseReconnectTimer = setTimeout(() => connectSSE(), 2000)
  })

  req.end()
}

function handleSSEMessage(msg: any): void {
  if (!msg.type) return

  if (msg.type === 'connected') {
    readyResolve?.(); readyResolve = null
    return
  }

  if (msg.type === 'sync') {
    if (msg.data && Array.isArray(msg.data)) {
      restoredTerminals.length = 0
      restoredTerminals.push(...msg.data)
    }
    return
  }

  if (msg.type === 'restored') {
    restoredTerminals.push(msg)
    return
  }

  if (msg.type === 'data') {
    const cb = terminalDataCallbacks.get(msg.id)
    cb?.(msg.id, msg.data)
    return
  }

  if (msg.type === 'exit') {
    const cb = terminalExitCallbacks.get(msg.id)
    cb?.(msg.id, msg.code)
    terminalDataCallbacks.delete(msg.id)
    terminalExitCallbacks.delete(msg.id)
    return
  }
}

export async function startServer(): Promise<void> {
  // 检查是否已有服务器在运行，有就直接连接
  if (await healthCheck()) {
    connectSSE()
    await readyPromise
    return
  }

  // 启动终端服务器（独立进程，不随 Electron 退出）
  const serverPath = getServerPath()
  const pidFile = getPidFilePath()
  const serverEnv = {
    ...process.env,
    TERMINAL_SERVER_PORT: String(SERVER_PORT),
    TERMINAL_PID_FILE: pidFile,
    ELECTRON_RUN_AS_NODE: '1'
  }

  serverProcess = spawn(process.execPath, [serverPath], {
    detached: true,
    stdio: 'ignore',
    env: serverEnv
  })
  serverProcess.unref()

  // Wait for server to be ready
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 500))
    if (await healthCheck()) {
      connectSSE()
      await readyPromise
      return
    }
  }
  throw new Error('Terminal server failed to start')
}

export function stopServer(): void {
  try { command({ type: 'shutdown' }).catch(() => {}) } catch { }
  cleanupPidFile()
}

export async function createTerminal(options: {
  id?: string; shell?: string; cwd?: string; cols?: number; rows?: number; projectId?: string
}): Promise<any> {
  return command({ type: 'create', ...options })
}

export async function writeToTerminal(id: string, data: string): Promise<any> {
  return command({ type: 'write', id, data })
}

export async function resizeTerminal(id: string, cols: number, rows: number): Promise<any> {
  return command({ type: 'resize', id, cols, rows })
}

export async function killTerminal(id: string): Promise<any> {
  return command({ type: 'kill', id })
}

export async function clearAllTerminals(): Promise<any> {
  return command({ type: 'clearAll' })
}

export async function listTerminals(projectId?: string): Promise<any> {
  return command(projectId ? { type: 'list', projectId } : { type: 'list' })
}

export function onTerminalData(id: string, cb: (id: string, data: string) => void): void {
  terminalDataCallbacks.set(id, cb)
}

export function onTerminalExit(id: string, cb: (id: string, code: number | null) => void): void {
  terminalExitCallbacks.set(id, cb)
}

export function removeTerminalCallbacks(id: string): void {
  terminalDataCallbacks.delete(id)
  terminalExitCallbacks.delete(id)
}
