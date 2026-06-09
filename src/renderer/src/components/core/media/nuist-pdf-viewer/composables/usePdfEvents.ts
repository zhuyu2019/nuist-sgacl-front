import type { Annotation } from '../types'

type EventMap = {
  'text:highlight': { text: string; pageNumber: number }
  'text:note': { text: string }
  'text:translate': { type: 'translate'; text: string; suffix: string; pageNumber?: number }
  'text:explain': { type: 'explain'; text: string; suffix: string; pageNumber?: number }
  'page:rendered': { pageNumber: number }
  'page:released': { pageNumber: number }
  'scale:changed': { scale: number }
  'page:change': { page: number }
  'annotation:click': { annotation: Annotation }
}

type Handler<T> = (data: T) => void

const listeners = new Map<string, Set<Handler<any>>>()

export function usePdfEvents() {
  function on<K extends keyof EventMap>(event: K, handler: Handler<EventMap[K]>): () => void {
    if (!listeners.has(event)) {
      listeners.set(event, new Set())
    }
    listeners.get(event)!.add(handler)

    return () => {
      off(event, handler)
    }
  }

  function off<K extends keyof EventMap>(event: K, handler: Handler<EventMap[K]>): void {
    const set = listeners.get(event)
    if (set) {
      set.delete(handler)
    }
  }

  function emit<K extends keyof EventMap>(event: K, data: EventMap[K]): void {
    const set = listeners.get(event)
    if (set) {
      set.forEach((handler) => {
        try {
          handler(data)
        } catch (e) {
          console.error(`[PdfEvents] Error in handler for "${String(event)}":`, e)
        }
      })
    }
  }

  function clear(): void {
    listeners.clear()
  }

  return { on, off, emit, clear }
}
