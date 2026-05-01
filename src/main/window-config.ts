import { join } from 'path'
import { BrowserWindow } from 'electron'
import { is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

export type WindowType = 'login' | 'main' | 'pdfReader' | 'download' | 'noteEditor' | 'aiAssistant'

export interface WindowConfig {
  width: number
  height: number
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
    height: 960,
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
    width: 900,
    height: 700,
    resizable: true,
    route: '/ai-assistant',
    single: true
  }
}

const RENDERER_URL = process.env['ELECTRON_RENDERER_URL']

export function createBrowserWindow(
  type: WindowType,
  params?: Record<string, string>
): BrowserWindow {
  const config = windowConfigs[type]

  const window = new BrowserWindow({
    width: config.width,
    height: config.height,
    show: false,
    frame: false,
    icon: icon,
    resizable: config.resizable ?? true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  window.on('ready-to-show', () => {
    window.show()
  })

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
