/**
 * 终端进程管理器
 *
 * 使用 node-pty（原生伪终端）管理多个交互式终端进程。
 * 提供真实的 PTY 体验：字符回显、Tab 补全、方向键历史、信号处理。
 *
 * 设计：
 * - 每个终端 = 一个 node-pty 伪终端进程
 * - 数据流：xterm.js ↔ IPC ↔ node-pty ↔ shell
 * - 关闭时 graceful shutdown
 */

import { execSync } from 'child_process'
import { homedir, platform } from 'os'
import * as pty from 'node-pty'
import type { IPty } from 'node-pty'

export interface CreateTerminalOptions {
  id?: string
  shell?: string
  cwd?: string
  cols?: number
  rows?: number
}

export interface TerminalInfo {
  id: string
  shell: string
  cwd: string
  createdAt: number
}

interface TerminalInstance {
  id: string
  process: IPty
  shell: string
  cwd: string
  createdAt: number
}

interface OpenCodeState {
  port: number
  process: IPty | null
  pid: number | null
  startedAt: number | null
}

const DEFAULT_SHELL = platform() === 'win32' ? 'powershell.exe' : process.env.SHELL || 'bash'

export class TerminalManager {
  private terminals: Map<string, TerminalInstance> = new Map()
  private onDataCallbacks: Map<string, (id: string, data: string) => void> = new Map()
  private onExitCallbacks: Map<string, (id: string, code: number | null) => void> = new Map()
  private opencodeState: OpenCodeState = { port: 4096, process: null, pid: null, startedAt: null }

  private generateId(): string {
    return 'term_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9)
  }

  createTerminal(options?: CreateTerminalOptions): { id: string; pid: number | null; shell: string } {
    const id = options?.id || this.generateId()

    const existing = this.terminals.get(id)
    if (existing) {
      return { id: existing.id, pid: existing.process.pid, shell: existing.shell }
    }

    const shell = options?.shell || DEFAULT_SHELL
    const cwd = options?.cwd || homedir()

    const env = { ...process.env, TERM: 'xterm-256color' } as { [key: string]: string }
    const proc = pty.spawn(shell, [], {
      name: 'xterm-256color',
      cols: options?.cols || 80,
      rows: options?.rows || 24,
      cwd,
      env
    })

    this.terminals.set(id, { id, process: proc, shell, cwd, createdAt: Date.now() })

    proc.onData((data) => {
      this.onDataCallbacks.get(id)?.(id, data)
    })

    proc.onExit(({ exitCode }) => {
      this.onExitCallbacks.get(id)?.(id, exitCode ?? null)
      this.terminals.delete(id)
    })

    return { id, pid: proc.pid, shell }
  }

  write(id: string, data: string): boolean {
    const inst = this.terminals.get(id)
    if (!inst) return false
    try {
      inst.process.write(data)
      return true
    } catch {
      return false
    }
  }

  resize(id: string, cols: number, rows: number): boolean {
    const inst = this.terminals.get(id)
    if (!inst) return false
    try {
      inst.process.resize(cols, rows)
      return true
    } catch {
      return false
    }
  }

  kill(id: string): boolean {
    const inst = this.terminals.get(id)
    if (!inst) return false
    try {
      inst.process.kill()
    } catch { /* ignore */ }
    this.terminals.delete(id)
    this.removeCallbacks(id)
    return true
  }

  killAll(): void {
    for (const id of this.terminals.keys()) this.kill(id)
  }

  getTerminalIds(): string[] {
    return Array.from(this.terminals.keys())
  }

  getTerminalInfo(id: string): TerminalInfo | null {
    const inst = this.terminals.get(id)
    if (!inst) return null
    return { id: inst.id, shell: inst.shell, cwd: inst.cwd, createdAt: inst.createdAt }
  }

  setOnDataCallback(id: string, cb: (id: string, data: string) => void): void {
    this.onDataCallbacks.set(id, cb)
  }

  setOnExitCallback(id: string, cb: (id: string, code: number | null) => void): void {
    this.onExitCallbacks.set(id, cb)
  }

  removeCallbacks(id: string): void {
    this.onDataCallbacks.delete(id)
    this.onExitCallbacks.delete(id)
  }

  // OpenCode 管理

  checkOpenCodeAvailable(): boolean {
    try {
      execSync(platform() === 'win32' ? 'where opencode' : 'which opencode', { encoding: 'utf8', timeout: 5000 })
      return true
    } catch { return false }
  }

  startOpenCode(port: number = 4096): { status: string; port?: number; pid?: number; message?: string } {
    if (this.opencodeState.process) {
      try {
        return { status: 'already_running', port: this.opencodeState.port }
      } catch {}
      this.opencodeState.process = null
      this.opencodeState.pid = null
    }

    if (!this.checkOpenCodeAvailable()) {
      return { status: 'error', message: '未在 PATH 中找到 opencode 命令。请安装 OpenCode 并添加到系统环境变量。' }
    }

    try {
      const proc = pty.spawn('opencode', ['serve', '--hostname=0.0.0.0', '--port=' + port], {
        name: 'xterm-256color',
        cols: 80,
        rows: 24,
        cwd: homedir(),
        env: process.env as { [key: string]: string }
      })

      this.opencodeState = { port, process: proc, pid: proc.pid, startedAt: Date.now() }

      proc.onData((data) => {
        this.onDataCallbacks.get('opencode')?.('opencode', data)
      })

      proc.onExit(({ exitCode }) => {
        this.onExitCallbacks.get('opencode')?.('opencode', exitCode ?? null)
        this.opencodeState.process = null
        this.opencodeState.pid = null
      })

      return { status: 'starting', port, pid: proc.pid ?? undefined }
    } catch (err: any) {
      return { status: 'error', message: '启动 OpenCode 失败: ' + err.message }
    }
  }

  stopOpenCode(): { status: string } {
    if (!this.opencodeState.process || !this.opencodeState.pid) return { status: 'not_running' }
    try {
      this.opencodeState.process.kill()
      this.opencodeState.process = null
      this.opencodeState.pid = null
      this.opencodeState.startedAt = null
      return { status: 'stopped' }
    } catch { return { status: 'error' } }
  }

  getOpenCodeStatus(): { status: string; port?: number; pid?: number } {
    const s = this.opencodeState
    if (s.process && s.pid) return { status: 'running', port: s.port, pid: s.pid }
    return { status: 'stopped' }
  }
}
