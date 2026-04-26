import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'

let loginWindow: BrowserWindow | null = null
let mainWindow: BrowserWindow | null = null
const pdfReaderWindows: BrowserWindow[] = []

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

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.nuist.sgacl')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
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
