import request from '@/utils/http'

export function fetchGetProjectList(params: Api.ProjectManage.ProjectSearchParams) {
  return request.get<Api.ProjectManage.ProjectListResponse>({
    url: '/api/project/list',
    params
  })
}

export function fetchCreateProject(data: Api.ProjectManage.ProjectCreate) {
  return request.post<Api.ProjectManage.ProjectItem>({
    url: '/api/project/create',
    data
  })
}

export function fetchUpdateProject(projectId: string, data: Api.ProjectManage.ProjectUpdate) {
  return request.put<Api.ProjectManage.ProjectItem>({
    url: `/api/project/${projectId}`,
    data
  })
}

export function fetchDeleteProject(projectId: string) {
  return request.del({
    url: `/api/project/${projectId}`
  })
}
