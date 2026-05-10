import { BrowserWindow, nativeTheme } from 'electron'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

let splashWindow: BrowserWindow | null = null

function getSplashHtml(): string {
  const isDark = nativeTheme.shouldUseDarkColors
  const bg = isDark ? '#1a1a2e' : '#ffffff'
  const textPrimary = isDark ? '#e0e0e0' : '#333333'
  const textSecondary = isDark ? '#888888' : '#999999'
  const spinnerBorder = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'
  const spinnerTop = isDark ? 'rgba(100,149,237,0.9)' : 'rgba(64,128,255,0.9)'

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      width: 100vw;
      height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: ${bg};
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
      overflow: hidden;
      user-select: none;
      -webkit-app-region: drag;
    }
    .logo-wrap {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 24px;
    }
    .logo-icon {
      width: 56px;
      height: 56px;
      border-radius: 14px;
      object-fit: contain;
    }
    .app-name {
      font-size: 22px;
      font-weight: 600;
      color: ${textPrimary};
      margin-left: 14px;
      letter-spacing: 1px;
    }
    .subtitle {
      font-size: 12px;
      color: ${textSecondary};
      margin-bottom: 32px;
      letter-spacing: 0.5px;
    }
    .spinner {
      width: 28px;
      height: 28px;
      border: 3px solid ${spinnerBorder};
      border-top-color: ${spinnerTop};
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .version {
      position: absolute;
      bottom: 16px;
      font-size: 10px;
      color: ${textSecondary};
      opacity: 0.6;
    }
  </style>
</head>
<body>
  <div class="logo-wrap">
    <img class="logo-icon" src="${getLogoDataUri()}" alt="Logo" />
    <span class="app-name">NUIST SGACL</span>
  </div>
  <div class="subtitle">南京信息工程大学 · 智能学伴系统</div>
  <div class="spinner"></div>
  <div class="version">v1.0.0</div>
</body>
</html>`
}

function getLogoDataUri(): string {
  try {
    const iconPath = join(__dirname, '../../resources/icon.png')
    if (existsSync(iconPath)) {
      const data = readFileSync(iconPath)
      const base64 = data.toString('base64')
      return `data:image/png;base64,${base64}`
    }
    return ''
  } catch {
    return ''
  }
}

export function createSplash(): BrowserWindow {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 280,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  splashWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(getSplashHtml())}`)

  splashWindow.on('ready-to-show', () => {
    splashWindow?.center()
    splashWindow?.show()
  })

  splashWindow.on('closed', () => {
    splashWindow = null
  })

  return splashWindow
}

export function closeSplash(): void {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close()
    splashWindow = null
  }
}

export function isSplashVisible(): boolean {
  return splashWindow !== null && !splashWindow.isDestroyed()
}
