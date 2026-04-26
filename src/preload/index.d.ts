import { ElectronAPI } from '@electron-toolkit/preload'

interface Api {
  loginSuccess: () => void
  logout: () => void
  minimizeWindow: () => void
  maximizeWindow: () => void
  closeWindow: () => void
  openPdfReader: (pdfUrl: string) => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
