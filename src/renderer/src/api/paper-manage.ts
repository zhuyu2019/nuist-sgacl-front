import request from '@/utils/http'

/**
 * 获取论文列表
 */
export function fetchGetPaperList(params: Api.PaperManage.PaperSearchParams) {
  return request.get<Api.PaperManage.PaperList>({
    url: '/api/paper/list',
    params
  })
}

export function fetchGetPaperDetail(paperId: string) {
  return request.get<Api.PaperManage.PaperListItem>({
    url: `/api/paper/detail/${paperId}`
  })
}

/**
 * 新增论文
 */
export function fetchCreatePaper(params: {
  title?: string
  authors?: string
  journal?: string
  doi?: string
  publishYear?: number
  pdfUrl?: string
  pdfName?: string
  keywords?: string
  tags?: { name: string; color: string }[]
}) {
  return request.post({
    url: '/api/paper',
    params
  })
}

/**
 * 编辑论文
 */
export function fetchUpdatePaper(
  paperId: string,
  params: {
    title?: string
    authors?: string
    journal?: string
    doi?: string
    publishYear?: number
    pdfUrl?: string
    pdfName?: string
    keywords?: string
    tags?: { name: string; color: string }[]
  }
) {
  return request.put({
    url: `/api/paper/${paperId}`,
    params
  })
}

/**
 * 删除论文
 */
export function fetchDeletePaper(paperId: string) {
  return request.del({
    url: `/api/paper/${paperId}`
  })
}

/**
 * 上传论文PDF
 */
export function uploadPaperPdf(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  return request.post<Api.PaperManage.PaperUploadResponse>({
    url: '/api/paper/upload-pdf',
    params: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}

/**
 * 删除已上传的PDF
 */
export function deletePaperPdf(paperId: string) {
  return request.del({
    url: `/api/paper/pdf/${paperId}`
  })
}

/**
 * 解析论文信息
 */
export function fetchParsePaper(params: Api.PaperManage.PaperParseParams) {
  return request.post<Api.PaperManage.PaperParseResult>({
    url: '/api/paper/parse',
    params
  })
}
