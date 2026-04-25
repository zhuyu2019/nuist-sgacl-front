import { ElectronAPI } from '@electron-toolkit/preload'

interface Api {
  loginSuccess: () => void
  logout: () => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
