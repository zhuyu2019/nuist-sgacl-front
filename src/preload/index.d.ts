import { ElectronAPI } from '@electron-toolkit/preload'

interface DownloadProgressData {
  recordId: string
  progress: number
  receivedBytes: number
  totalBytes: number
}

interface DownloadCompleteData {
  recordId: string
  filePath: string
}

interface DownloadErrorData {
  recordId: string
  error: string
}

interface Api {
  loginSuccess: () => void
  silentLoginSuccess: () => void
  closeSplash: () => void
  logout: () => void
  minimizeWindow: () => void
  maximizeWindow: () => void
  closeWindow: () => void
  pinWindow: () => Promise<boolean | null>
  navigateMain: (path: string) => void
  onNavigateMain: (callback: (path: string) => void) => void
  removeNavigateMainListeners: () => void
  openPdfReader: (pdfUrl: string, title?: string, paperId?: string, convId?: string) => void
  openNoteEditor: (notebookId: string, noteId?: string, convId?: string) => void
  openLatexEditor: (params: { projectId: string }) => void
  openProjectChat: (params: {
    projectId: string
    projectName?: string
    directoryPath: string
  }) => void
  updateMaxInstances: (type: string, count: number) => void
  openDownloadWindow: (url?: string, name?: string) => void
  openAiAssistant: (convId?: string) => void
  selectDirectory: () => Promise<string | null>
  readDirectory: (dirPath: string) => Promise<
    {
      name: string
      path: string
      isDirectory: boolean
      leaf: boolean
      extension?: string
      size?: number
      mtimeMs?: number
    }[]
  >
  getPendingDownloadUrl: () => Promise<string | null>
  getPendingDownloadName: () => Promise<string | null>
  getDirectorySize: (dirPath: string) => Promise<number>
  startDownload: (url: string, name: string, recordId: string) => void
  getDownloadPath: () => Promise<string>
  setDownloadPath: (path: string) => Promise<boolean>
  selectDownloadPath: () => Promise<string | null>
  openDownloadFolder: (filePath: string) => void
  deleteDownloadFile: (filePath: string) => Promise<boolean>
  onDownloadStarted: (callback: (data: { name: string; recordId: string }) => void) => void
  onDownloadProgress: (callback: (data: DownloadProgressData) => void) => void
  onDownloadComplete: (callback: (data: DownloadCompleteData) => void) => void
  onDownloadError: (callback: (data: DownloadErrorData) => void) => void
  onNewDownloadUrl: (callback: (url: string) => void) => void
  onNewDownloadName: (callback: (name: string) => void) => void
  removeDownloadListeners: () => void
  onWindowResizing: (callback: () => void) => void
  onWindowResized: (callback: () => void) => void
  removeResizeListeners: () => void
  getTheme: () => Promise<'light' | 'dark'>
  setTheme: (themeMode: 'auto' | 'light' | 'dark') => void
  saveCredentials: (username: string, password: string) => Promise<boolean>
  loadCredentials: () => Promise<{ username: string; password: string } | null>
  clearCredentials: () => Promise<boolean>
  executeLocalTool: (args: {
    command: string
    workdir?: string
  }) => Promise<{ stdout: string; stderr: string; exitCode: number; durationMs: number }>

  // ── Terminal ──
  createTerminal: (options?: {
    shell?: string
    cwd?: string
  }) => Promise<{ id: string; pid: number | null; shell: string }>
  writeToTerminal: (id: string, data: string) => Promise<boolean>
  resizeTerminal: (id: string, cols: number, rows: number) => Promise<boolean>
  killTerminal: (id: string) => Promise<boolean>
  listTerminals: () => Promise<string[]>
  onTerminalData: (callback: (id: string, data: string) => void) => void
  onTerminalExit: (callback: (id: string, code: number | null) => void) => void
  removeTerminalListeners: () => void

  // ── OpenCode ──
  opencodeStart: (
    port?: number
  ) => Promise<{ status: string; port?: number; pid?: number | null; message?: string }>
  opencodeStop: () => Promise<{ status: string }>
  opencodeStatus: () => Promise<{ status: string; port?: number; pid?: number }>
  onOpenCodeLog: (callback: (log: string) => void) => void
  onOpenCodeStopped: (callback: (code: number | null) => void) => void
  removeOpenCodeListeners: () => void
  opencodeStartService: (port?: number) => Promise<{ success: boolean; error?: string }>
  opencodeNetworkDiagnostics: (port?: number) => Promise<{
    port: number
    localUrl: string
    lanHosts: string[]
    lanUrls: string[]
    probes: {
      url: string
      ok: boolean
      status?: number
      error?: string
    }[]
    bindAddress: string
    firewallHint: string
  }>
  opencodeRelayStart: (options: {
    backendUrl: string
    token: string
    deviceId?: string
    opencodeUrl?: string
    opencodePort?: number
  }) => Promise<{
    connected: boolean
    connecting: boolean
    deviceId: string
    backendUrl: string
    lanUrl: string
    opencodeUrl: string
    error?: string
  }>
  opencodeRelayStop: () => Promise<{
    connected: boolean
    connecting: boolean
    deviceId: string
    backendUrl: string
    lanUrl: string
    opencodeUrl: string
    error?: string
  }>
  opencodeRelayStatus: () => Promise<{
    connected: boolean
    connecting: boolean
    deviceId: string
    backendUrl: string
    lanUrl: string
    opencodeUrl: string
    error?: string
  }>
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
