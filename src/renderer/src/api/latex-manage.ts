import request from '@/utils/http'

/**
 * 获取 LaTeX 项目列表
 */
export function fetchGetLatexProjectList(params: Api.LatexManage.LatexSearchParams) {
  return request.get<Api.LatexManage.LatexProjectItem[]>({
    url: '/api/latex/project/list',
    params
  })
}

/**
 * 获取 LaTeX 项目详情
 */
export function fetchGetLatexProjectDetail(projectId: string) {
  return request.get<Api.LatexManage.LatexProjectItem>({
    url: `/api/latex/project/${projectId}`
  })
}

/**
 * 创建 LaTeX 项目
 */
export function fetchCreateLatexProject(params: Api.LatexManage.LatexProjectCreate) {
  return request.post<{ id: string }>({
    url: '/api/latex/project',
    data: params
  })
}

/**
 * 更新 LaTeX 项目
 */
export function fetchUpdateLatexProject(
  projectId: string,
  params: Api.LatexManage.LatexProjectUpdate
) {
  return request.put({
    url: `/api/latex/project/${projectId}`,
    data: params
  })
}

/**
 * 删除 LaTeX 项目
 */
export function fetchDeleteLatexProject(projectId: string) {
  return request.del({
    url: `/api/latex/project/${projectId}`
  })
}

/**
 * 获取 LaTeX 模板列表
 */
export function fetchGetLatexTemplateList() {
  return request.get<Api.LatexManage.LatexTemplateItem[]>({
    url: '/api/latex/template/list'
  })
}

/**
 * 创建 LaTeX 模板
 */
export function fetchCreateLatexTemplate(data: Api.LatexManage.LatexTemplateCreate) {
  return request.post<{ id: string }>({
    url: '/api/latex/template',
    data
  })
}

/**
 * 更新 LaTeX 模板元数据
 */
export function fetchUpdateLatexTemplate(id: string, data: Api.LatexManage.LatexTemplateUpdate) {
  return request.put({
    url: `/api/latex/template/${id}`,
    data
  })
}

/**
 * 删除 LaTeX 模板
 */
export function fetchDeleteLatexTemplate(id: string) {
  return request.del({
    url: `/api/latex/template/${id}`
  })
}

/**
 * 获取 LaTeX 文件列表
 */
export function fetchGetLatexFileList(projectId: string) {
  return request.get<Api.LatexManage.LatexFileItem[]>({
    url: '/api/latex/file/list',
    params: { project_id: projectId }
  })
}

/**
 * 获取 LaTeX 文件树（后端构建的嵌套结构）
 */
export function fetchGetLatexFileTree(projectId: string) {
  return request.get<Api.LatexManage.LatexFileTreeNode[]>({
    url: '/api/latex/file/tree',
    params: { project_id: projectId }
  })
}

/**
 * 创建 LaTeX 文件/目录
 */
export function fetchCreateLatexFile(params: Api.LatexManage.LatexFileCreate) {
  return request.post<{ id: string }>({
    url: '/api/latex/file',
    data: params
  })
}

/**
 * 更新 LaTeX 文件信息
 */
export function fetchUpdateLatexFile(fileId: string, params: Api.LatexManage.LatexFileUpdate) {
  return request.put({
    url: `/api/latex/file/${fileId}`,
    data: params
  })
}

/**
 * 删除 LaTeX 文件/目录
 */
export function fetchDeleteLatexFile(fileId: string) {
  return request.del({
    url: `/api/latex/file/${fileId}`
  })
}

/**
 * 获取 LaTeX 文件内容
 */
export function fetchGetLatexFileContent(
  fileId: string,
  options?: { showErrorMessage?: boolean }
) {
  return request.get<any>({
    url: `/api/latex/file/${fileId}/content`,
    showErrorMessage: options?.showErrorMessage
  })
}

/**
 * 保存 LaTeX 文件内容
 */
export function fetchSaveLatexFileContent(fileId: string, content: string) {
  return request.put({
    url: `/api/latex/file/${fileId}/content`,
    data: { content }
  })
}

/**
 * 上传 LaTeX 文件（multipart/form-data）
 */
export function fetchUploadLatexFile(formData: FormData) {
  return request.post<Api.LatexManage.LatexFileItem>({
    url: '/api/latex/file/upload',
    data: formData
  })
}

/**
 * 获取 LaTeX 项目快照列表
 */
export function fetchGetLatexSnapshotList(projectId: string) {
  return request.get<Api.LatexManage.LatexSnapshotItem[]>({
    url: '/api/latex/snapshot/list',
    params: { project_id: projectId }
  })
}

/**
 * 获取 LaTeX 快照详情（含文件列表）
 */
export function fetchGetLatexSnapshotDetail(snapshotId: string) {
  return request.get<Api.LatexManage.LatexSnapshotDetailItem>({
    url: `/api/latex/snapshot/${snapshotId}`
  })
}

/**
 * 创建 LaTeX 项目快照
 */
export function fetchCreateLatexSnapshot(params: Api.LatexManage.LatexSnapshotCreate) {
  return request.post<{ id: string }>({
    url: '/api/latex/snapshot',
    data: params
  })
}

/**
 * 恢复 LaTeX 项目快照
 */
export function fetchRestoreLatexSnapshot(snapshotId: string) {
  return request.post({
    url: `/api/latex/snapshot/${snapshotId}/restore`
  })
}

/**
 * 删除 LaTeX 项目快照
 */
export function fetchDeleteLatexSnapshot(snapshotId: string) {
  return request.del({
    url: `/api/latex/snapshot/${snapshotId}`
  })
}

/**
 * 编译 LaTeX 项目（后端 XeLaTeX）
 */
export function fetchCompileLatex(params: Api.LatexManage.LatexCompileRequest) {
  return request.post<Api.LatexManage.LatexCompileResponse>({
    url: '/api/latex/compile',
    data: params
  })
}

/**
 * 清理 LaTeX 编译缓存
 */
export function fetchCleanLatexCompileCache(projectId: string) {
  return request.del<Api.LatexManage.LatexCleanCompileCacheResponse>({
    url: `/api/latex/compile/cache/${projectId}`
  })
}
