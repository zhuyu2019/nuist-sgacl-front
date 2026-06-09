import request from '@/utils/http'

/**
 * 获取笔记库列表
 */
export function fetchGetNotebookList(params: Api.NoteManage.NotebookSearchParams) {
  return request.get<Api.NoteManage.NotebookList>({
    url: '/api/notebook/list',
    params
  })
}

/**
 * 获取笔记库详情
 */
export function fetchGetNotebookDetail(notebookId: string) {
  return request.get<Api.NoteManage.NotebookListItem>({
    url: `/api/notebook/${notebookId}`
  })
}

/**
 * 新增笔记库
 */
export function fetchCreateNotebook(params: Api.NoteManage.NotebookCreateParams) {
  return request.post({
    url: '/api/notebook',
    params
  })
}

export function fetchImportNotebookShare(params: Api.NoteManage.NotebookShareImportParams) {
  return request.post<{
    notebook: Api.NoteManage.NotebookListItem
    notes: Api.NoteManage.NoteListItem[]
  }>({
    url: '/api/notebook/import-share',
    params
  })
}

/**
 * 编辑笔记库
 */
export function fetchUpdateNotebook(
  notebookId: string,
  params: Api.NoteManage.NotebookUpdateParams
) {
  return request.put({
    url: `/api/notebook/${notebookId}`,
    params
  })
}

/**
 * 删除笔记库
 */
export function fetchDeleteNotebook(notebookId: string) {
  return request.del({
    url: `/api/notebook/${notebookId}`
  })
}

/**
 * 获取笔记列表
 */
export function fetchGetNoteList(notebookId: string, params: Api.NoteManage.NoteSearchParams) {
  return request.get<Api.NoteManage.NoteList>({
    url: `/api/notebook/${notebookId}/notes`,
    params
  })
}

/**
 * 获取笔记详情
 */
export function fetchGetNoteDetail(noteId: string) {
  return request.get<Api.NoteManage.NoteListItem>({
    url: `/api/notebook/note/${noteId}`
  })
}

/**
 * 新增笔记
 */
export function fetchCreateNote(notebookId: string, params: Api.NoteManage.NoteCreateParams) {
  return request.post<{ id: string }>({
    url: `/api/notebook/${notebookId}/notes`,
    params
  })
}

export function fetchImportNoteShare(params: Api.NoteManage.NoteShareImportParams) {
  return request.post<Api.NoteManage.NoteListItem>({
    url: '/api/notebook/note/import-share',
    params
  })
}

/**
 * 编辑笔记
 */
export function fetchUpdateNote(noteId: string, params: Api.NoteManage.NoteUpdateParams) {
  return request.put({
    url: `/api/notebook/note/${noteId}`,
    params
  })
}

/**
 * 删除笔记
 */
export function fetchDeleteNote(noteId: string) {
  return request.del({
    url: `/api/notebook/note/${noteId}`
  })
}

/**
 * 导出单篇笔记（生成临时文件）
 */
export function fetchExportNote(noteId: string) {
  return request.post<{ taskId: string }>({
    url: `/api/notebook/note/${noteId}/export`
  })
}

/**
 * 导出笔记库（生成临时 ZIP 文件）
 */
export function fetchExportNotebook(notebookId: string) {
  return request.post<{ taskId: string }>({
    url: `/api/notebook/${notebookId}/export`
  })
}
