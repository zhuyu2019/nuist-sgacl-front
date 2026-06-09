import { BrowserWindow } from 'electron'
import {
  WindowType,
  windowConfigs,
  createBrowserWindow,
  revealBrowserWindow
} from './window-config'

interface WindowInstance {
  window: BrowserWindow
  type: WindowType
  id: string
}

class WindowManager {
  private windows: Map<string, WindowInstance> = new Map()
  private singleWindows: Map<WindowType, string> = new Map()
  private idCounter = 0

  generateId(): string {
    return `${Date.now()}-${++this.idCounter}`
  }

  create(type: WindowType, params?: Record<string, string>): BrowserWindow {
    const config = windowConfigs[type]
    const id = this.generateId()

    if (config.single) {
      const existingId = this.singleWindows.get(type)
      if (existingId) {
        const instance = this.windows.get(existingId)
        if (instance && !instance.window.isDestroyed()) {
          revealBrowserWindow(instance.window)
          return instance.window
        }
      }
    }

    const window = createBrowserWindow(type, params)

    const instance: WindowInstance = {
      window,
      type,
      id
    }

    this.windows.set(id, instance)

    if (config.single) {
      this.singleWindows.set(type, id)
    }

    window.on('closed', () => {
      this.windows.delete(id)
      if (config.single) {
        this.singleWindows.delete(type)
      }
    })

    return window
  }

  get(id: string): BrowserWindow | undefined {
    return this.windows.get(id)?.window
  }

  getByType(type: WindowType): BrowserWindow[] {
    const result: BrowserWindow[] = []
    this.windows.forEach((instance) => {
      if (instance.type === type && !instance.window.isDestroyed()) {
        result.push(instance.window)
      }
    })
    return result
  }

  getSingle(type: WindowType): BrowserWindow | undefined {
    const id = this.singleWindows.get(type)
    if (!id) return undefined
    const instance = this.windows.get(id)
    return instance && !instance.window.isDestroyed() ? instance.window : undefined
  }

  close(id: string): void {
    const instance = this.windows.get(id)
    if (instance && !instance.window.isDestroyed()) {
      instance.window.close()
    }
  }

  closeByType(type: WindowType): void {
    this.windows.forEach((instance) => {
      if (instance.type === type && !instance.window.isDestroyed()) {
        instance.window.close()
      }
    })
  }

  closeAll(): void {
    this.windows.forEach((instance) => {
      if (!instance.window.isDestroyed()) {
        instance.window.close()
      }
    })
  }

  broadcast(channel: string, data: unknown): void {
    this.windows.forEach((instance) => {
      if (!instance.window.isDestroyed()) {
        instance.window.webContents.send(channel, data)
      }
    })
  }

  getAll(): BrowserWindow[] {
    const result: BrowserWindow[] = []
    this.windows.forEach((instance) => {
      if (!instance.window.isDestroyed()) {
        result.push(instance.window)
      }
    })
    return result
  }

  getCount(): number {
    return this.windows.size
  }

  getType(window: BrowserWindow): WindowType | undefined {
    for (const [, instance] of this.windows) {
      if (instance.window === window) {
        return instance.type
      }
    }
    return undefined
  }

  getWindowId(window: BrowserWindow): string | undefined {
    for (const [id, instance] of this.windows) {
      if (instance.window === window) {
        return id
      }
    }
    return undefined
  }

  getOldestByType(type: WindowType): BrowserWindow | undefined {
    let oldestId: string | null = null
    this.windows.forEach((instance, id) => {
      if (instance.type === type && !instance.window.isDestroyed()) {
        if (!oldestId || id < oldestId) {
          oldestId = id
        }
      }
    })
    if (!oldestId) return undefined
    return this.windows.get(oldestId)?.window
  }
}

export const windowManager = new WindowManager()
export type { WindowInstance }
