import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock http module before imports
vi.mock('@/utils/http', () => ({
  default: {
    get: vi.fn()
  }
}))

// Import API functions after mock is set up
const {
  fetchMonitorResources,
  fetchMonitorRedis,
  fetchMonitorApiStats,
  fetchMonitorAll
} = await import('@/api/monitor')

describe('系统监控 API 函数', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetchMonitorResources 调用 GET /api/monitor/resources', async () => {
    const mockHttp = (await import('@/utils/http')).default
    vi.mocked(mockHttp.get).mockResolvedValue({
      code: 200,
      data: { cpu: { percent: 50 } }
    })

    await fetchMonitorResources()

    expect(mockHttp.get).toHaveBeenCalledTimes(1)
    expect(mockHttp.get).toHaveBeenCalledWith({ url: '/api/monitor/resources' })
  })

  it('fetchMonitorRedis 调用 GET /api/monitor/redis', async () => {
    const mockHttp = (await import('@/utils/http')).default
    vi.mocked(mockHttp.get).mockResolvedValue({
      code: 200,
      data: { connected: true }
    })

    await fetchMonitorRedis()

    expect(mockHttp.get).toHaveBeenCalledTimes(1)
    expect(mockHttp.get).toHaveBeenCalledWith({ url: '/api/monitor/redis' })
  })

  it('fetchMonitorApiStats 调用 GET /api/monitor/api-stats', async () => {
    const mockHttp = (await import('@/utils/http')).default
    vi.mocked(mockHttp.get).mockResolvedValue({
      code: 200,
      data: { total_requests: 10 }
    })

    await fetchMonitorApiStats()

    expect(mockHttp.get).toHaveBeenCalledTimes(1)
    expect(mockHttp.get).toHaveBeenCalledWith({ url: '/api/monitor/api-stats' })
  })

  it('fetchMonitorAll 调用 GET /api/monitor/all', async () => {
    const mockHttp = (await import('@/utils/http')).default
    vi.mocked(mockHttp.get).mockResolvedValue({
      code: 200,
      data: { system: {}, redis: {}, api_stats: {} }
    })

    await fetchMonitorAll()

    expect(mockHttp.get).toHaveBeenCalledTimes(1)
    expect(mockHttp.get).toHaveBeenCalledWith({ url: '/api/monitor/all' })
  })

  it('fetchMonitorResources 返回正确数据格式', async () => {
    const mockHttp = (await import('@/utils/http')).default
    const mockData = {
      cpu: { percent: 45.5, per_cpu: [40.0, 55.0], cores: 8 },
      memory: { percent: 60.2, total: '16.0 GB', used: '9.6 GB' },
      disks: [
        {
          mountpoint: 'C:\\',
          total: '256 GB',
          used: '128 GB',
          free: '128 GB',
          percent: 55.0
        }
      ],
      timestamp: 1234567890.0
    }
    vi.mocked(mockHttp.get).mockResolvedValue(mockData)

    const result = await fetchMonitorResources()

    expect(result.cpu.percent).toBe(45.5)
    expect(result.disks).toHaveLength(1)
    expect(result.disks[0].mountpoint).toBe('C:\\')
  })
})
