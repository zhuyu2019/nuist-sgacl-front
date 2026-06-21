import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import { fetchGetChatUnreadSummary, fetchMarkChatConversationRead } from '@/api/chat'
import { useUserStore } from '@/store/modules/user'

type ChatWsPayload = {
  type?: string
  conversationId?: string
  senderUserId?: string
  unreadCount?: number
  totalUnread?: number
  message?: Api.Chat.MessageItem
}

const CHANNEL_NAME = 'nuist-chat-notification'
const STORAGE_EVENT_KEY = 'nuist-chat-notification-event'

export const useChatNotificationStore = defineStore('chatNotification', () => {
  const unreadByConversation = reactive<Record<string, number>>({})
  const connected = ref(false)
  let ws: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let reconnectAttempts = 0
  let channel: BroadcastChannel | null = null
  let storageListenerReady = false

  const unreadTotal = computed(() =>
    Object.values(unreadByConversation).reduce((total, count) => total + count, 0)
  )

  const displayUnreadTotal = computed(() => {
    if (unreadTotal.value <= 0) return ''
    return unreadTotal.value > 99 ? '99+' : String(unreadTotal.value)
  })

  const getWsUrl = () => {
    const userStore = useUserStore()
    const token = userStore.accessToken
    const proxyUrl = import.meta.env.VITE_API_PROXY_URL?.trim()
    const apiUrl = import.meta.env.VITE_API_URL?.trim()
    const baseUrl =
      proxyUrl && proxyUrl !== '/'
        ? proxyUrl
        : apiUrl && apiUrl !== '/'
          ? apiUrl
          : window.location.origin.startsWith('http')
          ? window.location.origin
          : 'http://47.117.90.125:8090'
    const normalizedBaseUrl = baseUrl.replace(/\/$/, '')
    const wsUrl = normalizedBaseUrl.replace(/^http/, 'ws') + '/api/ws'
    return `${wsUrl}${token ? `?token=${encodeURIComponent(token)}` : ''}`
  }

  const setConversationUnread = (conversationId: string, count: number) => {
    if (!conversationId) return
    if (count <= 0) {
      delete unreadByConversation[conversationId]
      return
    }
    unreadByConversation[conversationId] = count
  }

  const increaseConversationUnread = (conversationId: string, step = 1) => {
    if (!conversationId) return
    unreadByConversation[conversationId] = (unreadByConversation[conversationId] || 0) + step
  }

  const syncSummary = (summary: Api.Chat.UnreadSummary) => {
    Object.keys(unreadByConversation).forEach((conversationId) => {
      delete unreadByConversation[conversationId]
    })
    ;(summary.records || []).forEach((item) => {
      setConversationUnread(item.conversationId, item.unreadCount)
    })
  }

  const loadUnreadSummary = async () => {
    const userStore = useUserStore()
    if (!userStore.accessToken) return
    const summary = await fetchGetChatUnreadSummary()
    syncSummary(summary)
  }

  const clearConversationLocal = (conversationId: string) => {
    setConversationUnread(conversationId, 0)
  }

  const markConversationRead = async (conversationId: string, broadcast = true) => {
    if (!conversationId) return
    clearConversationLocal(conversationId)
    try {
      const result = await fetchMarkChatConversationRead(conversationId)
      setConversationUnread(result.conversationId, result.unreadCount)
    } catch {
      // 读取失败时保留本地乐观清零，下一次汇总会重新校正
    }
    if (broadcast) {
      notifyOtherWindows({
        type: 'read',
        conversationId,
      })
    }
  }

  const clearAllLocal = () => {
    Object.keys(unreadByConversation).forEach((conversationId) => {
      delete unreadByConversation[conversationId]
    })
  }

  const handleWsPayload = (payload: ChatWsPayload) => {
    if (payload.type === 'chat_message') {
      const userStore = useUserStore()
      const message = payload.message
      const conversationId = message?.conversationId || payload.conversationId || ''
      const senderUserId = message?.senderUserId || payload.senderUserId || ''
      if (!conversationId || String(senderUserId) === String(userStore.info?.userId || '')) return
      increaseConversationUnread(conversationId)
      return
    }

    if (payload.type === 'chat_unread_sync') {
      if (payload.conversationId) {
        setConversationUnread(payload.conversationId, payload.unreadCount || 0)
      } else {
        void loadUnreadSummary()
      }
      return
    }

    if (payload.type === 'chat_contact_refresh') {
      void loadUnreadSummary()
    }
  }

  const connect = () => {
    const userStore = useUserStore()
    if (!userStore.accessToken) return
    setupCrossWindowSync()
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return

    ws = new WebSocket(getWsUrl())

    ws.onopen = () => {
      connected.value = true
      reconnectAttempts = 0
      void loadUnreadSummary()
    }

    ws.onmessage = (event) => {
      try {
        handleWsPayload(JSON.parse(event.data as string))
      } catch {
        // 忽略非 JSON 心跳消息
      }
    }

    ws.onclose = () => {
      connected.value = false
      ws = null
      if (reconnectTimer) clearTimeout(reconnectTimer)
      reconnectAttempts += 1
      const delay = Math.min(1000 * Math.pow(2, reconnectAttempts - 1), 10000)
      reconnectTimer = setTimeout(() => connect(), delay)
    }

    ws.onerror = () => {
      // 交给 onclose 统一重连
    }
  }

  const disconnect = () => {
    connected.value = false
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (ws) {
      ws.onclose = null
      ws.close()
      ws = null
    }
  }

  const notifyOtherWindows = (payload: Record<string, string>) => {
    if (channel) {
      channel.postMessage(payload)
      return
    }
    localStorage.setItem(
      STORAGE_EVENT_KEY,
      JSON.stringify({
        ...payload,
        time: Date.now(),
      })
    )
  }

  const handleCrossWindowMessage = (payload: any) => {
    if (payload?.type === 'read' && payload.conversationId) {
      clearConversationLocal(payload.conversationId)
    }
    if (payload?.type === 'reload') {
      void loadUnreadSummary()
    }
  }

  const setupCrossWindowSync = () => {
    if (!channel && 'BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME)
      channel.onmessage = (event) => handleCrossWindowMessage(event.data)
    }
    if (!storageListenerReady) {
      window.addEventListener('storage', (event) => {
        if (event.key !== STORAGE_EVENT_KEY || !event.newValue) return
        try {
          handleCrossWindowMessage(JSON.parse(event.newValue))
        } catch {
          // ignore
        }
      })
      storageListenerReady = true
    }
  }

  return {
    unreadByConversation,
    unreadTotal,
    displayUnreadTotal,
    connected,
    connect,
    disconnect,
    loadUnreadSummary,
    markConversationRead,
    clearConversationLocal,
    clearAllLocal,
    notifyOtherWindows
  }
})
