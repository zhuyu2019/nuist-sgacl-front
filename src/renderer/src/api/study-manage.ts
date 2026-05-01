import request from '@/utils/http'

export function fetchStartStudy(params: Api.StudyManage.StudyStartParams) {
  return request.post<{ recordId: string }>({
    url: '/api/study/start',
    params
  })
}

export function fetchHeartbeat(params: Api.StudyManage.StudyHeartbeatParams) {
  return request.post({
    url: '/api/study/heartbeat',
    params
  })
}

export function fetchEndStudy(params: Api.StudyManage.StudyEndParams) {
  return request.post({
    url: '/api/study/end',
    params
  })
}

export function fetchGetDailyStats(startDate?: string, endDate?: string) {
  return request.get<Api.StudyManage.StudyDailyItem[]>({
    url: '/api/study/stats/daily',
    params: { startDate, endDate }
  })
}

export function fetchGetStudySummary(days: number = 30) {
  return request.get<Api.StudyManage.StudySummary>({
    url: '/api/study/stats/summary',
    params: { days }
  })
}

export function fetchGetStudyRecords(params: Api.StudyManage.StudySearchParams) {
  return request.get<Api.StudyManage.StudyRecordList>({
    url: '/api/study/records',
    params
  })
}
