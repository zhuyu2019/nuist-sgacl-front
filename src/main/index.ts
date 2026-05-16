import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  dialog,
  net,
  nativeTheme,
  Tray,
  Menu,
  safeStorage
} from 'electron'
import { join, dirname } from 'path'
import { writeFileSync, readFileSync } from 'fs'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { existsSync, mkdirSync, unlinkSync, readdirSync, statSync } from 'fs'
import { windowManager } from './window-manager'
import { createSplash, closeSplash } from './splash'
import { executeLocalTool } from './local-tool-executor'

const maxInstances: Record<string, number> = {
  pdfReader: 0,
  noteEditor: 0,
  latexEditor: 0
}

process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'

let appTray: Tray | null = null
let isQuitting = false

let defaultDownloadPath = join(app.getPath('downloads'), 'nuist-download')
let pendingDownloadUrl: string | null = null
let pendingDownloadName: string | null = null

const credentialsPath = join(app.getPath('userData'), 'credentials.enc')

const gotTheLock = app.requestSingleInstanceLock()
if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const mainWin = windowManager.getSingle('main')
    if (mainWin) {
      if (mainWin.isMinimized()) mainWin.restore()
      mainWin.show()
      mainWin.focus()
    } else {
      const loginWin = windowManager.getSingle('login')
      if (loginWin) {
        loginWin.show()
        loginWin.focus()
      }
    }
  })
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
          if (win.isMinimized()) win.restore()
          win.show()
          win.focus()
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
      win.show()
      win.focus()
    }
  })
}

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
}

function registerDownloadIpc(): void {
  ipcMain.handle('get-download-path', () => defaultDownloadPath)

  ipcMain.handle('set-download-path', (_, path: string) => {
    defaultDownloadPath = path
    ensureDir(path)
    return true
  })

  ipcMain.on('start-download', (_event, { url, name, recordId }) => {
    ensureDir(defaultDownloadPath)
    name = name
      .replace(/[<>:"/\\|?*\s]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    const filePath = join(defaultDownloadPath, name)
    windowManager.broadcast('download-started', { name, recordId })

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
              error: `服务器返回 ${response.statusCode}: ${body.slice(0, 200)}`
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
            windowManager.broadcast('download-complete', { recordId, filePath })
          } catch (err) {
            windowManager.broadcast('download-error', {
              recordId,
              error: err instanceof Error ? err.message : '文件写入失败'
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
        error: error instanceof Error ? error.message : '下载失败'
      })
    }
  })

  ipcMain.on('open-download-folder', (_, filePath: string) => {
    const dir = dirname(filePath)
    if (existsSync(dir)) {
      shell.openPath(dir)
    } else if (existsSync(filePath)) {
      shell.showItemInFolder(filePath)
    }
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
    windowManager.closeByType('login')
  })

  ipcMain.on('silent-login-success', () => {
    closeSplash()
    windowManager.create('main')
    windowManager.closeByType('login')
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
    windowManager.closeByType('download')
    windowManager.closeByType('main')
    windowManager.create('login')
  })

  ipcMain.on('navigate-main', (_event, path: string) => {
    const mainWin = windowManager.getSingle('main')
    if (mainWin) {
      if (mainWin.isMinimized()) mainWin.restore()
      mainWin.show()
      mainWin.focus()
      mainWin.webContents.send('main-navigate', path)
    }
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
    (_, pdfUrl: string, title?: string, paperId?: string, convId?: string) => {
      enforceMaxInstances('pdfReader')
      const params: Record<string, string> = { url: pdfUrl }
      if (title) params.title = title
      if (paperId) params.paperId = paperId
      if (convId) params.convId = convId
      windowManager.create('pdfReader', params)
    }
  )

  ipcMain.on(
    'open-note-editor',
    (
      _,
      { notebookId, noteId, convId }: { notebookId: string; noteId?: string; convId?: string }
    ) => {
      enforceMaxInstances('noteEditor')
      const params: Record<string, string> = { notebookId }
      if (noteId) params.noteId = noteId
      if (convId) params.convId = convId
      windowManager.create('noteEditor', params)
    }
  )

  ipcMain.on('open-ai-assistant', (_, convId?: string) => {
    const params: Record<string, string> = {}
    if (convId) params.convId = convId
    windowManager.create('aiAssistant', params)
  })

  ipcMain.on('open-latex-editor', (_, params: { projectId: string }) => {
    enforceMaxInstances('latexEditor')
    const { projectId } = params
    windowManager.create('latexEditor', { projectId })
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

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.nuist.sgacl')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerDownloadIpc()
  registerWindowIpc()

  ipcMain.handle(
    'local-tool:execute',
    async (_event, args: { command: string; workdir?: string }) => {
      return await executeLocalTool(args.command, args.workdir)
    }
  )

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
  appTray?.destroy()
  appTray = null
})
