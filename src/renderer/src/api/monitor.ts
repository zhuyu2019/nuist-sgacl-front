import request from '@/utils/http'

/** 获取系统资源 */
export function fetchMonitorResources() {
  return request.get<Api.Monitor.SystemResources>({ url: '/api/monitor/resources' })
}

/** 获取 Redis 状态 */
export function fetchMonitorRedis() {
  return request.get<Api.Monitor.RedisStatusInfo>({ url: '/api/monitor/redis' })
}

/** 获取 API 统计 */
export function fetchMonitorApiStats() {
  return request.get<Api.Monitor.ApiStats>({ url: '/api/monitor/api-stats' })
}

/** 获取全量监控数据 */
export function fetchMonitorAll() {
  return request.get<Api.Monitor.MonitorAllData>({ url: '/api/monitor/all' })
}
