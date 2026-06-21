import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  dialog,
  net,
  protocol,
  nativeTheme,
  Tray,
  Menu,
  safeStorage
} from 'electron'
import { join, dirname, normalize, extname } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { networkInterfaces } from 'os'
import { writeFileSync, readFileSync } from 'fs'
import { exec } from 'child_process'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { existsSync, mkdirSync, unlinkSync, readdirSync, statSync, renameSync, rmSync } from 'fs'
import { windowManager } from './window-manager'
import { revealBrowserWindow } from './window-config'
import { createSplash, closeSplash } from './splash'
import { OpenCodeRelayConnector } from './opencode-relay-connector'
import { AgentServiceManager } from './agent-service-manager'
import {
  sshSessionManager,
  type SshConnectionConfig,
  type SshFirewallDeleteInput,
  type SshFirewallRuleInput,
  type SshGuardianInput,
  type SshPortForwardInput
} from './ssh-session-manager'
import { sshAgentBridge } from './ssh-agent-bridge'
import { sshConnectionStore, type SshConnectionRecord } from './ssh-connection-store'
import {
  loadLocalChatMessages,
  saveLocalChatMessages,
  upsertLocalChatMessage,
  listLocalAiConversations,
  createLocalAiConversation,
  updateLocalAiConversationTitle,
  updateLocalAiConversationMeta,
  deleteLocalAiConversation,
  loadLocalAiMessages,
  saveLocalAiMessages,
  upsertLocalAiMessage,
  deleteLocalAiMessage,
  loadLocalAiEvents,
  saveLocalAiEvents,
  appendLocalAiEvent,
  type LocalChatConversationPayload,
  type LocalChatMessage,
  type LocalAiMessage,
  type LocalAiEvent
} from './chat-local-store'

const maxInstances: Record<string, number> = {
  pdfReader: 0,
  noteEditor: 0,
  latexEditor: 0
}
const LOCAL_MEDIA_SCHEME = 'nuist-media'

process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'

protocol.registerSchemesAsPrivileged([
  {
    scheme: LOCAL_MEDIA_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
])

const isMultiInstanceTestEnabled = process.env.NUIST_ALLOW_MULTI_INSTANCE === 'true'
const userDataSuffix = process.env.NUIST_USER_DATA_SUFFIX?.trim()

if (userDataSuffix) {
  app.setPath('userData', join(app.getPath('appData'), `nuist-sgacl-front-${userDataSuffix}`))
}

let appTray: Tray | null = null
let isQuitting = false

let defaultDownloadPath = join(app.getPath('downloads'), 'nuist-download')
let pendingDownloadUrl: string | null = null
let pendingDownloadName: string | null = null
const pendingChatShares = new Map<string, unknown>()
const opencodeRelayConnector = new OpenCodeRelayConnector()
const agentServiceManager = new AgentServiceManager()
const agentEventStreamControllers = new Map<string, AbortController>()
let pendingMainNavigation: string | null = null
let latestAiDebugSnapshot: unknown = null
let aiDebugWindowVisible = false

const credentialsPath = join(app.getPath('userData'), 'credentials.enc')

interface OpenCodeUrlProbe {
  url: string
  ok: boolean
  status?: number
  error?: string
}

function getLanHosts(): string[] {
  const hosts = new Set<string>()
  const interfaces = networkInterfaces()
  Object.values(interfaces).forEach((items) => {
    ;(items || []).forEach((item) => {
      if (item.family === 'IPv4' && !item.internal) {
        hosts.add(item.address)
      }
    })
  })
  return Array.from(hosts)
}

async function probeOpenCodeUrl(baseUrl: string): Promise<OpenCodeUrlProbe> {
  const url = `${baseUrl.replace(/\/+$/, '')}/project/current`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2500)
  try {
    const response = await fetch(url, { signal: controller.signal })
    return {
      url,
      ok: response.ok,
      status: response.status
    }
  } catch (error) {
    return {
      url,
      ok: false,
      error: error instanceof Error ? error.message : 'OpenCode 鎺㈡祴澶辫触'
    }
  } finally {
    clearTimeout(timer)
  }
}

function getFileExtension(fileName: string): string {
  const index = fileName.lastIndexOf('.')
  return index > 0 ? fileName.slice(index + 1).toLowerCase() : ''
}

function sanitizeFileName(fileName: string, fallback = 'ai-conversation.md'): string {
  const cleaned = String(fileName || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return cleaned || fallback
}

function getUniqueFilePath(dir: string, fileName: string): string {
  const ext = extname(fileName)
  const baseName = ext ? fileName.slice(0, -ext.length) : fileName
  let targetPath = join(dir, fileName)
  let index = 1
  while (existsSync(targetPath)) {
    targetPath = join(dir, `${baseName}-${index}${ext}`)
    index++
  }
  return targetPath
}

if (!isMultiInstanceTestEnabled) {
  const gotTheLock = app.requestSingleInstanceLock()
  if (!gotTheLock) {
    app.quit()
  } else {
    app.on('second-instance', () => {
      const mainWin = windowManager.getSingle('main')
      if (mainWin) {
        revealBrowserWindow(mainWin)
      } else {
        const loginWin = windowManager.getSingle('login')
        if (loginWin) {
          loginWin.show()
          loginWin.focus()
        }
      }
    })
  }
}

function createTray(): void {
  const iconPath = join(__dirname, '../../resources/icon.png')
  appTray = new Tray(iconPath)
  appTray.setToolTip('NUIST SGACL')

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '打开主窗口',
      click: () => {
        const win = windowManager.getSingle('main')
        if (win) {
          revealBrowserWindow(win)
        } else {
          windowManager.create('main')
        }
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true
        app.quit()
      }
    }
  ])
  appTray.setContextMenu(contextMenu)

  appTray.on('click', () => {
    const win = windowManager.getSingle('main')
    if (win?.isVisible()) {
      win.hide()
    } else if (win) {
      revealBrowserWindow(win)
    }
  })
}

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
}

