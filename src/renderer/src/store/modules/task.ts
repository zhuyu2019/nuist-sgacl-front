import { defineStore } from 'pinia'
import { reactive, watch } from 'vue'
import { useUserStore } from '@/store/modules/user'

export interface TaskProgress {
  taskId: string
  progress: number
  message: string
  state: string
  download_token?: string
  filename?: string
  sub_task_id?: string
  error?: string
}

export const useTaskStore = defineStore('task', () => {
  const tasks = reactive<Record<string, TaskProgress>>({})
  let ws: WebSocket | null = null
  let reconnectAttempts = 0
  const MAX_RECONNECT = 5

  function getWsUrl(): string {
    const userStore = useUserStore()
    const token = userStore.accessToken
    const baseUrl =
      import.meta.env.VITE_API_PROXY_URL ||
      import.meta.env.VITE_API_URL ||
      'http://47.117.90.125:8090'
    const normalizedBaseUrl = baseUrl.replace(/\/$/, '')
    const wsUrl = normalizedBaseUrl.replace(/^http/, 'ws') + '/api/ws'
    return `${wsUrl}${token ? `?token=${token}` : ''}`
  }

  function connect() {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return

    const url = getWsUrl()
    ws = new WebSocket(url)

    ws.onopen = () => {
      reconnectAttempts = 0
    }

    ws.onmessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data as string)
        if (
          data.type === 'task_progress' ||
          data.type === 'task_done' ||
          data.type === 'task_error'
        ) {
          const tid = data.taskId
          if (!tid) return
          tasks[tid] = {
            taskId: tid,
            progress: data.progress ?? 0,
            message: data.message ?? '',
            state:
              data.state ??
              (data.type === 'task_done'
                ? 'SUCCESS'
                : data.type === 'task_error'
                  ? 'FAILURE'
                  : 'PROCESSING'),
            download_token: data.download_token,
            filename: data.filename,
            sub_task_id: data.sub_task_id,
            error: data.error
          }
        }
      } catch {
        // ignore non-json (ping/pong)
      }
    }

    ws.onclose = () => {
      ws = null
      if (reconnectAttempts < MAX_RECONNECT) {
        reconnectAttempts++
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts - 1), 10000)
        setTimeout(() => connect(), delay)
      }
    }

    ws.onerror = () => {
      // onclose will fire after this
    }
  }

  function subscribe(taskId: string) {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      tasks[taskId] = { taskId, progress: 0, message: '等待中', state: 'PENDING' }
      connect()
      const checkConnected = setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'subscribe', taskId }))
          clearInterval(checkConnected)
        }
      }, 200)
      setTimeout(() => clearInterval(checkConnected), 15000)
      return
    }
    tasks[taskId] = { taskId, progress: 0, message: '等待中', state: 'PENDING' }
    ws.send(JSON.stringify({ type: 'subscribe', taskId }))
  }

  function unsubscribe(taskId: string) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'unsubscribe', taskId }))
    }
    delete tasks[taskId]
  }

  function onTaskDone(taskId: string, cb: (p: TaskProgress) => void) {
    if (tasks[taskId]?.state === 'SUCCESS' || tasks[taskId]?.state === 'FAILURE') {
      cb(tasks[taskId])
      return
    }
    const stop = watch(
      () => tasks[taskId],
      (p) => {
        if (p?.state === 'SUCCESS' || p?.state === 'FAILURE') {
          cb(p)
          stop()
        }
      },
      { immediate: false }
    )
  }

  function getTask(taskId: string): TaskProgress | undefined {
    return tasks[taskId]
  }

  return { tasks, connect, subscribe, unsubscribe, onTaskDone, getTask }
})
