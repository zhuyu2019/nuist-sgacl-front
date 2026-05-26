import { createServer, ServerResponse } from 'http'
import { writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { homedir, platform } from 'os'
import * as pty from 'node-pty'
import type { IPty } from 'node-pty'

const PORT = parseInt(process.env.TERMINAL_SERVER_PORT || '19789', 10)
const DEFAULT_SHELL = platform() === 'win32' ? 'powershell.exe' : process.env.SHELL || 'bash'
const LOG_FILE = process.env.TERMINAL_LOG_FILE || join(homedir(), '.nuist-terminal-server.log')

process.title = 'nuist-terminal-server'

function log(msg: string): void {
  const line = `[${new Date().toISOString()}] ${msg}`
  try { appendFileSync(LOG_FILE, line + '\n') } catch {}
}

log('=== SERVER START ===')
log('pid: ' + process.pid)
log('port: ' + PORT)
log('shell: ' + DEFAULT_SHELL)

process.on('exit', (code) => {
  log('=== SERVER EXIT code=' + code + ' ===')
})

process.on('uncaughtException', (err) => { log('uncaughtException: ' + err.message) })
process.on('unhandledRejection', (r) => { log('unhandledRejection: ' + String(r)) })

interface TerminalInst { id: string; projectId: string; proc: IPty; pid: number; shell: string; cwd: string }

const terminals = new Map<string, TerminalInst>()
const sseClients = new Set<ServerResponse>()

function ensureDir(fp: string): void {
  const d = dirname(fp); if (!existsSync(d)) mkdirSync(d, { recursive: true })
}

function sseSend(data: any): void {
  const msg = `data: ${JSON.stringify(data)}\n\n`
  for (const c of sseClients) { try { c.write(msg) } catch { sseClients.delete(c) } }
}

function setupPTY(inst: TerminalInst): void {
  inst.proc.onData((d) => sseSend({ type: 'data', id: inst.id, data: d }))
  inst.proc.onExit(({ exitCode }) => {
    sseSend({ type: 'exit', id: inst.id, code: exitCode ?? null })
    terminals.delete(inst.id)
  })
}

function writeJSON(res: ServerResponse, code: number, data: any): void {
  res.writeHead(code, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(data))
}

const server = createServer((req, res) => {
  const url = req.url || ''
  const method = req.method || ''

  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (method === 'OPTIONS') { res.writeHead(204); res.end(); return }

  // SSE event stream
  if (method === 'GET' && url === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    })
    res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`)
    sseClients.add(res)
    const list = Array.from(terminals.values()).map(t => ({ id: t.id, projectId: t.projectId, pid: t.pid, shell: t.shell, cwd: t.cwd }))
    res.write(`data: ${JSON.stringify({ type: 'sync', data: list })}\n\n`)
    req.on('close', () => sseClients.delete(res))
    return
  }

  // Health check
  if (method === 'GET' && url === '/health') {
    writeJSON(res, 200, { status: 'ok', terminalCount: terminals.size })
    return
  }

  // Commands
  if (method === 'POST' && url === '/command') {
    let body = ''
    req.on('data', (chunk) => body += chunk)
    req.on('end', () => {
      try {
        const msg = JSON.parse(body)
        const cmd = msg.type

        if (cmd === 'create') {
          const id = msg.id || 'term_' + Date.now()
          const existing = terminals.get(id)
          if (existing) {
            if (msg.projectId) existing.projectId = msg.projectId
            writeJSON(res, 200, { success: true, id, pid: existing.pid, shell: existing.shell, projectId: existing.projectId }); return
          }
          const projectId = msg.projectId || ''
          console.log('[Server] create new:', id, 'proj:', projectId)
          const shell = msg.shell || DEFAULT_SHELL
          const cwd = msg.cwd || homedir()
          const proc = pty.spawn(shell, [], { name: 'xterm-256color', cols: msg.cols || 80, rows: msg.rows || 24, cwd, env: { ...process.env, TERM: 'xterm-256color' } as any })
          const inst: TerminalInst = { id, projectId, proc, pid: proc.pid, shell, cwd }
          terminals.set(id, inst); setupPTY(inst)
          writeJSON(res, 200, { success: true, id, pid: proc.pid, shell, projectId })
          return
        }

        if (cmd === 'write') {
          const inst = terminals.get(msg.id)
          if (!inst) { writeJSON(res, 404, { success: false, error: 'not found' }); return }
          inst.proc.write(msg.data)
          writeJSON(res, 200, { success: true })
          return
        }

        if (cmd === 'resize') {
          const inst = terminals.get(msg.id)
          if (!inst) { writeJSON(res, 404, { success: false, error: 'not found' }); return }
          inst.proc.resize(msg.cols, msg.rows)
          writeJSON(res, 200, { success: true })
          return
        }

        if (cmd === 'kill') {
          const inst = terminals.get(msg.id)
          if (inst) { try { inst.proc.kill() } catch { } terminals.delete(msg.id) }
          writeJSON(res, 200, { success: true })
          return
        }

        if (cmd === 'list') {
          const projectId = msg.projectId || ''
          const all = Array.from(terminals.values())
          const filtered = projectId ? all.filter(t => t.projectId === projectId) : all
          const list = filtered.map(t => ({ id: t.id, projectId: t.projectId, pid: t.pid, shell: t.shell, cwd: t.cwd }))
          writeJSON(res, 200, { success: true, data: list })
          return
        }

        if (cmd === 'shutdown') {
          for (const t of terminals.values()) { try { t.proc.kill() } catch { } }
          terminals.clear()
          writeJSON(res, 200, { success: true })
          setTimeout(() => process.exit(0), 100)
          return
        }

        if (cmd === 'clearAll') {
          for (const t of terminals.values()) { try { t.proc.kill() } catch { } }
          terminals.clear()
          writeJSON(res, 200, { success: true })
          return
        }

        writeJSON(res, 400, { success: false, error: 'unknown command' })
      } catch (err: any) { writeJSON(res, 500, { success: false, error: err.message }) }
    })
    return
  }

  writeJSON(res, 404, { error: 'not found' })
})

server.listen(PORT, () => {
  console.log(`[TerminalServer] listening on port ${PORT}`)
  const pidFile = process.env.TERMINAL_PID_FILE || join(homedir(), '.nuist-terminal-server.pid')
  ensureDir(pidFile); writeFileSync(pidFile, String(process.pid))
})

process.on('uncaughtException', (err) => { console.error('[TerminalServer]', err) })
process.on('unhandledRejection', (r) => { console.error('[TerminalServer]', r) })
