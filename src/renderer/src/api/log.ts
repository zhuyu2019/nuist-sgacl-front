import request from '@/utils/http'

// ==================== 登录日志 ====================

/** 获取登录日志列表 */
export function fetchLoginLogList(params: Api.Log.LoginLogSearchParams) {
  return request.get<Api.Log.LoginLogListResponse>({
    url: '/api/login-log/list',
    params
  })
}

/** 获取登录日志详情 */
export function fetchLoginLogDetail(id: string) {
  return request.get<Api.Log.LoginLogItem>({
    url: `/api/login-log/${id}`
  })
}

// ==================== 操作日志 ====================

/** 获取操作日志列表 */
export function fetchOperationLogList(params: Api.Log.OperationLogSearchParams) {
  return request.get<Api.Log.OperationLogListResponse>({
    url: '/api/operation-log/list',
    params
  })
}

/** 获取操作日志详情 */
export function fetchOperationLogDetail(id: string) {
  return request.get<Api.Log.OperationLogItem>({
    url: `/api/operation-log/${id}`
  })
}
