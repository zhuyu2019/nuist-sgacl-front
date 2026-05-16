import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  loginSuccess: () => ipcRenderer.send('login-success'),
  silentLoginSuccess: () => ipcRenderer.send('silent-login-success'),
  closeSplash: () => ipcRenderer.send('close-splash'),
  logout: () => ipcRenderer.send('logout'),
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),
  pinWindow: () => ipcRenderer.invoke('window-pin'),
  navigateMain: (path: string) => ipcRenderer.send('navigate-main', path),
  onNavigateMain: (callback: (path: string) => void) => {
    ipcRenderer.on('main-navigate', (_event, path) => callback(path))
  },
  removeNavigateMainListeners: () => {
    ipcRenderer.removeAllListeners('main-navigate')
  },
  openPdfReader: (pdfUrl: string, title?: string, paperId?: string, convId?: string) =>
    ipcRenderer.send('open-pdf-reader', pdfUrl, title, paperId, convId),
  openNoteEditor: (notebookId: string, noteId?: string, convId?: string) =>
    ipcRenderer.send('open-note-editor', { notebookId, noteId, convId }),
  openLatexEditor: (params: { projectId: string }) =>
    ipcRenderer.send('open-latex-editor', params),
  updateMaxInstances: (type: string, count: number) =>
    ipcRenderer.invoke('update-max-instances', type, count),
  openDownloadWindow: (url?: string, name?: string) =>
    ipcRenderer.send('open-download-window', url, name),
  openAiAssistant: (convId?: string) => ipcRenderer.send('open-ai-assistant', convId),
  getPendingDownloadUrl: () => ipcRenderer.invoke('get-pending-download-url'),
  getPendingDownloadName: () => ipcRenderer.invoke('get-pending-download-name'),
  getDirectorySize: (dirPath: string) => ipcRenderer.invoke('get-directory-size', dirPath),
  startDownload: (url: string, name: string, recordId: string) =>
    ipcRenderer.send('start-download', { url, name, recordId }),
  getDownloadPath: () => ipcRenderer.invoke('get-download-path'),
  setDownloadPath: (path: string) => ipcRenderer.invoke('set-download-path', path),
  selectDownloadPath: () => ipcRenderer.invoke('select-download-path'),
  openDownloadFolder: (filePath: string) => ipcRenderer.send('open-download-folder', filePath),
  deleteDownloadFile: (filePath: string) => ipcRenderer.invoke('delete-download-file', filePath),
  onDownloadStarted: (callback: (data: { name: string; recordId: string }) => void) => {
    ipcRenderer.on('download-started', (_event, data) => callback(data))
  },
  onDownloadProgress: (
    callback: (data: {
      recordId: string
      progress: number
      receivedBytes: number
      totalBytes: number
    }) => void
  ) => {
    ipcRenderer.on('download-progress', (_event, data) => callback(data))
  },
  onDownloadComplete: (callback: (data: { recordId: string; filePath: string }) => void) => {
    ipcRenderer.on('download-complete', (_event, data) => callback(data))
  },
  onDownloadError: (callback: (data: { recordId: string; error: string }) => void) => {
    ipcRenderer.on('download-error', (_event, data) => callback(data))
  },
  onNewDownloadUrl: (callback: (url: string) => void) => {
    ipcRenderer.on('new-download-url', (_event, url) => callback(url))
  },
  onNewDownloadName: (callback: (name: string) => void) => {
    ipcRenderer.on('new-download-name', (_event, name) => callback(name))
  },
  removeDownloadListeners: () => {
    ipcRenderer.removeAllListeners('download-started')
    ipcRenderer.removeAllListeners('download-progress')
    ipcRenderer.removeAllListeners('download-complete')
    ipcRenderer.removeAllListeners('download-error')
    ipcRenderer.removeAllListeners('new-download-url')
    ipcRenderer.removeAllListeners('new-download-name')
  },
  getTheme: () => ipcRenderer.invoke('get-theme'),
  setTheme: (themeMode: 'auto' | 'light' | 'dark') => ipcRenderer.send('set-theme', themeMode),
  onWindowResizing: (callback: () => void) => {
    ipcRenderer.on('window-resizing', () => callback())
  },
  onWindowResized: (callback: () => void) => {
    ipcRenderer.on('window-resized', () => callback())
  },
  removeResizeListeners: () => {
    ipcRenderer.removeAllListeners('window-resizing')
    ipcRenderer.removeAllListeners('window-resized')
  },
  saveCredentials: (username: string, password: string) =>
    ipcRenderer.invoke('save-credentials', username, password),
  loadCredentials: () => ipcRenderer.invoke('load-credentials'),
  clearCredentials: () => ipcRenderer.invoke('clear-credentials'),
  executeLocalTool: (args: { command: string; workdir?: string }) =>
    ipcRenderer.invoke('local-tool:execute', args)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
