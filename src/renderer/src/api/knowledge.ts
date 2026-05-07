import request from '@/utils/http'

/** 获取知识库列表 */
export function fetchKnowledgeList() {
  return request.get<{ records: Api.Knowledge.KnowledgeItem[] }>({
    url: '/api/knowledge/list'
  })
}

/** 创建知识库 */
export function fetchCreateKnowledge(params: { name: string; description?: string }) {
  return request.post({
    url: '/api/knowledge',
    params
  })
}

/** 更新知识库 */
export function fetchUpdateKnowledge(id: number, params: { name?: string; description?: string }) {
  return request.put({
    url: `/api/knowledge/${id}`,
    params
  })
}

/** 删除知识库 */
export function fetchDeleteKnowledge(id: number) {
  return request.del({
    url: `/api/knowledge/${id}`
  })
}

/** 获取知识库文档列表 */
export function fetchDocumentList(knowledgeId: number) {
  return request.get<{ records: Api.Knowledge.DocumentItem[] }>({
    url: `/api/knowledge/${knowledgeId}/documents`
  })
}

/** 从论文添加文档 */
export function fetchAddFromPaper(knowledgeId: number, paperIds: number[]) {
  return request.post({
    url: `/api/knowledge/${knowledgeId}/documents/from-paper`,
    params: { paper_ids: paperIds }
  })
}

/** 从笔记添加文档 */
export function fetchAddFromNote(knowledgeId: number, noteIds: number[]) {
  return request.post({
    url: `/api/knowledge/${knowledgeId}/documents/from-note`,
    params: { note_ids: noteIds }
  })
}

/** 上传PDF到知识库 */
export function fetchUploadDocument(knowledgeId: number, file: File) {
  const formData = new FormData()
  formData.append('file', file)
  return request.post({
    url: `/api/knowledge/${knowledgeId}/documents/upload`,
    headers: { 'Content-Type': 'multipart/form-data' },
    data: formData,
    timeout: 120000
  })
}

/** 删除文档 */
export function fetchDeleteDocument(knowledgeId: number, docId: number) {
  return request.del({
    url: `/api/knowledge/${knowledgeId}/documents/${docId}`
  })
}

/** 重建文档索引 */
export function fetchRebuildDocument(knowledgeId: number, docId: number) {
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
