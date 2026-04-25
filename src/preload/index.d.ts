import { ElectronAPI } from '@electron-toolkit/preload'

interface Api {
  loginSuccess: () => void
  logout: () => void
  minimizeWindow: () => void
  closeWindow: () => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
