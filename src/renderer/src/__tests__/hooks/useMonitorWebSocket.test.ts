/**
 * useMonitorWebSocket 测试
 *
 * 测试 WebSocket 连接管理 hook 的核心功能：
 * - 初始状态
 * - 连接建立与关闭
 * - 消息解析
 * - 重连机制
 * - 资源清理
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { useMonitorWebSocket } from '@/hooks/core/useMonitorWebSocket'

// ── Mock useUserStore ──
// vi.mock 会被 vitest 自动提升到 import 之前
vi.mock('@/store/modules/user', () => ({
  useUserStore: () => ({
    accessToken: 'test-mock-token'
  })
}))

// ── 辅助：挂载一个组件来执行 hook ──
function mountHook() {
  const Comp = defineComponent({
    setup() {
      const result = useMonitorWebSocket()
      return result
    },
    template: '<div />'
  })

  const wrapper = mount(Comp)
  return wrapper
}

describe('useMonitorWebSocket', () => {
  let MockWebSocket: any
  let mockWsInstances: any[]
  let originalWebSocket: any

  beforeEach(() => {
    mockWsInstances = []

    // 保存原生 WebSocket
    originalWebSocket = globalThis.WebSocket

    // Mock WebSocket constructor
    MockWebSocket = vi.fn(function (this: any, url: string) {
      this.url = url
      this.readyState = 0 // CONNECTING
      this.onopen = null
      this.onclose = null
      this.onerror = null
      this.onmessage = null
      this.close = vi.fn(() => {
        this.readyState = 3 // CLOSED
        if (this.onclose) {
          this.onclose(new Event('close'))
        }
      })
      mockWsInstances.push(this)

      // 模拟异步打开
      setTimeout(() => {
        this.readyState = 1 // OPEN
        if (this.onopen) {
          this.onopen(new Event('open'))
        }
      }, 0)
    }) as any

    MockWebSocket.CONNECTING = 0
    MockWebSocket.OPEN = 1
    MockWebSocket.CLOSING = 2
    MockWebSocket.CLOSED = 3

    globalThis.WebSocket = MockWebSocket as any
  })

  afterEach(() => {
    globalThis.WebSocket = originalWebSocket
    vi.clearAllMocks()
  })

  it('应返回正确的初始状态', async () => {
    const wrapper = mountHook()
    await wrapper.vm.$nextTick()

    const vm = wrapper.vm as any
    expect(vm.data).toBeNull()
    expect(vm.connected).toBe(false)
    expect(vm.error).toBeNull()
    expect(vm.rawData).toBeNull()
    expect(typeof vm.connect).toBe('function')
    expect(typeof vm.disconnect).toBe('function')
    expect(typeof vm.reconnect).toBe('function')
  })

  it('connect() 应创建 WebSocket 连接并更新 connected 状态', async () => {
    const wrapper = mountHook()
    await wrapper.vm.$nextTick()

    const vm = wrapper.vm as any
    vm.connect()

    await vi.waitFor(() => {
      expect(vm.connected).toBe(true)
    })

    expect(mockWsInstances.length).toBeGreaterThanOrEqual(1)
    const wsInstance = mockWsInstances[0]
    expect(wsInstance.url).toContain('/api/monitor/ws')
    expect(wsInstance.url).toContain('token=test-mock-token')
  })

  it('应正确解析 monitor_data 消息', async () => {
    const wrapper = mountHook()
    await wrapper.vm.$nextTick()

    const vm = wrapper.vm as any
    vm.connect()

    await vi.waitFor(() => {
      expect(vm.connected).toBe(true)
    })

    const testData = {
      type: 'monitor_data',
      data: {
        system: { cpu: 50 },
        redis: { connected: true },
        api_stats: { total_requests: 100 }
      },
      timestamp: Date.now()
    }

    // 模拟接收消息
    const wsInstance = mockWsInstances[0]
    wsInstance.onmessage({ data: JSON.stringify(testData) } as MessageEvent)

    expect(vm.data).toEqual(testData.data)
    expect(vm.rawData).toEqual(testData)
    expect(vm.error).toBeNull()
  })

  it('应忽略非 JSON 消息（ping/pong）', async () => {
    const wrapper = mountHook()
    await wrapper.vm.$nextTick()

    const vm = wrapper.vm as any
    vm.connect()

    await vi.waitFor(() => {
      expect(vm.connected).toBe(true)
    })

    const wsInstance = mockWsInstances[0]
    // 发送非 JSON 消息（如 ping）
    wsInstance.onmessage({ data: 'ping' } as MessageEvent)

    expect(vm.data).toBeNull()
  })

  it('disconnect() 应关闭连接并清理状态', async () => {
    const wrapper = mountHook()
    await wrapper.vm.$nextTick()

    const vm = wrapper.vm as any
    vm.connect()

    await vi.waitFor(() => {
      expect(vm.connected).toBe(true)
    })

    vm.disconnect()

    expect(vm.connected).toBe(false)
    const wsInstance = mockWsInstances[0]
    expect(wsInstance.close).toHaveBeenCalled()
  })

  it('reconnect() 应断开后重新连接', async () => {
    const wrapper = mountHook()
    await wrapper.vm.$nextTick()

    const vm = wrapper.vm as any
    vm.connect()

    await vi.waitFor(() => {
      expect(vm.connected).toBe(true)
    })

    const initialWs = mockWsInstances[0]
    vm.reconnect()

    // 旧的连接应关闭
    expect(initialWs.close).toHaveBeenCalled()

    // 应创建新连接
    await vi.waitFor(() => {
      expect(mockWsInstances.length).toBeGreaterThanOrEqual(2)
    })
  })
})
