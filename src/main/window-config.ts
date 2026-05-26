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
  | 'latexEditor'
  | 'projectChat'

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
    width: 1200,
    height: 1040,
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
    width: 1400,
    height: 900,
    resizable: true,
    route: '/note-editor',
    single: false
  },
  aiAssistant: {
    width: 1296,
    height: 700,
    minWidth: 900,
    resizable: true,
    route: '/ai-assistant',
    single: true
  },
  latexEditor: {
    width: 1900,
    height: 900,
    minWidth: 1200,
    resizable: true,
    route: '/latex-editor',
    single: false
  },
  projectChat: {
    width: 1296,
    height: 760,
    minWidth: 900,
    resizable: true,
    route: '/project-chat',
    single: false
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

function emitStableResize(window: BrowserWindow): void {
  if (window.isDestroyed()) return
  window.webContents.send('window-resized')
  window.webContents.executeJavaScript("window.dispatchEvent(new Event('resize'))").catch(() => {})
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
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  window.on('ready-to-show', () => {
    window.center()
    window.show()
    setTimeout(() => emitStableResize(window), 50)
    setTimeout(() => emitStableResize(window), 250)
  })

  if (config.resizable !== false) {
    window.on('resize', () => {
      window.webContents.send('window-resizing')
    })

    window.on('resized', () => {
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
