import request from '@/utils/http'

/** 获取知识库列表 */
export function fetchKnowledgeList(params?: { page?: number; pageSize?: number }) {
  return request.get<Api.Common.PaginatedResponse<Api.Knowledge.KnowledgeItem>>({
    url: '/api/knowledge/list',
    params
  })
}

/** 创建知识库 */
export function fetchCreateKnowledge(params: {
  name: string
  category?: string
  description?: string
  chunkSize?: number
  chunkOverlap?: number
}) {
  return request.post({
    url: '/api/knowledge',
    params
  })
}

/** 更新知识库 */
export function fetchUpdateKnowledge(
  id: string,
  params: {
    name?: string
    category?: string
    description?: string
    chunkSize?: number
    chunkOverlap?: number
  }
) {
  return request.put({
    url: `/api/knowledge/${id}`,
    params
  })
}

/** 删除知识库 */
export function fetchDeleteKnowledge(id: string) {
  return request.del({
    url: `/api/knowledge/${id}`
  })
}

/** 获取知识库文档列表 */
export function fetchDocumentList(
  knowledgeId: string,
  params?: { page?: number; pageSize?: number }
) {
  return request.get<Api.Common.PaginatedResponse<Api.Knowledge.DocumentItem>>({
    url: `/api/knowledge/${knowledgeId}/documents`,
    params
  })
}

/** 从论文添加文档 */
export function fetchAddFromPaper(knowledgeId: string, paperIds: string[]) {
  return request.post({
    url: `/api/knowledge/${knowledgeId}/documents/from-paper`,
    params: { paper_ids: paperIds }
  })
}

/** 从笔记添加文档 */
export function fetchAddFromNote(knowledgeId: string, noteIds: string[]) {
  return request.post<{ added: number; task_ids: string[] }>({
    url: `/api/knowledge/${knowledgeId}/documents/from-note`,
    params: { note_ids: noteIds }
  })
}

/** 上传PDF到知识库 (返回 taskId 用于 SSE 跟踪处理进度) */
export function fetchUploadDocument(
  knowledgeId: string,
  file: File,
  onUploadProgress?: (percent: number) => void
) {
  const formData = new FormData()
  formData.append('file', file)
  return request.post<Api.Knowledge.UploadResult>({
    url: `/api/knowledge/${knowledgeId}/documents/upload`,
    headers: { 'Content-Type': 'multipart/form-data' },
    data: formData,
    timeout: 120000,
    onUploadProgress: onUploadProgress
      ? (e: { loaded: number; total?: number }) => {
          if (e.total) {
            onUploadProgress(Math.round((e.loaded / e.total) * 100))
          }
        }
      : undefined
  })
}

/** 获取文档处理任务状态（轮询用） */
export function fetchTaskStatus(taskId: string) {
  return request.get<{
    task_id: string
    state: string
    progress: number
    message: string
    result?: any
  }>({
    url: `/api/tasks/${taskId}/status`
  })
}

/** 删除文档 */
export function fetchDeleteDocument(knowledgeId: string, docId: string) {
  return request.del({
    url: `/api/knowledge/${knowledgeId}/documents/${docId}`
  })
}

/** 重建文档索引 */
export function fetchRebuildDocument(knowledgeId: string, docId: string) {
  return request.post({
    url: `/api/knowledge/${knowledgeId}/documents/${docId}/rebuild`
  })
}

/** 获取可选论文列表 */
export function fetchAvailablePapers(keyword?: string) {
  return request.get<{ records: Api.Knowledge.AvailableItem[] }>({
    url: '/api/knowledge/available/papers',
    params: { keyword }
  })
}

/** 获取可选笔记列表 */
export function fetchAvailableNotes(keyword?: string) {
  return request.get<{ records: Api.Knowledge.AvailableItem[] }>({
    url: '/api/knowledge/available/notes',
    params: { keyword }
  })
}

/** 测试检索（无副作用） */
export function fetchRetrieveTest(
  knowledgeId: string | number,
  params: { query: string; top_k: number; min_score: number }
) {
  return request.post<Api.Knowledge.RetrieveTestResult[]>({
    url: `/api/knowledge/${knowledgeId}/retrieve-test`,
    params
  })
}
