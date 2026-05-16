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
  updateMaxInstances: (type: string, count: number) => void
  openDownloadWindow: (url?: string, name?: string) => void
  openAiAssistant: (convId?: string) => void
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
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
