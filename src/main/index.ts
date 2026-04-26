import { app, shell, BrowserWindow, ipcMain, dialog, session } from 'electron'
import { join, dirname } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { existsSync, mkdirSync, unlinkSync, readdirSync, statSync } from 'fs'
import icon from '../../resources/icon.png?asset'

process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'

let loginWindow: BrowserWindow | null = null
let mainWindow: BrowserWindow | null = null
const pdfReaderWindows: BrowserWindow[] = []
let downloadWindow: BrowserWindow | null = null

let defaultDownloadPath = join(app.getPath('downloads'), 'nuist-download')
let pendingDownloadUrl: string | null = null
const pendingDownloads = new Map<string, { name: string; recordId: string }>()

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
}

function broadcastToAll(channel: string, data: any): void {
  BrowserWindow.getAllWindows().forEach((w) => {
    if (!w.isDestroyed()) {
      w.webContents.send(channel, data)
    }
  })
}

function createLoginWindow(): void {
  loginWindow = new BrowserWindow({
    width: 1152,
    height: 608,
    show: false,
    resizable: false,
    frame: false,
    icon: icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  loginWindow.on('ready-to-show', () => {
    loginWindow?.show()
  })

  loginWindow.on('closed', () => {
    loginWindow = null
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    loginWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#/auth/login`)
  } else {
    loginWindow.loadFile(join(__dirname, '../renderer/index.html'), {
      hash: '/auth/login'
    })
  }
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 2080,
    height: 960,
    show: false,
    frame: false,
    icon: icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#/`)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'), { hash: '/' })
  }
}

function createPdfReaderWindow(pdfUrl: string): void {
  const pdfWindow = new BrowserWindow({
    width: 1200,
    height: 1040,
    show: false,
    frame: false,
    icon: icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  pdfWindow.on('ready-to-show', () => {
    pdfWindow.show()
  })

  pdfWindow.on('closed', () => {
    const index = pdfReaderWindows.indexOf(pdfWindow)
    if (index > -1) {
      pdfReaderWindows.splice(index, 1)
    }
  })

  pdfReaderWindows.push(pdfWindow)

  const encodedUrl = encodeURIComponent(pdfUrl)
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    pdfWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#/pdf-reader?url=${encodedUrl}`)
  } else {
    pdfWindow.loadFile(join(__dirname, '../renderer/index.html'), {
      hash: `/pdf-reader?url=${encodedUrl}`
    })
  }
}

function createDownloadWindow(): void {
  if (downloadWindow && !downloadWindow.isDestroyed()) {
    downloadWindow.focus()
    return
  }

  const dw = new BrowserWindow({
    width: 800,
    height: 600,
    show: false,
    frame: false,
    icon: icon,
    resizable: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  dw.on('ready-to-show', () => {
    dw.show()
  })

  dw.on('closed', () => {
    downloadWindow = null
  })

  downloadWindow = dw

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    dw.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#/download`)
  } else {
    dw.loadFile(join(__dirname, '../renderer/index.html'), { hash: '/download' })
  }
}

function registerDownloadIpc(): void {
  ipcMain.handle('get-download-path', () => defaultDownloadPath)

  ipcMain.handle('set-download-path', (_, path: string) => {
    defaultDownloadPath = path
    ensureDir(path)
    return true
  })

  ipcMain.on('start-download', (event, { url, name, recordId }) => {
    ensureDir(defaultDownloadPath)
    pendingDownloads.set(url, { name, recordId })
    broadcastToAll('download-started', { name, recordId })
    const win = BrowserWindow.fromWebContents(event.sender)
    win?.webContents.downloadURL(url)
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
            // skip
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

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.nuist.sgacl')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerDownloadIpc()

  session.defaultSession.on('will-download', (_event, item) => {
    const url = item.getURL()
    const pending = pendingDownloads.get(url)
    if (!pending) return

    ensureDir(defaultDownloadPath)
    const filePath = join(defaultDownloadPath, pending.name)
    item.setSavePath(filePath)

    item.on('updated', (_event, state) => {
      if (state === 'progressing') {
        const received = item.getReceivedBytes()
        const total = item.getTotalBytes()
        const percent = total > 0 ? Math.round((received / total) * 100) : item.getPercentComplete()
        broadcastToAll('download-progress', {
          recordId: pending.recordId,
          progress: percent,
          receivedBytes: received,
          totalBytes: total
        })
      }
    })

    item.on('done', (_event, state) => {
      if (state === 'completed') {
        broadcastToAll('download-complete', { recordId: pending.recordId, filePath })
      } else {
        broadcastToAll('download-error', { recordId: pending.recordId, error: state })
      }
      pendingDownloads.delete(url)
    })
  })

  ipcMain.on('login-success', () => {
    createMainWindow()
    if (loginWindow) {
      loginWindow.close()
      loginWindow = null
    }
  })

  ipcMain.on('logout', () => {
    if (mainWindow) {
      mainWindow.close()
      mainWindow = null
    }
    createLoginWindow()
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

  ipcMain.on('window-close', () => {
    const win = BrowserWindow.getFocusedWindow()
    win?.close()
  })

  ipcMain.on('open-pdf-reader', (_, pdfUrl: string) => {
    createPdfReaderWindow(pdfUrl)
  })

  ipcMain.on('open-download-window', (_event, url) => {
    pendingDownloadUrl = url || null
    createDownloadWindow()
  })

  createLoginWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) {
      createLoginWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
