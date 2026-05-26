import { ref, nextTick } from 'vue'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'

export interface TerminalPane {
  id: string
  projectId: string
  title: string
  terminal: Terminal | null
  fitAddon: FitAddon | null
  containerId: string
  resizeObserver: ResizeObserver | null
}

let nextPaneId = 1
const panes = ref<TerminalPane[]>([])
const activePaneId = ref<string>('')

export function useTerminal() {
  const MAX_PER_PROJECT = 4

  function setupListeners(): void {
    window.api.removeTerminalListeners()
    window.api.onTerminalData((termId: string, data: string) => {
      const pane = panes.value.find((p) => p.id === termId)
      if (pane?.terminal) pane.terminal.write(data)
    })
    window.api.onTerminalExit((termId: string, code: number | null) => {
      const pane = panes.value.find((p) => p.id === termId)
      if (pane?.terminal) {
        pane.terminal.write('\r\n\x1b[31m[进程退出，退出码: ' + code + ']\x1b[0m\r\n')
        pane.terminal.write('\x1b[33m点击"新建终端"重新创建\x1b[0m\r\n')
      }
    })
  }

  function addPane(projectId?: string): string {
    if (projectId) {
      const count = panes.value.filter(p => p.projectId === projectId).length
      if (count >= MAX_PER_PROJECT) {
        ElMessage.warning(`每个项目最多 ${MAX_PER_PROJECT} 个终端`)
        return ''
      }
    }
    if (panes.value.length >= 12) return ''
    setupListeners()
    const id = 'term_' + nextPaneId++
    const pane: TerminalPane = {
      id,
      projectId: projectId || '',
      title: '终端 ' + nextPaneId,
      terminal: null,
      fitAddon: null,
      containerId: 'xterm-pane-' + id,
      resizeObserver: null
    }
    panes.value.push(pane)
    activePaneId.value = id
    nextTick(() => initPane(id, projectId))
    return id
  }

  function initPane(id: string, paneProjectId?: string): void {
    const pane = panes.value.find((p) => p.id === id)
    if (!pane) return
    const container = document.getElementById(pane.containerId)
    if (!container) {
      setTimeout(() => initPane(id), 100)
      return
    }
    container.innerHTML = ''

    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'bar',
      cursorWidth: 2,
      fontSize: 14,
      fontFamily: "'Cascadia Code', 'JetBrains Mono', Consolas, 'Courier New', monospace",
      lineHeight: 1.4,
      letterSpacing: 0.3,
      padding: { top: 8, right: 12, bottom: 8, left: 12 },
      theme: {
        background: '#161719',
        foreground: '#d4d4d4',
        cursor: '#6c9ef8',
        cursorAccent: '#161719',
        selectionBackground: '#3a404d',
        selectionInactiveBackground: '#2a2d37',
        black: '#3b3b3b',
        red: '#e06c75',
        green: '#98c379',
        yellow: '#d19a66',
        blue: '#61afef',
        magenta: '#c678dd',
        cyan: '#56b6c2',
        white: '#abb2bf',
        brightBlack: '#5c6370',
        brightRed: '#e06c75',
        brightGreen: '#98c379',
        brightYellow: '#d19a66',
        brightBlue: '#61afef',
        brightMagenta: '#c678dd',
        brightCyan: '#56b6c2',
        brightWhite: '#ffffff'
      },
      allowTransparency: false,
      scrollback: 10000,
      drawBoldTextInBrightColors: true,
      allowProposedApi: true
    })

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(container)

    setTimeout(() => {
      try {
        fitAddon.fit()
        const c = term.cols, r = term.rows
        if (c && r) window.api.resizeTerminal(id, c, r).catch(() => {})
      } catch { /* ignore */ }
    }, 200)

    // 等过渡动画完成后再次适配
    setTimeout(() => {
      try {
        fitAddon.fit()
        const c = term.cols, r = term.rows
        if (c && r) window.api.resizeTerminal(id, c, r).catch(() => {})
      } catch { /* ignore */ }
    }, 600)

    pane.terminal = term
    pane.fitAddon = fitAddon

    term.writeln('正在启动终端...')

    // 创建后端终端（传入前端生成的 id，两边一致）

    window.api.createTerminal({ id, projectId: paneProjectId || '' }).then((result: any) => {
      if (result.error) {
        term.writeln('\x1b[31m启动失败: ' + result.error + '\x1b[0m')
        return
      }
      pane.title = (result.shell || 'shell').split('\\').pop()!.split('/').pop()! + ' [' + result.pid + ']'

      // 同步当前终端尺寸到后端
      try {
        const cols = term.cols
        const rows = term.rows
        if (cols && rows) {
          window.api.resizeTerminal(id, cols, rows).catch(() => {})
        }
      } catch { /* ignore */ }

      // 使用 id 设置输入回调
      term.onData((data) => {
        window.api.writeToTerminal(id, data).catch(() => {})
      })

      setTimeout(() => term.focus(), 300)
    }).catch((err: any) => {
      term.writeln('\x1b[31m启动失败: ' + (err.message || String(err)) + '\x1b[0m')
    })

    const resizeObserver = new ResizeObserver(() => {
      try {
        fitAddon.fit()
        const cols = term.cols
        const rows = term.rows
        if (cols && rows) {
          window.api.resizeTerminal(id, cols, rows).catch(() => {})
        }
      } catch { /* ignore */ }
    })
    resizeObserver.observe(container)
    pane.resizeObserver = resizeObserver
  }

  function removePane(id: string): void {
    window.api.killTerminal(id)
    const idx = panes.value.findIndex((p) => p.id === id)
    if (idx === -1) return
    const p = panes.value[idx]
    p.resizeObserver?.disconnect()
    p.terminal?.dispose()
    panes.value.splice(idx, 1)
    if (activePaneId.value === id) {
      activePaneId.value = panes.value.length > 0 ? panes.value[panes.value.length - 1].id : ''
    }
    nextTick(() => {
      for (const remaining of panes.value) {
        try { remaining.fitAddon?.fit() } catch { /* ignore */ }
      }
    })
  }

  function fitAll(): void {
    for (const pane of panes.value) {
      try { pane.fitAddon?.fit() } catch { /* ignore */ }
    }
  }

  function reattachPanes(): void {
    if (panes.value.length === 0) return
    setupListeners()
    for (const pane of panes.value) {
      if (pane.resizeObserver) { pane.resizeObserver.disconnect(); pane.resizeObserver = null }
      if (pane.terminal) { pane.terminal.dispose(); pane.terminal = null }
      pane.fitAddon = null
      initPane(pane.id)
    }
  }

  async function restoreSessions(): Promise<any[]> {
    try {
      const restoredList = await window.api.getRestoredTerminals?.() || []
      for (const item of restoredList) {
        if (!item.id || panes.value.find((p) => p.id === item.id)) continue
        const numId = parseInt(item.id.replace('term_', ''), 10) || 0
        if (numId >= nextPaneId) nextPaneId = numId + 1
        const pane: TerminalPane = {
          id: item.id,
          projectId: item.projectId || '',
          title: (item.shell || 'shell').split('\\').pop()!.split('/').pop()! + ' [' + (item.pid || '?') + ']',
          terminal: null,
          fitAddon: null,
          containerId: 'xterm-pane-' + item.id,
          resizeObserver: null
        }
        panes.value.push(pane)
        if (!activePaneId.value) activePaneId.value = item.id
      }
      if (restoredList.length > 0) {
        setupListeners()
      }
      return restoredList
    } catch { return [] }
  }

  async function switchProject(projectId: string): Promise<void> {
    for (const p of panes.value) {
      p.resizeObserver?.disconnect()
      p.terminal?.dispose()
    }
    panes.value = []
    activePaneId.value = ''
    setupListeners()
    await restoreForProject(projectId)
  }

  async function restoreForProject(projectId: string): Promise<any[]> {
    if (!projectId) return []
    try {
      const list = await window.api.getTerminalsByProject?.(projectId) || []
      const restored: any[] = []
      for (const item of list) {
        if (!item.id || panes.value.find((p) => p.id === item.id)) continue
        const numId = parseInt(item.id.replace('term_', ''), 10) || 0
        if (numId >= nextPaneId) nextPaneId = numId + 1
        const pane: TerminalPane = {
          id: item.id,
          projectId: projectId,
          title: (item.shell || 'shell').split('\\').pop()!.split('/').pop()! + ' [' + (item.pid || '?') + ']',
          terminal: null, fitAddon: null,
          containerId: 'xterm-pane-' + item.id,
          resizeObserver: null
        }
        panes.value.push(pane)
        if (!activePaneId.value) activePaneId.value = item.id
        restored.push(item)
      }
      if (restored.length > 0) {
        setupListeners()
        nextTick(() => { for (const p of restored) initPane(p.id, projectId) })
      }
      return restored
    } catch { return [] }
  }

  return { panes, activePaneId, addPane, removePane, fitAll, reattachPanes, restoreSessions, restoreForProject, switchProject }
}
