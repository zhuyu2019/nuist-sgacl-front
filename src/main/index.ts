import { app, shell, BrowserWindow, ipcMain, dialog, session } from 'electron'
import { join, dirname } from 'path'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { existsSync, mkdirSync, unlinkSync, readdirSync, statSync } from 'fs'
import { windowManager } from './window-manager'

process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'

let defaultDownloadPath = join(app.getPath('downloads'), 'nuist-download')
let pendingDownloadUrl: string | null = null
const pendingDownloads = new Map<string, { name: string; recordId: string }>()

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

  ipcMain.on('start-download', (event, { url, name, recordId }) => {
    ensureDir(defaultDownloadPath)
    pendingDownloads.set(url, { name, recordId })
    windowManager.broadcast('download-started', { name, recordId })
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

function registerWindowIpc(): void {
  ipcMain.on('login-success', () => {
    windowManager.create('main')
    windowManager.closeByType('login')
  })

  ipcMain.on('logout', () => {
    windowManager.closeByType('main')
    windowManager.create('login')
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
    windowManager.create('pdfReader', { url: pdfUrl })
  })

  ipcMain.on('open-note-editor', (_, { notebookId, noteId }: { notebookId: string; noteId?: string }) => {
    const params: Record<string, string> = { notebookId }
    if (noteId) params.noteId = noteId
    windowManager.create('noteEditor', params)
  })

  ipcMain.on('open-download-window', (_event, url?: string) => {
    pendingDownloadUrl = url || null
    windowManager.create('download')
  })
}

function registerSessionEvents(): void {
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
        windowManager.broadcast('download-progress', {
          recordId: pending.recordId,
          progress: percent,
          receivedBytes: received,
          totalBytes: total
        })
      }
    })

    item.on('done', (_event, state) => {
      if (state === 'completed') {
        windowManager.broadcast('download-complete', { recordId: pending.recordId, filePath })
      } else {
        windowManager.broadcast('download-error', { recordId: pending.recordId, error: state })
      }
      pendingDownloads.delete(url)
    })
  })
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.nuist.sgacl')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerDownloadIpc()
  registerWindowIpc()
  registerSessionEvents()

  windowManager.create('login')

  app.on('activate', function () {
    if (windowManager.getCount() === 0) {
      windowManager.create('login')
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
