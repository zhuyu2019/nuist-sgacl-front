import request from '@/utils/http'

export function fetchGetTagList() {
  return request.get<Api.TagManage.TagListResponse>({
    url: '/api/tag/list'
  })
}

export function fetchCreateTag(params: Api.TagManage.TagCreateParams) {
  return request.post<Api.TagManage.TagListItem>({
    url: '/api/tag',
    params
  })
}

export function fetchUpdateTag(tagId: string, params: Api.TagManage.TagUpdateParams) {
  return request.put({
    url: `/api/tag/${tagId}`,
    params
  })
}

export function fetchDeleteTag(tagId: string) {
  return request.del({
    url: `/api/tag/${tagId}`
  })
}

export function fetchGetPaperTags(paperId: string) {
  return request.get<Api.TagManage.TagListItem[]>({
    url: `/api/paper/${paperId}/tags`
  })
}

export function fetchAddPaperTags(paperId: string, tagIds: string[]) {
  return request.post({
    url: `/api/paper/${paperId}/tags`,
    params: tagIds
  })
}

export function fetchRemovePaperTag(paperId: string, tagId: string) {
  return request.del({
    url: `/api/paper/${paperId}/tags/${tagId}`
  })
}

export function fetchGetNoteTags(noteId: string) {
  return request.get<Api.TagManage.TagListItem[]>({
    url: `/api/notebook/note/${noteId}/tags`
  })
}

export function fetchAddNoteTags(noteId: string, tagIds: string[]) {
  return request.post({
    url: `/api/notebook/note/${noteId}/tags`,
    params: tagIds
  })
}

export function fetchRemoveNoteTag(noteId: string, tagId: string) {
  return request.del({
    url: `/api/notebook/note/${noteId}/tags/${tagId}`
  })
}
