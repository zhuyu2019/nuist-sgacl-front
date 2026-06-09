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

export function fetchImportPaperShare(params: Api.PaperManage.PaperShareImportParams) {
  return request.post<Api.PaperManage.PaperListItem>({
    url: '/api/paper/import-share',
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

/** 获取单篇引用 */
export function fetchCitation(paperId: string, format = 'gb7714') {
  return request.get<Api.PaperManage.CitationResult>({
    url: `/api/paper/${paperId}/citation`,
    params: { format }
  })
}

/** 批量获取引用 */
export function fetchBatchCitations(paperIds: string[], format = 'gb7714') {
  return request.post<Api.PaperManage.BatchCitationResult>({
    url: '/api/paper/citations',
    params: { paper_ids: paperIds, format }
  })
}

/** 下载单篇 .bib 文件（返回下载 URL） */
export function fetchExportBib(paperId: string) {
  return request.get<{ url: string; name: string }>({
    url: `/api/paper/${paperId}/export-bib`
  })
}

/** 批量下载 .bib 文件（返回下载 URL） */
export function fetchBatchExportBib(paperIds: string[]) {
  return request.post<{ url: string; name: string }>({
    url: '/api/paper/export-bib',
    params: { paper_ids: paperIds }
  })
}

/** 下载 Blob 为文件 */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
