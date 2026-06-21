/**
 * useMonitorWebSocket — 监控 WebSocket 连接管理
 *
 * 连接到 /api/monitor/ws 端点，接收实时监控数据推送。
 * 遵循 task.ts 的 WebSocket 使用模式：
 * - Token 通过 useUserStore().accessToken 获取
 * - 使用原生 WebSocket 对象
 * - 指数退避重连（1s → 2s → 4s → ... → 30s max）
 * - onUnmounted 时自动清理
 *
 * ## 使用示例
 *
 * ```typescript
 * const { data, connected, error, reconnect } = useMonitorWebSocket()
 *
 * onMounted(() => {
 *   connect() // 手动建立连接
 * })
 * ```
 */
import { ref, onUnmounted } from 'vue'
import { useUserStore } from '@/store/modules/user'

export interface MonitorWSData {
  system: any
  redis: any
  api_stats: any
}

export interface MonitorWSMessage {
  type: 'monitor_data'
  data: MonitorWSData
  timestamp: number
}

export function useMonitorWebSocket() {
  const data = ref<MonitorWSData | null>(null)
  const connected = ref(false)
  const error = ref<string | null>(null)
  const rawData = ref<MonitorWSMessage | null>(null)

  let ws: WebSocket | null = null
  let reconnectAttempts = 0
  const MAX_RECONNECT = 10
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  /**
   * 构建 WebSocket URL
   * 从环境变量中提取 host，拼接 token 参数
   */
  function getWsUrl(): string {
    const userStore = useUserStore()
    const token = userStore.accessToken
    const baseUrl =
      import.meta.env.VITE_API_PROXY_URL ||
      import.meta.env.VITE_API_URL ||
      'http://47.117.90.125:8090'
    const normalizedBaseUrl = baseUrl.replace(/\/$/, '')
    const wsUrl = normalizedBaseUrl.replace(/^http/, 'ws') + '/api/monitor/ws'
    return `${wsUrl}${token ? `?token=${token}` : ''}`
  }

  /**
   * 建立 WebSocket 连接
   * 如果已有连接处于 OPEN 或 CONNECTING 状态则跳过
   */
  function connect() {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return

    try {
      const url = getWsUrl()
      ws = new WebSocket(url)

      ws.onopen = () => {
        reconnectAttempts = 0
        connected.value = true
        error.value = null
      }

      ws.onmessage = (event: MessageEvent) => {
        try {
          const msg: MonitorWSMessage = JSON.parse(event.data as string)
          console.log('[MonitorWS] received:', msg.type, msg.data ? Object.keys(msg.data) : 'no data')
          if (msg.type === 'monitor_data') {
            rawData.value = msg
            data.value = msg.data
            error.value = null
          }
        } catch {
          // ignore non-json messages (ping/pong)
        }
      }

      ws.onerror = () => {
        error.value = 'WebSocket connection error'
      }

      ws.onclose = () => {
        ws = null
        connected.value = false
        if (reconnectAttempts < MAX_RECONNECT) {
          reconnectAttempts++
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts - 1), 30000)
          reconnectTimer = setTimeout(() => connect(), delay)
        } else {
          error.value = 'Max reconnection attempts reached'
        }
      }
    } catch {
      error.value = 'Failed to create WebSocket connection'
      connected.value = false
    }
  }

  /**
   * 断开 WebSocket 连接并清理资源
   */
  function disconnect() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (ws) {
      ws.onclose = null // 防止触发重连
      ws.close()
      ws = null
    }
    connected.value = false
  }

  /**
   * 手动重连：断开后重新建立连接
   */
  function reconnect() {
    disconnect()
    reconnectAttempts = 0
    connect()
  }

  // 组件卸载时自动断开
  onUnmounted(() => {
    disconnect()
  })

  return {
    data,
    connected,
    error,
    rawData,
    connect,
    disconnect,
    reconnect
  }
}

export type UseMonitorWebSocketReturn = ReturnType<typeof useMonitorWebSocket>
