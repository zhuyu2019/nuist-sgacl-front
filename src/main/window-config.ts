import { join } from 'path'
import { BrowserWindow, nativeTheme, screen } from 'electron'
import { is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

const THEME_BG = {
  light: '#ffffff',
  dark: '#171718'
} as const

export function getDefaultBgColor(): string {
  return nativeTheme.shouldUseDarkColors ? THEME_BG.dark : THEME_BG.light
}

export type WindowType =
  | 'login'
  | 'main'
  | 'pdfReader'
  | 'download'
  | 'noteEditor'
  | 'aiAssistant'
  | 'aiDebug'
  | 'latexEditor'
  | 'sshTool'
  | 'chat'

export interface WindowConfig {
  width: number
  height: number
  minWidth?: number
  minHeight?: number
  resizable?: boolean
  route: string
  single?: boolean
}

export const windowConfigs: Record<WindowType, WindowConfig> = {
  login: {
    width: 1152,
    height: 608,
    resizable: false,
    route: '/auth/login',
    single: true
  },
  main: {
    width: 2080,
    height: 1060,
    minWidth: 1180,
    minHeight: 760,
    resizable: true,
    route: '/',
    single: true
  },
  pdfReader: {
    width: 1900,
    height: 1000,
    resizable: true,
    route: '/pdf-reader',
    single: false
  },
  download: {
    width: 800,
    height: 600,
    resizable: false,
    route: '/download',
    single: true
  },
  noteEditor: {
    width: 1900,
    height: 1000,
    resizable: true,
    route: '/note-editor',
    single: false
  },
  aiAssistant: {
    width: 1430,
    height: 893,
    minWidth: 1280,
    resizable: true,
    route: '/ai-assistant',
    single: true
  },
  aiDebug: {
    width: 1500,
    height: 880,
    minWidth: 860,
    minHeight: 680,
    resizable: true,
    route: '/ai-debug',
    single: true
  },
  latexEditor: {
    width: 1800,
    height: 1000,
    minWidth: 1200,
    resizable: true,
    route: '/latex-editor',
    single: false
  },
  sshTool: {
    width: 1950,
    height: 1080,
    minWidth: 1950,
    minHeight: 640,
    resizable: true,
    route: '/ssh-tool',
    single: true
  },
  chat: {
    width: 1350,
    height: 770,
    minWidth: 900,
    minHeight: 440,
    resizable: true,
    route: '/chat',
    single: true
  }
}

const RENDERER_URL = process.env['ELECTRON_RENDERER_URL']
const WINDOW_WORKAREA_MARGIN = 48

function getFittedWindowSize(config: WindowConfig): { width: number; height: number } {
  const { workAreaSize } = screen.getPrimaryDisplay()
  const maxWidth = Math.max(640, workAreaSize.width - WINDOW_WORKAREA_MARGIN)
  const maxHeight = Math.max(480, workAreaSize.height - WINDOW_WORKAREA_MARGIN)
  return {
    width: Math.min(config.width, maxWidth),
    height: Math.min(config.height, maxHeight)
  }
}

export function emitStableResize(window: BrowserWindow): void {
  if (window.isDestroyed()) return
  window.webContents.send('window-resized')
  window.webContents.executeJavaScript("window.dispatchEvent(new Event('resize'))").catch(() => {})
}

export function keepWindowInsideWorkArea(window: BrowserWindow): void {
  if (window.isDestroyed() || window.isMaximized() || window.isFullScreen()) return

  const bounds = window.getBounds()
  const display = screen.getDisplayMatching(bounds)
  const { x, y, width, height } = display.workArea
  const nextWidth = Math.min(bounds.width, Math.max(640, width - WINDOW_WORKAREA_MARGIN))
  const nextHeight = Math.min(bounds.height, Math.max(480, height - WINDOW_WORKAREA_MARGIN))
  const nextX = Math.min(Math.max(bounds.x, x), x + width - nextWidth)
  const nextY = Math.min(Math.max(bounds.y, y), y + height - nextHeight)

  if (
    nextX !== bounds.x ||
    nextY !== bounds.y ||
    nextWidth !== bounds.width ||
    nextHeight !== bounds.height
  ) {
    window.setBounds({ x: nextX, y: nextY, width: nextWidth, height: nextHeight }, false)
  }
}

export function revealBrowserWindow(window: BrowserWindow): void {
  if (window.isDestroyed()) return
  keepWindowInsideWorkArea(window)
  if (window.isMinimized()) window.restore()
  if (!window.isVisible()) {
    window.center()
    window.show()
  }
  window.focus()
  setTimeout(() => emitStableResize(window), 50)
  setTimeout(() => emitStableResize(window), 250)
}

export function createBrowserWindow(
  type: WindowType,
  params?: Record<string, string>
): BrowserWindow {
  const config = windowConfigs[type]
  const size = getFittedWindowSize(config)

  const window = new BrowserWindow({
    width: size.width,
    height: size.height,
    minWidth: config.minWidth,
    minHeight: config.minHeight,
    show: false,
    frame: false,
    icon: icon,
    resizable: config.resizable ?? true,
    backgroundColor: getDefaultBgColor(),
    paintWhenInitiallyHidden: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      backgroundThrottling: false
    }
  })

  window.on('ready-to-show', () => {
    keepWindowInsideWorkArea(window)
    if (type !== 'main') {
      window.center()
      window.show()
      setTimeout(() => emitStableResize(window), 50)
      setTimeout(() => emitStableResize(window), 250)
    }
    setTimeout(() => {
      keepWindowInsideWorkArea(window)
      emitStableResize(window)
    }, 800)
    if (type === 'main') {
      setTimeout(() => {
        if (!window.isDestroyed() && !window.isVisible()) {
          revealBrowserWindow(window)
        }
      }, 3000)
    }
  })

  if (config.resizable !== false) {
    let ignoreResizeUntil = 0

    window.on('resize', () => {
      if (Date.now() < ignoreResizeUntil) return
      if (window.isFullScreen()) return
      window.webContents.send('window-resizing')
    })

    window.on('enter-html-full-screen', () => {
      ignoreResizeUntil = Date.now() + 1200
      window.webContents.send('window-resized')
    })

    window.on('leave-html-full-screen', () => {
      ignoreResizeUntil = Date.now() + 1200
      window.webContents.send('window-resized')
    })

    window.on('resized', () => {
      if (Date.now() < ignoreResizeUntil) return
      if (window.isFullScreen()) return
      window.webContents.send('window-resized')
    })

    window.on('maximize', () => {
      window.webContents.send('window-resized')
    })

    window.on('unmaximize', () => {
      window.webContents.send('window-resized')
    })
  }

  loadRoute(window, config.route, params)

  return window
}

function loadRoute(window: BrowserWindow, route: string, params?: Record<string, string>): void {
  let fullRoute = route
  if (params) {
    const query = new URLSearchParams(params).toString()
    fullRoute = `${route}?${query}`
  }

  if (is.dev && RENDERER_URL) {
    window.loadURL(`${RENDERER_URL}#${fullRoute}`)
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'), { hash: fullRoute })
  }
}
