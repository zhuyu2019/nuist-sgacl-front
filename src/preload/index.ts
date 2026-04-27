import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  loginSuccess: () => ipcRenderer.send('login-success'),
  logout: () => ipcRenderer.send('logout'),
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),
  openPdfReader: (pdfUrl: string) => ipcRenderer.send('open-pdf-reader', pdfUrl),
  openNoteEditor: (notebookId: string, noteId?: string) => ipcRenderer.send('open-note-editor', { notebookId, noteId }),
  openDownloadWindow: (url?: string) => ipcRenderer.send('open-download-window', url),
  getPendingDownloadUrl: () => ipcRenderer.invoke('get-pending-download-url'),
  startDownload: (url: string, name: string, recordId: string) =>
    ipcRenderer.send('start-download', { url, name, recordId }),
  getDownloadPath: () => ipcRenderer.invoke('get-download-path'),
  setDownloadPath: (path: string) => ipcRenderer.invoke('set-download-path', path),
  getDirectorySize: (dirPath: string) => ipcRenderer.invoke('get-directory-size', dirPath),
  selectDownloadPath: () => ipcRenderer.invoke('select-download-path'),
  openDownloadFolder: (filePath: string) => ipcRenderer.send('open-download-folder', filePath),
  deleteDownloadFile: (filePath: string) => ipcRenderer.invoke('delete-download-file', filePath),
  onDownloadStarted: (callback: (data: { name: string; recordId: string }) => void) => {
    ipcRenderer.on('download-started', (_event, data) => callback(data))
  },
  onDownloadProgress: (callback: (data: { recordId: string; progress: number; receivedBytes: number; totalBytes: number }) => void) => {
    ipcRenderer.on('download-progress', (_event, data) => callback(data))
  },
  onDownloadComplete: (callback: (data: { recordId: string; filePath: string }) => void) => {
    ipcRenderer.on('download-complete', (_event, data) => callback(data))
  },
  onDownloadError: (callback: (data: { recordId: string; error: string }) => void) => {
    ipcRenderer.on('download-error', (_event, data) => callback(data))
  },
  removeDownloadListeners: () => {
    ipcRenderer.removeAllListeners('download-started')
    ipcRenderer.removeAllListeners('download-progress')
    ipcRenderer.removeAllListeners('download-complete')
    ipcRenderer.removeAllListeners('download-error')
  }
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