function getLocalMediaPath(url: string): string {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== `${LOCAL_MEDIA_SCHEME}:` || parsed.hostname !== 'local') return ''
    return decodeURIComponent(parsed.pathname.replace(/^\/+/, ''))
  } catch {
    return ''
  }
}

function normalizeLocalFilePath(filePath: string): string {
  if (!filePath) return ''
  if (filePath.startsWith('file:')) {
    try {
      return fileURLToPath(filePath)
    } catch {
      return filePath
    }
  }
  if (filePath.startsWith(`${LOCAL_MEDIA_SCHEME}:`)) {
    return getLocalMediaPath(filePath)
  }
  return normalize(filePath)
}

function registerLocalMediaProtocol(): void {
  protocol.handle(LOCAL_MEDIA_SCHEME, (request) => {
    const filePath = getLocalMediaPath(request.url)
    if (!filePath || !existsSync(filePath)) {
      return new Response('本地媒体文件不存在', { status: 404 })
    }

    const headers = new Headers()
    const range = request.headers.get('range')
    if (range) headers.set('range', range)

    return net.fetch(pathToFileURL(filePath).toString(), {
      headers,
      bypassCustomProtocolHandlers: true
    })
  })
}

function registerDownloadIpc(): void {
  ipcMain.handle('get-download-path', () => defaultDownloadPath)

  ipcMain.handle('set-download-path', (_, path: string) => {
    defaultDownloadPath = path
    ensureDir(path)
    return true
  })

  ipcMain.on('start-download', (_event, { url, name, recordId, scope }) => {
    const isChatDownload = scope === 'chat' || String(recordId || '').startsWith('chat-')
    const targetDir = isChatDownload ? join(defaultDownloadPath, 'chatFile') : defaultDownloadPath
    ensureDir(targetDir)
    name = name
      .replace(/[<>:"/\\|?*\s]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    const filePath = join(targetDir, name)
    windowManager.broadcast('download-started', { name, recordId, url })

    try {
      const request = net.request(url)
      let received = 0
      let total = 0
      const chunks: Buffer[] = []

      request.on('response', (response) => {
        if (response.statusCode !== 200) {
          let body = ''
          response.on('data', (chunk: Buffer) => {
            body += chunk.toString()
          })
          response.on('end', () => {
            windowManager.broadcast('download-error', {
              recordId,
              error: `鏈嶅姟鍣ㄨ繑鍥?${response.statusCode}: ${body.slice(0, 200)}`
            })
          })
          return
        }

        const contentLength = response.headers['content-length']
        total = contentLength ? parseInt(String(contentLength), 10) : 0

        response.on('data', (chunk: Buffer) => {
          chunks.push(chunk)
          received += chunk.length
          if (total > 0) {
            const percent = Math.min(Math.round((received / total) * 100), 100)
            windowManager.broadcast('download-progress', {
              recordId,
              progress: percent,
              receivedBytes: received,
              totalBytes: total
            })
          }
        })

        response.on('end', () => {
          try {
            const data = Buffer.concat(chunks)
            if (data.length === 0) {
              windowManager.broadcast('download-error', {
                recordId,
                error: '下载的文件内容为空'
              })
              return
            }
            writeFileSync(filePath, data)
            windowManager.broadcast('download-complete', { recordId, filePath, url, name })
          } catch (err) {
            windowManager.broadcast('download-error', {
              recordId,
              error: err instanceof Error ? err.message : '鏂囦欢鍐欏叆澶辫触'
            })
          }
        })

        response.on('error', (err) => {
          windowManager.broadcast('download-error', {
            recordId,
            error: err.message
          })
        })
      })

      request.on('error', (err) => {
        windowManager.broadcast('download-error', {
          recordId,
          error: err.message
        })
      })

      request.end()
    } catch (error) {
      windowManager.broadcast('download-error', {
        recordId,
        error: error instanceof Error ? error.message : '涓嬭浇澶辫触'
      })
    }
  })

  ipcMain.handle(
    'ai-local:export-conversation-markdown',
    (_event, payload: { name?: string; content?: string }) => {
      const targetDir = join(defaultDownloadPath, 'ai-conversations')
      ensureDir(targetDir)

      const safeName = sanitizeFileName(payload?.name || 'ai-conversation.md')
      const fileName = safeName.toLowerCase().endsWith('.md') ? safeName : `${safeName}.md`
      const filePath = getUniqueFilePath(targetDir, fileName)
      const content = String(payload?.content || '')
      const data = content.startsWith('\ufeff') ? content : `\ufeff${content}`
      const recordId = `ai-export-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const fileUrl = pathToFileURL(filePath).toString()

      writeFileSync(filePath, data, 'utf8')
      windowManager.broadcast('download-started', {
        name: fileName,
        recordId,
        url: fileUrl
      })
      windowManager.broadcast('download-progress', {
        recordId,
        progress: 100,
        receivedBytes: Buffer.byteLength(data, 'utf8'),
        totalBytes: Buffer.byteLength(data, 'utf8')
      })
      windowManager.broadcast('download-complete', {
        recordId,
        filePath,
        url: fileUrl,
        name: fileName
      })

      return {
        recordId,
        name: fileName,
        filePath
      }
    }
  )

  ipcMain.handle('open-download-folder', async (_event, filePath: string) => {
    const normalizedPath = normalizeLocalFilePath(filePath)
    if (!normalizedPath) return false
    const dir = dirname(normalizedPath)
    if (existsSync(normalizedPath)) {
      shell.showItemInFolder(normalizedPath)
      return true
    }
    if (existsSync(dir)) {
      const error = await shell.openPath(dir)
      return !error
    }
    return false
  })

  ipcMain.handle('agent:open-path', async (_event, filePath: string) => {
    const normalizedPath = normalizeLocalFilePath(filePath)
    if (!normalizedPath || !existsSync(normalizedPath)) return false
    const error = await shell.openPath(normalizedPath)
    return !error
  })

  ipcMain.handle('delete-download-file', (_, filePath: string) => {
    try {
      if (existsSync(filePath)) {
        unlinkSync(filePath)
      }
      return true
    } catch {
      return false
    }
  })

  ipcMain.handle('file-exists', (_event, filePath: string) => {
    try {
      return Boolean(filePath && existsSync(filePath))
    } catch {
      return false
    }
  })

  ipcMain.handle('get-pending-download-url', () => {
    const url = pendingDownloadUrl
    pendingDownloadUrl = null
    return url
  })

  ipcMain.handle('get-pending-download-name', () => {
    const name = pendingDownloadName
    pendingDownloadName = null
    return name
  })

  ipcMain.handle('get-directory-size', async (_event, dirPath: string) => {
    try {
      if (!dirPath || !existsSync(dirPath)) return 0
      let total = 0
      const queue: string[] = [dirPath]
      while (queue.length > 0) {
        const dir = queue.pop()!
        let entries: string[]
        try {
          entries = readdirSync(dir)
        } catch {
          continue
        }
        for (const name of entries) {
          try {
            const fullPath = join(dir, name)
            const s = statSync(fullPath)
            if (s.isDirectory()) {
              queue.push(fullPath)
            } else if (s.isFile()) {
              total += s.size
            }
          } catch {
            continue
          }
        }
        if (queue.length % 50 === 0) {
          await new Promise((r) => setImmediate(r))
        }
      }
      return total
    } catch {
      return 0
    }
  })

  ipcMain.handle('select-download-path', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      defaultPath: defaultDownloadPath
    })
    if (!result.canceled && result.filePaths.length > 0) {
      defaultDownloadPath = result.filePaths[0]
      return result.filePaths[0]
    }
    return null
  })
}

function registerProjectIpc(): void {
  ipcMain.handle('select-directory', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory']
    })
    if (!result.canceled && result.filePaths.length > 0) {
      return result.filePaths[0]
    }
    return null
  })

  ipcMain.handle('read-directory', async (_event, dirPath: string) => {
    try {
      const entries = readdirSync(dirPath, { withFileTypes: true })
      const result = entries
        .filter((e) => !e.name.startsWith('.'))
        .map((e) => {
          const isDirectory = e.isDirectory()
          const fullPath = join(dirPath, e.name)
          let leaf = true
          let size = 0
          let mtimeMs = 0
          try {
            const stat = statSync(fullPath)
            size = stat.size
            mtimeMs = stat.mtimeMs
          } catch {
            size = 0
            mtimeMs = 0
          }
          if (isDirectory) {
            try {
              leaf = readdirSync(fullPath).filter((x) => !x.startsWith('.')).length === 0
            } catch {
              leaf = false
            }
          }
          return {
            name: e.name,
            path: fullPath,
            isDirectory,
            leaf,
            extension: isDirectory ? '' : getFileExtension(e.name),
            size,
            mtimeMs
          }
        })
      result.sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
        return a.name.localeCompare(b.name)
      })
      return result
    } catch {
      return []
    }
  })

  ipcMain.handle('create-file', async (_event, filePath: string) => {
    try {
      if (existsSync(filePath)) throw new Error('文件已存在')
      writeFileSync(filePath, '', 'utf-8')
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message || String(err) }
    }
  })

  ipcMain.handle('create-directory', async (_event, dirPath: string) => {
    try {
      mkdirSync(dirPath, { recursive: true })
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message || String(err) }
    }
  })

  ipcMain.handle('rename-file', async (_event, oldPath: string, newPath: string) => {
    try {
      if (!existsSync(oldPath)) throw new Error('婧愭枃浠朵笉瀛樺湪')
      if (existsSync(newPath)) throw new Error('目标文件已存在')
      renameSync(oldPath, newPath)
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message || String(err) }
    }
  })

  ipcMain.handle('delete-file', async (_event, targetPath: string) => {
    try {
      if (!existsSync(targetPath)) throw new Error('文件不存在')
      const s = statSync(targetPath)
      if (s.isDirectory()) {
        rmSync(targetPath, { recursive: true, force: true })
      } else {
        unlinkSync(targetPath)
      }
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message || String(err) }
    }
  })
}

function enforceMaxInstances(type: string): void {
  const max = maxInstances[type]
  if (max <= 0) return
  const existing = windowManager.getByType(type as any)
  if (existing.length >= max) {
    const oldest = windowManager.getOldestByType(type as any)
    if (oldest) {
      oldest.destroy()
    }
  }
}

function updateAllWindowsBg(): void {
  const bg = nativeTheme.shouldUseDarkColors ? '#171718' : '#ffffff'
  windowManager.getAll().forEach((win) => {
    if (!win.isDestroyed()) win.setBackgroundColor(bg)
  })
}

function registerWindowIpc(): void {
  ipcMain.on('login-success', () => {
    closeSplash()
    windowManager.create('main')
  })

  ipcMain.on('silent-login-success', () => {
    closeSplash()
    windowManager.create('main')
  })

  ipcMain.on('main-layout-ready', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || windowManager.getType(win) !== 'main') return
    revealBrowserWindow(win)
    windowManager.closeByType('login')
    if (pendingMainNavigation) {
      const path = pendingMainNavigation
      pendingMainNavigation = null
      win.webContents.send('main-navigate', path)
    }
  })

  ipcMain.on('close-splash', () => {
    closeSplash()
    const loginWin = windowManager.getSingle('login')
    if (loginWin) {
      loginWin.show()
    }
  })

  ipcMain.on('logout', () => {
    windowManager.closeByType('pdfReader')
    windowManager.closeByType('noteEditor')
    windowManager.closeByType('aiAssistant')
    windowManager.closeByType('aiDebug')
    windowManager.closeByType('download')
    windowManager.closeByType('sshTool')
    sshSessionManager.disconnectAll()
    windowManager.closeByType('main')
    windowManager.create('login')
  })

  ipcMain.on('navigate-main', (_event, path: string) => {
    pendingMainNavigation = path
    let mainWin = windowManager.getSingle('main')
    if (!mainWin) {
      mainWin = windowManager.create('main')
      return
    }
    revealBrowserWindow(mainWin)
    pendingMainNavigation = null
    mainWin.webContents.send('main-navigate', path)
  })

  ipcMain.on('window-minimize', () => {
    const win = BrowserWindow.getFocusedWindow()
    win?.minimize()
  })

  ipcMain.on('window-maximize', () => {
    const win = BrowserWindow.getFocusedWindow()
    if (win?.isMaximized()) {
      win.unmaximize()
    } else {
      win?.maximize()
    }
  })

  ipcMain.on('window-close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    const type = windowManager.getType(win)
    if (type === 'main' && !isQuitting) {
      win.hide()
      return
    }
    win.close()
  })

  ipcMain.handle('window-pin', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) {
      const before = win.isAlwaysOnTop()
      win.setAlwaysOnTop(!before, 'screen-saver')
      const after = win.isAlwaysOnTop()
      return after
    }
    return null
  })

  ipcMain.handle('update-max-instances', (_, type: string, count: number) => {
    if (type === 'pdfReader' || type === 'noteEditor' || type === 'latexEditor') {
      maxInstances[type] = count
    }
    return true
  })

  ipcMain.on(
    'open-pdf-reader',
    (_, pdfUrl: string, title?: string, paperId?: string, convId?: string, messageId?: string) => {
      enforceMaxInstances('pdfReader')
      const params: Record<string, string> = { url: pdfUrl }
      if (title) params.title = title
      if (paperId) params.paperId = paperId
      if (convId) params.convId = convId
      if (messageId) params.messageId = messageId
      windowManager.create('pdfReader', params)
    }
  )

  ipcMain.on(
    'open-note-editor',
    (
      _,
      {
        notebookId,
        noteId,
        convId,
        messageId
      }: { notebookId: string; noteId?: string; convId?: string; messageId?: string }
    ) => {
      enforceMaxInstances('noteEditor')
      const params: Record<string, string> = { notebookId }
      if (noteId) params.noteId = noteId
      if (convId) params.convId = convId
      if (messageId) params.messageId = messageId
      windowManager.create('noteEditor', params)
    }
  )

  ipcMain.on(
    'open-ai-assistant',
    (_, payload?: string | { convId?: string; messageId?: string }) => {
      const params: Record<string, string> = {}
      if (typeof payload === 'string') {
        if (payload) params.convId = payload
      } else if (payload) {
        if (payload.convId) params.convId = payload.convId
        if (payload.messageId) params.messageId = payload.messageId
      }
      const aiWin = windowManager.create('aiAssistant', params)
      if (Object.keys(params).length > 0) {
        const sendOpenParams = () => aiWin.webContents.send('ai-assistant-open-params', params)
        if (aiWin.webContents.isLoading()) {
          aiWin.webContents.once('did-finish-load', sendOpenParams)
        } else {
          sendOpenParams()
        }
      }
    }
  )

  ipcMain.on('open-ai-debug-window', () => {
    const existing = windowManager.getSingle('aiDebug')
    aiDebugWindowVisible = true
    const debugWin = windowManager.create('aiDebug')
    if (!existing) {
      debugWin.once('closed', () => {
        aiDebugWindowVisible = false
        latestAiDebugSnapshot = null
        windowManager.broadcast('ai-debug-window-state', false)
      })
    }
    const sendSnapshot = () => {
      debugWin.webContents.send('ai-debug-window-state', true)
      if (latestAiDebugSnapshot) {
        debugWin.webContents.send('ai-debug:snapshot', latestAiDebugSnapshot)
      }
    }
    if (debugWin.webContents.isLoading()) {
      debugWin.webContents.once('did-finish-load', sendSnapshot)
    } else {
      sendSnapshot()
    }
    windowManager.broadcast('ai-debug-window-state', true)
  })

  ipcMain.handle('ai-debug:get-window-state', () => aiDebugWindowVisible)

  ipcMain.handle('ai-debug:get-snapshot', () => latestAiDebugSnapshot)

  ipcMain.on('ai-debug:publish-snapshot', (_event, snapshot: unknown) => {
    latestAiDebugSnapshot = snapshot
    windowManager.getByType('aiDebug').forEach((win) => {
      win.webContents.send('ai-debug:snapshot', snapshot)
    })
  })

  ipcMain.on('ai-debug:request-action', (_event, action: unknown) => {
    windowManager.getByType('aiAssistant').forEach((win) => {
      win.webContents.send('ai-debug:action', action)
    })
  })

  ipcMain.on(
    'open-chat',
    (_, params?: { targetId?: string; targetName?: string; share?: unknown }) => {
      const queryParams: Record<string, string> = {}
      if (params?.targetId) queryParams.targetId = params.targetId
      if (params?.targetName) queryParams.targetName = params.targetName
      if (params?.share) {
        const shareId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
        pendingChatShares.set(shareId, params.share)
        queryParams.shareId = shareId
      }
      const chatWin = windowManager.create('chat', queryParams)
      if (Object.keys(queryParams).length > 0) {
        const sendOpenParams = () => chatWin.webContents.send('chat-open-params', queryParams)
        if (chatWin.webContents.isLoading()) {
          chatWin.webContents.once('did-finish-load', sendOpenParams)
        } else {
          sendOpenParams()
        }
      }
    }
  )

  ipcMain.handle('chat-share:get-pending', (_event, shareId: string) => {
    const share = pendingChatShares.get(shareId) || null
    pendingChatShares.delete(shareId)
    return share
  })

  ipcMain.on('open-latex-editor', (_, params: { projectId: string; mode?: string }) => {
    enforceMaxInstances('latexEditor')
    const { projectId, mode } = params
    windowManager.create('latexEditor', { projectId, ...(mode ? { mode } : {}) })
  })

  ipcMain.on('open-ssh-tool', () => {
    const sshWin = windowManager.create('sshTool')
    revealBrowserWindow(sshWin)
  })

  ipcMain.handle('ssh:test-connection', async (_event, config: SshConnectionConfig) => {
    return await sshSessionManager.testConnection(config)
  })

  ipcMain.handle('ssh:connect', async (event, config: SshConnectionConfig) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) throw new Error('无法获取当前窗口')
    const info = await sshSessionManager.connect(config, win)
    sshConnectionStore.addHistory(config)
    return info
  })

  ipcMain.handle('ssh:write', (_event, sessionId: string, data: string) => {
    return sshSessionManager.write(sessionId, data)
  })

  ipcMain.handle('ssh:resize', (_event, sessionId: string, cols: number, rows: number) => {
    return sshSessionManager.resize(sessionId, cols, rows)
  })

  ipcMain.handle('ssh:list-directory', async (_event, sessionId: string, remotePath: string) => {
    return await sshSessionManager.listDirectory(sessionId, remotePath)
  })

  ipcMain.handle(
    'ssh:upload-file',
    async (
      _event,
      payload: {
        sessionId: string
        remotePath: string
        dataBase64: string
      }
    ) => {
      return await sshSessionManager.uploadFile(
        payload.sessionId,
        payload.remotePath,
        payload.dataBase64
      )
    }
  )

  ipcMain.handle('ssh:download-file', async (_event, sessionId: string, remotePath: string) => {
    return await sshSessionManager.downloadFile(sessionId, remotePath)
  })

  ipcMain.handle('ssh:delete-path', async (_event, sessionId: string, remotePath: string) => {
    return await sshSessionManager.deletePath(sessionId, remotePath)
  })

  ipcMain.handle(
    'ssh:rename-path',
    async (_event, sessionId: string, oldPath: string, newPath: string) => {
      return await sshSessionManager.renamePath(sessionId, oldPath, newPath)
    }
  )

  ipcMain.handle('ssh:create-directory', async (_event, sessionId: string, remotePath: string) => {
    return await sshSessionManager.createDirectory(sessionId, remotePath)
  })

  ipcMain.handle('ssh:get-monitor-snapshot', async (_event, sessionId: string) => {
    return await sshSessionManager.getMonitorSnapshot(sessionId)
  })

  ipcMain.handle(
    'ssh:exec-command',
    async (_event, sessionId: string, command: string, timeoutMs?: number) => {
      return await sshSessionManager.execCommand(sessionId, command, timeoutMs)
    }
  )

  ipcMain.handle(
    'ssh:exec-command-visible',
    async (_event, sessionId: string, command: string, timeoutMs?: number) => {
      return await sshSessionManager.execCommandVisible(sessionId, command, timeoutMs)
    }
  )

  ipcMain.handle('ssh:get-session-info', (_event, sessionId: string) => {
    return sshSessionManager.getSessionInfo(sessionId)
  })

  ipcMain.handle(
    'ssh:read-text-file',
    async (_event, sessionId: string, remotePath: string, maxBytes?: number) => {
      return await sshSessionManager.readTextFile(sessionId, remotePath, maxBytes)
    }
  )

  ipcMain.handle('ssh:kill-process', async (_event, sessionId: string, pid: number) => {
    return await sshSessionManager.killProcess(sessionId, pid)
  })

  ipcMain.handle(
    'ssh:send-process-signal',
    async (_event, sessionId: string, pid: number, signal: string) => {
      return await sshSessionManager.sendProcessSignal(sessionId, pid, signal)
    }
  )

  ipcMain.handle('ssh:get-firewall-info', async (_event, sessionId: string) => {
    return await sshSessionManager.getFirewallInfo(sessionId)
  })

  ipcMain.handle(
    'ssh:add-firewall-rule',
    async (_event, sessionId: string, input: SshFirewallRuleInput) => {
      return await sshSessionManager.addFirewallRule(sessionId, input)
    }
  )

  ipcMain.handle(
    'ssh:delete-firewall-rule',
    async (_event, sessionId: string, input: SshFirewallDeleteInput) => {
      return await sshSessionManager.deleteFirewallRule(sessionId, input)
    }
  )

  ipcMain.handle('ssh:toggle-firewall', async (_event, sessionId: string, enable: boolean) => {
    return await sshSessionManager.toggleFirewall(sessionId, Boolean(enable))
  })

  ipcMain.handle('ssh:run-firewall-command', async (_event, sessionId: string, command: string) => {
    return await sshSessionManager.runFirewallCommand(sessionId, command)
  })

  ipcMain.handle('ssh:list-guardians', async (_event, sessionId: string) => {
    return await sshSessionManager.listGuardians(sessionId)
  })

  ipcMain.handle(
    'ssh:create-guardian',
    async (_event, sessionId: string, input: SshGuardianInput) => {
      return await sshSessionManager.createGuardian(sessionId, input)
    }
  )

  ipcMain.handle('ssh:start-guardian', async (_event, sessionId: string, name: string) => {
    return await sshSessionManager.startGuardian(sessionId, name)
  })

  ipcMain.handle('ssh:stop-guardian', async (_event, sessionId: string, name: string) => {
    return await sshSessionManager.stopGuardian(sessionId, name)
  })

  ipcMain.handle('ssh:restart-guardian', async (_event, sessionId: string, name: string) => {
    return await sshSessionManager.restartGuardian(sessionId, name)
  })

  ipcMain.handle('ssh:delete-guardian', async (_event, sessionId: string, name: string) => {
    return await sshSessionManager.deleteGuardian(sessionId, name)
  })

  ipcMain.handle(
    'ssh:get-guardian-logs',
    async (_event, sessionId: string, name: string, lines?: number) => {
      return await sshSessionManager.getGuardianLogs(sessionId, name, lines)
    }
  )

  ipcMain.handle('ssh:list-port-forwards', (_event, sessionId: string) => {
    return sshSessionManager.listPortForwards(sessionId)
  })

  ipcMain.handle(
    'ssh:add-port-forward',
    (_event, sessionId: string, input: SshPortForwardInput) => {
      return sshSessionManager.addPortForward(sessionId, input)
    }
  )

  ipcMain.handle('ssh:start-port-forward', async (_event, sessionId: string, forwardId: string) => {
    return await sshSessionManager.startPortForward(sessionId, forwardId)
  })

  ipcMain.handle('ssh:stop-port-forward', async (_event, sessionId: string, forwardId: string) => {
    return await sshSessionManager.stopPortForward(sessionId, forwardId)
  })

  ipcMain.handle(
    'ssh:remove-port-forward',
    async (_event, sessionId: string, forwardId: string) => {
      return await sshSessionManager.removePortForward(sessionId, forwardId)
    }
  )

  ipcMain.handle('ssh:list-connections', () => {
    return sshConnectionStore.list()
  })

  ipcMain.handle('ssh:save-connection', (_event, idOrConfig: string | SshConnectionConfig) => {
    return sshConnectionStore.save(idOrConfig)
  })

  ipcMain.handle('ssh:update-connection', (_event, record: SshConnectionRecord) => {
    return sshConnectionStore.update(record)
  })

  ipcMain.handle('ssh:delete-connection', (_event, id: string) => {
    return sshConnectionStore.delete(id)
  })

  ipcMain.handle('ssh:disconnect', (_event, sessionId: string) => {
    return sshSessionManager.disconnect(sessionId)
  })

  ipcMain.handle('get-theme', () => {
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
  })

  ipcMain.on('set-theme', (_, themeMode: 'auto' | 'light' | 'dark') => {
    if (themeMode === 'auto') {
      nativeTheme.themeSource = 'system'
    } else {
      nativeTheme.themeSource = themeMode
    }
  })

  ipcMain.on('open-download-window', (_event, url?: string, name?: string) => {
    pendingDownloadUrl = url || null
    pendingDownloadName = name || null
    const existing = windowManager.getSingle('download')
    if (existing) {
      existing.focus()
      if (url) {
        existing.webContents.send('new-download-url', url)
        if (name) {
          existing.webContents.send('new-download-name', name)
        }
      }
    } else {
      windowManager.create('download')
    }
  })

  ipcMain.handle('save-credentials', (_, username: string, password: string) => {
    try {
      if (!safeStorage.isEncryptionAvailable()) return false
      const data = JSON.stringify({ username, password })
      const encrypted = safeStorage.encryptString(data)
      writeFileSync(credentialsPath, encrypted)
      return true
    } catch {
      return false
    }
  })

  ipcMain.handle('load-credentials', () => {
    try {
      if (!safeStorage.isEncryptionAvailable()) return null
      if (!existsSync(credentialsPath)) return null
      const encrypted = readFileSync(credentialsPath)
      const decrypted = safeStorage.decryptString(encrypted)
      return JSON.parse(decrypted)
    } catch {
      return null
    }
  })

  ipcMain.handle('clear-credentials', () => {
    try {
      if (existsSync(credentialsPath)) {
        unlinkSync(credentialsPath)
      }
      return true
    } catch {
      return false
    }
  })
}

async function getOpenCodeStatus(port: number = 4096): Promise<{
  status: string
  port: number
  url: string
}> {
  const safePort = Number.isInteger(Number(port)) ? Number(port) : 4096
  const baseUrl = `http://127.0.0.1:${safePort}`
  const probe = await probeOpenCodeUrl(baseUrl)
  return {
    status: probe.ok ? 'running' : 'stopped',
    port: safePort,
    url: baseUrl
  }
}

function registerOpenCodeIpc(): void {
  ipcMain.handle('opencode:status', async (_event, port?: number) => {
    return await getOpenCodeStatus(port)
  })

  ipcMain.handle('opencode:start-service', async (_event, port: number = 4096) => {
    try {
      const safePort = Number.isInteger(Number(port)) ? Number(port) : 4096
      exec(`opencode serve --hostname 0.0.0.0 --port ${safePort}`, {
        windowsHide: true,
        env: { ...process.env, OPENCODE_SERVER_PORT: String(safePort) }
      })
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })
  ipcMain.handle('opencode:network-diagnostics', async (_event, port: number = 4096) => {
    const safePort = Number.isInteger(Number(port)) ? Number(port) : 4096
    const lanHosts = getLanHosts()
    const localUrl = `http://127.0.0.1:${safePort}`
    const lanUrls = lanHosts.map((host) => `http://${host}:${safePort}`)
    const probes = await Promise.all([localUrl, ...lanUrls].map((url) => probeOpenCodeUrl(url)))
    return {
      port: safePort,
      localUrl,
      lanHosts,
      lanUrls,
      probes,
      bindAddress: '0.0.0.0',
      firewallHint:
        '如果本机 127.0.0.1 可以访问，但局域网 IP 无法访问，通常是 OpenCode 未监听 0.0.0.0 或 Windows 防火墙拦截了 TCP 4096 入站。'
    }
  })

  ipcMain.handle(
    'opencode-relay:start',
    (
      _event,
      options: {
        backendUrl: string
        token: string
        deviceId?: string
        opencodeUrl?: string
        opencodePort?: number
      }
    ) => {
      return opencodeRelayConnector.start(options)
    }
  )
  ipcMain.handle('opencode-relay:stop', () => {
    return opencodeRelayConnector.stop()
  })
  ipcMain.handle('opencode-relay:status', () => {
    return opencodeRelayConnector.getStatus()
  })
}

function registerAgentIpc(): void {
  ipcMain.handle('agent:status', () => {
    return agentServiceManager.getStatus()
  })

  ipcMain.handle('agent:start', async () => {
    return await agentServiceManager.start()
  })

  ipcMain.handle('agent:stop', () => {
    return agentServiceManager.stop()
  })

  ipcMain.handle('agent:restart', async () => {
    return await agentServiceManager.restart()
  })

  ipcMain.handle('agent:health', async () => {
    return await agentServiceManager.health()
  })

  ipcMain.handle('agent:provider', async () => {
    return await agentServiceManager.provider()
  })

  ipcMain.handle('agent:provider-balance', async (_event, apiKeyId?: string) => {
    return await agentServiceManager.providerBalance(apiKeyId)
  })

  ipcMain.handle(
    'agent:configure-provider',
    async (
      _event,
      config: {
        profileId?: string
        name?: string
        apiKey: string
        baseUrl?: string
        model?: string
        contextLength?: number
        reasoningContentMode?: string
      }
    ) => {
      return await agentServiceManager.configure({
        profileId: config.profileId,
        name: config.name || 'deepseek',
        apiKey: config.apiKey,
        baseUrl: config.baseUrl,
        model: config.model,
        contextLength: config.contextLength,
        reasoningContentMode: config.reasoningContentMode
      })
    }
  )

  ipcMain.handle(
    'agent:configure-saved-provider',
    async (_event, apiKeyId?: string, model?: string) => {
      return await agentServiceManager.configureSavedProvider(apiKeyId, model)
    }
  )

  ipcMain.handle('agent:clear-provider-config', () => {
    return agentServiceManager.clearProviderConfig()
  })

  ipcMain.handle('agent:tools', async () => {
    return await agentServiceManager.tools()
  })

  ipcMain.handle('agent:create-run', async (_event, payload) => {
    return await agentServiceManager.createRun(payload || {})
  })

  ipcMain.handle('agent:fetch-run-events', async (_event, runId: string) => {
    return await agentServiceManager.fetchRunEvents(runId)
  })

  ipcMain.handle('agent:run-events-open', async (event, runId: string, streamId: string) => {
    const id = String(streamId || '').trim()
    if (!id) {
      return { success: false, error: '缺少事件流 ID', status: 400 }
    }

    const existing = agentEventStreamControllers.get(id)
    if (existing) existing.abort()

    const controller = new AbortController()
    agentEventStreamControllers.set(id, controller)
    const sender = event.sender
    const closeStream = () => controller.abort()
    sender.once('destroyed', closeStream)

    void agentServiceManager
      .streamRunEvents(
        runId,
        (chunk) => {
          if (!sender.isDestroyed()) {
            sender.send('agent:run-events-chunk', { streamId: id, chunk })
          }
        },
        controller.signal
      )
      .then((result) => {
        if (sender.isDestroyed()) return
        if (!result.success) {
          sender.send('agent:run-events-error', {
            streamId: id,
            error: result.error || '本地 Agent 事件流异常',
            status: result.status
          })
          return
        }
        sender.send('agent:run-events-done', { streamId: id })
      })
      .finally(() => {
        sender.off('destroyed', closeStream)
        agentEventStreamControllers.delete(id)
      })

    return { success: true, data: { streamId: id }, status: 200 }
  })

  ipcMain.handle('agent:run-events-close', (_event, streamId: string) => {
    const id = String(streamId || '').trim()
    const controller = agentEventStreamControllers.get(id)
    if (!controller) return false
    controller.abort()
    agentEventStreamControllers.delete(id)
    return true
  })

  ipcMain.handle('agent:resolve-approval', async (_event, approvalId: string, approved: boolean) => {
    return await agentServiceManager.resolveApproval(approvalId, approved)
  })

  ipcMain.handle('agent:resolve-ask', async (_event, askId: string, answers = []) => {
    return await agentServiceManager.resolveAsk(askId, answers)
  })

  ipcMain.handle('agent:call-tool', async (_event, name: string, args = {}) => {
    return await agentServiceManager.callTool(name, args)
  })

  ipcMain.handle('agent:mcp-status', async () => {
    return await agentServiceManager.mcpStatus()
  })

  ipcMain.handle('agent:cancel-run', async (_event, runId: string) => {
    return await agentServiceManager.cancelRun(runId)
  })

  ipcMain.handle('agent:skills', async (_event, workspace?: string) => {
    return await agentServiceManager.skills(workspace)
  })

  ipcMain.handle('agent:skill', async (_event, name: string, workspace?: string) => {
    return await agentServiceManager.skill(name, workspace)
  })

  ipcMain.handle('agent:agents', async (_event, workspace?: string) => {
    return await agentServiceManager.agents(workspace)
  })

  ipcMain.handle('agent:agent', async (_event, name: string, workspace?: string) => {
    return await agentServiceManager.agent(name, workspace)
  })

  ipcMain.handle('agent:save-agent', async (_event, payload) => {
    return await agentServiceManager.saveAgent(payload)
  })

  ipcMain.handle('agent:delete-agent', async (_event, name: string) => {
    return await agentServiceManager.deleteAgent(name)
  })

  ipcMain.handle('agent:export-agent', async (_event, name: string, format: 'json' | 'md') => {
    return await agentServiceManager.exportAgent(name, format)
  })

  ipcMain.handle('agent:doctor', async () => {
    return await agentServiceManager.doctor()
  })

  ipcMain.handle('agent:task-jobs', async (_event, status?: string) => {
    return await agentServiceManager.taskJobs(status)
  })

  ipcMain.handle('agent:task-job', async (_event, jobId: string) => {
    return await agentServiceManager.taskJob(jobId)
  })

  ipcMain.handle('agent:task-job-cancel', async (_event, jobId: string, reason?: string) => {
    return await agentServiceManager.cancelTaskJob(jobId, reason)
  })

  ipcMain.handle('agent:task-job-wait', async (_event, jobId: string, timeoutMs?: number) => {
    return await agentServiceManager.waitTaskJob(jobId, timeoutMs)
  })

  ipcMain.handle('agent:conversations', async () => {
    return await agentServiceManager.conversations()
  })

  ipcMain.handle('agent:conversation-history', async (_event, conversationId: string) => {
    return await agentServiceManager.conversationHistory(conversationId)
  })

  ipcMain.handle('agent:memory-list', async (_event, workspace?: string) => {
    return await agentServiceManager.memoryList(workspace)
  })

  ipcMain.handle('agent:memory-read', async (_event, docId: string, workspace?: string) => {
    return await agentServiceManager.memoryRead(docId, workspace)
  })

  ipcMain.handle(
    'agent:memory-write',
    async (_event, docId: string, body: string, workspace?: string) => {
      return await agentServiceManager.memoryWrite(docId, body, workspace)
    }
  )

  ipcMain.handle('agent:memory-quick-add', async (_event, payload) => {
    return await agentServiceManager.memoryQuickAdd(payload)
  })

  ipcMain.handle('agent:provider-list', () => {
    return agentServiceManager.listProviders()
  })

  ipcMain.handle('agent:provider-create', (_event, payload) => {
    return agentServiceManager.createProvider(payload)
  })

  ipcMain.handle('agent:provider-update', (_event, providerId: string, payload) => {
    return agentServiceManager.updateProvider(providerId, payload)
  })

  ipcMain.handle('agent:provider-delete', (_event, providerId: string) => {
    return agentServiceManager.deleteProvider(providerId)
  })

  ipcMain.handle('agent:key-list', (_event, params = {}) => {
    return agentServiceManager.listApiKeys(params)
  })

  ipcMain.handle('agent:key-create', (_event, payload) => {
    return agentServiceManager.createApiKey(payload)
  })

  ipcMain.handle('agent:key-update', (_event, keyId: string, payload) => {
    return agentServiceManager.updateApiKey(keyId, payload)
  })

  ipcMain.handle('agent:key-delete', (_event, keyId: string) => {
    return agentServiceManager.deleteApiKey(keyId)
  })

  ipcMain.handle('agent:key-set-default', (_event, keyId: string) => {
    return agentServiceManager.setDefaultApiKey(keyId)
  })
}

function registerChatLocalStoreIpc(): void {
  ipcMain.handle('chat-local:load-messages', (_event, userId: string, conversationId: string) => {
    return loadLocalChatMessages(userId, conversationId)
  })

  ipcMain.handle(
    'chat-local:save-messages',
    (_event, userId: string, payload: LocalChatConversationPayload) => {
      return saveLocalChatMessages(userId, payload)
    }
  )

  ipcMain.handle(
    'chat-local:upsert-message',
    (_event, userId: string, message: LocalChatMessage) => {
      return upsertLocalChatMessage(userId, message)
    }
  )

  ipcMain.handle('ai-local:list-conversations', (_event, userId: string, params = {}) => {
    return listLocalAiConversations(userId, params)
  })

  ipcMain.handle('ai-local:create-conversation', (_event, userId: string, payload) => {
    return createLocalAiConversation(userId, payload)
  })

  ipcMain.handle(
    'ai-local:update-conversation-title',
    (_event, userId: string, conversationId: string, title: string) => {
      return updateLocalAiConversationTitle(userId, conversationId, title)
    }
  )

  ipcMain.handle(
    'ai-local:update-conversation-meta',
    (_event, userId: string, conversationId: string, payload) => {
      return updateLocalAiConversationMeta(userId, conversationId, payload)
    }
  )

  ipcMain.handle(
    'ai-local:delete-conversation',
    (_event, userId: string, conversationId: string) => {
      return deleteLocalAiConversation(userId, conversationId)
    }
  )

  ipcMain.handle('ai-local:list-messages', (_event, userId: string, conversationId: string) => {
    return loadLocalAiMessages(userId, conversationId)
  })

  ipcMain.handle(
    'ai-local:save-messages',
    (_event, userId: string, conversationId: string, messages: LocalAiMessage[]) => {
      return saveLocalAiMessages(userId, conversationId, messages)
    }
  )

  ipcMain.handle('ai-local:upsert-message', (_event, userId: string, message: LocalAiMessage) => {
    return upsertLocalAiMessage(userId, message)
  })

  ipcMain.handle(
    'ai-local:delete-message',
    (_event, userId: string, conversationId: string, messageId: string) => {
      return deleteLocalAiMessage(userId, conversationId, messageId)
    }
  )

  ipcMain.handle('ai-local:list-events', (_event, userId: string, conversationId: string) => {
    return loadLocalAiEvents(userId, conversationId)
  })

  ipcMain.handle(
    'ai-local:save-events',
    (_event, userId: string, conversationId: string, events: LocalAiEvent[]) => {
      return saveLocalAiEvents(userId, conversationId, events)
    }
  )

  ipcMain.handle('ai-local:append-event', (_event, userId: string, event: LocalAiEvent) => {
    return appendLocalAiEvent(userId, event)
  })
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.nuist.sgacl')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerDownloadIpc()
  registerProjectIpc()
  registerWindowIpc()
  registerOpenCodeIpc()
  registerAgentIpc()
  registerChatLocalStoreIpc()
  registerLocalMediaProtocol()
  void sshAgentBridge.start()

  createSplash()
  windowManager.create('login')

  createTray()
  updateAllWindowsBg()

  nativeTheme.on('updated', updateAllWindowsBg)

  app.on('activate', function () {
    if (windowManager.getCount() === 0) {
      windowManager.create('login')
    }
  })
})

app.on('window-all-closed', () => {
  if (isQuitting || process.platform === 'darwin') return
})

app.on('before-quit', () => {
  isQuitting = true
  sshSessionManager.disconnectAll()
  sshAgentBridge.stop()
  agentServiceManager.stop()
  appTray?.destroy()
  appTray = null
})
