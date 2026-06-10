import { describe, it, expect, vi, beforeEach } from 'vitest'

// 导入 API 前先模拟 http 模块
vi.mock('@/utils/http', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    del: vi.fn()
  }
}))

// mock 建立后再导入 API 函数
const {
  fetchGetLatexProjectList,
  fetchGetLatexProjectDetail,
  fetchCreateLatexProject,
  fetchUpdateLatexProject,
  fetchDeleteLatexProject,
  fetchGetLatexTemplateList,
  fetchGetLatexFileList,
  fetchCreateLatexFile,
  fetchUpdateLatexFile,
  fetchDeleteLatexFile,
  fetchGetLatexFileContent,
  fetchSaveLatexFileContent,
  fetchUploadLatexFile,
  fetchGetLatexSnapshotList,
  fetchGetLatexSnapshotDetail,
  fetchCreateLatexSnapshot,
  fetchRestoreLatexSnapshot,
  fetchDeleteLatexSnapshot,
  fetchCleanLatexCompileCache
} = await import('@/api/latex-manage')

describe('LaTeX 编辑器 API 函数', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('项目接口', () => {
    it('fetchGetLatexProjectList 调用 GET /api/latex/project/list', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.get).mockResolvedValue([])

      const params: Api.LatexManage.LatexSearchParams = { page: 1, pageSize: 20, name: '论文' }
      await fetchGetLatexProjectList(params)

      expect(mockHttp.get).toHaveBeenCalledTimes(1)
      expect(mockHttp.get).toHaveBeenCalledWith({
        url: '/api/latex/project/list',
        params
      })
    })

    it('fetchGetLatexProjectDetail 调用 GET /api/latex/project/{id}', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.get).mockResolvedValue({ id: 'p1' })

      await fetchGetLatexProjectDetail('p1')

      expect(mockHttp.get).toHaveBeenCalledTimes(1)
      expect(mockHttp.get).toHaveBeenCalledWith({ url: '/api/latex/project/p1' })
    })

    it('fetchCreateLatexProject 调用 POST /api/latex/project', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.post).mockResolvedValue({ id: 'p1' })

      const params: Api.LatexManage.LatexProjectCreate = { name: '新项目', templateName: 'article' }
      await fetchCreateLatexProject(params)

      expect(mockHttp.post).toHaveBeenCalledTimes(1)
      expect(mockHttp.post).toHaveBeenCalledWith({
        url: '/api/latex/project',
        data: params
      })
    })

    it('fetchUpdateLatexProject 调用 PUT /api/latex/project/{id}', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.put).mockResolvedValue(undefined)

      const params: Api.LatexManage.LatexProjectUpdate = { name: '重命名' }
      await fetchUpdateLatexProject('p1', params)

      expect(mockHttp.put).toHaveBeenCalledTimes(1)
      expect(mockHttp.put).toHaveBeenCalledWith({
        url: '/api/latex/project/p1',
        data: params
      })
    })

    it('fetchDeleteLatexProject 调用 DELETE /api/latex/project/{id}', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.del).mockResolvedValue(undefined)

      await fetchDeleteLatexProject('p1')

      expect(mockHttp.del).toHaveBeenCalledTimes(1)
      expect(mockHttp.del).toHaveBeenCalledWith({ url: '/api/latex/project/p1' })
    })
  })

  describe('模板接口', () => {
    it('fetchGetLatexTemplateList 调用 GET /api/latex/template/list', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.get).mockResolvedValue([])

      await fetchGetLatexTemplateList()

      expect(mockHttp.get).toHaveBeenCalledTimes(1)
      expect(mockHttp.get).toHaveBeenCalledWith({
        url: '/api/latex/template/list'
      })
    })
  })

  describe('文件接口', () => {
    it('fetchGetLatexFileList 调用 GET /api/latex/file/list', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.get).mockResolvedValue([])

      await fetchGetLatexFileList('p1')

      expect(mockHttp.get).toHaveBeenCalledTimes(1)
      expect(mockHttp.get).toHaveBeenCalledWith({ url: '/api/latex/file/list', params: { project_id: 'p1' } })
    })

    it('fetchCreateLatexFile 调用 POST /api/latex/file', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.post).mockResolvedValue({ id: 'f1' })

      const params: Api.LatexManage.LatexFileCreate = {
        projectId: 'p1',
        name: 'main.tex',
        fileType: 'latex'
      }
      await fetchCreateLatexFile(params)

      expect(mockHttp.post).toHaveBeenCalledTimes(1)
      expect(mockHttp.post).toHaveBeenCalledWith({
        url: '/api/latex/file',
        data: params
      })
    })

    it('fetchUpdateLatexFile 调用 PUT /api/latex/file/{id}', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.put).mockResolvedValue(undefined)

      const params: Api.LatexManage.LatexFileUpdate = { name: 'renamed.tex' }
      await fetchUpdateLatexFile('f1', params)

      expect(mockHttp.put).toHaveBeenCalledTimes(1)
      expect(mockHttp.put).toHaveBeenCalledWith({
        url: '/api/latex/file/f1',
        data: params
      })
    })

    it('fetchDeleteLatexFile 调用 DELETE /api/latex/file/{id}', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.del).mockResolvedValue(undefined)

      await fetchDeleteLatexFile('f1')

      expect(mockHttp.del).toHaveBeenCalledTimes(1)
      expect(mockHttp.del).toHaveBeenCalledWith({ url: '/api/latex/file/f1' })
    })

    it('fetchGetLatexFileContent 调用 GET /api/latex/file/{id}/content', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.get).mockResolvedValue('\\documentclass{article}')

      await fetchGetLatexFileContent('f1')

      expect(mockHttp.get).toHaveBeenCalledTimes(1)
      expect(mockHttp.get).toHaveBeenCalledWith({ url: '/api/latex/file/f1/content' })
    })

    it('fetchSaveLatexFileContent 调用 PUT /api/latex/file/{id}/content', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.put).mockResolvedValue(undefined)

      const content = '\\documentclass{article}'
      await fetchSaveLatexFileContent('f1', content)

      expect(mockHttp.put).toHaveBeenCalledTimes(1)
      expect(mockHttp.put).toHaveBeenCalledWith({
        url: '/api/latex/file/f1/content',
        data: { content }
      })
    })

    it('fetchUploadLatexFile 调用 POST /api/latex/file/upload 并传递 FormData', async () => {
      const mockHttp = (await import('@/utils/http')).default
      const uploadResult: Api.LatexManage.LatexFileItem = {
        id: 'f1',
        projectId: 'p1',
        name: 'logo.png',
        fileType: 'figure',
        filePath: 'figures/logo.png',
        fileUrl: '/files/user/1/latex/p1/figures/stored.png',
        projectPath: 'figures/logo.png',
        size: 1024,
        createdAt: '',
        updatedAt: ''
      }
      vi.mocked(mockHttp.post).mockResolvedValue(uploadResult)

      const formData = new FormData()
      formData.append('file', new Blob(['content']), 'main.tex')
      const result = await fetchUploadLatexFile(formData)

      expect(mockHttp.post).toHaveBeenCalledTimes(1)
      expect(mockHttp.post).toHaveBeenCalledWith({
        url: '/api/latex/file/upload',
        data: formData
      })
      expect(result.projectPath).toBe('figures/logo.png')
    })
  })

  describe('快照接口', () => {
    it('fetchGetLatexSnapshotList 调用 GET /api/latex/snapshot/list', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.get).mockResolvedValue([])

      await fetchGetLatexSnapshotList('p1')

      expect(mockHttp.get).toHaveBeenCalledTimes(1)
      expect(mockHttp.get).toHaveBeenCalledWith({ url: '/api/latex/snapshot/list', params: { project_id: 'p1' } })
    })

    it('fetchGetLatexSnapshotDetail 调用 GET /api/latex/snapshot/{id}', async () => {
      const mockHttp = (await import('@/utils/http')).default
      const detail: Api.LatexManage.LatexSnapshotDetailItem = {
        id: 's1',
        projectId: 'p1',
        snapshotName: 'v1.0',
        fileCount: 1,
        files: [
          {
            id: 'sf1',
            snapshotId: 's1',
            fileId: 'f1',
            fileName: 'main.tex',
            fileType: 'latex',
            content: '\\documentclass{article}',
            createdAt: '2024-01-15T08:00:00Z'
          }
        ],
        createdAt: '2024-01-15T08:00:00Z'
      }
      vi.mocked(mockHttp.get).mockResolvedValue(detail)

      const result = await fetchGetLatexSnapshotDetail('s1')

      expect(mockHttp.get).toHaveBeenCalledTimes(1)
      expect(mockHttp.get).toHaveBeenCalledWith({ url: '/api/latex/snapshot/s1' })
      expect(result).toEqual(detail)
    })

    it('fetchCreateLatexSnapshot 调用 POST /api/latex/snapshot', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.post).mockResolvedValue({ id: 's1' })

      const params: Api.LatexManage.LatexSnapshotCreate = {
        projectId: 'p1',
        snapshotName: 'v1.0',
        description: '初始版本'
      }
      await fetchCreateLatexSnapshot(params)

      expect(mockHttp.post).toHaveBeenCalledTimes(1)
      expect(mockHttp.post).toHaveBeenCalledWith({
        url: '/api/latex/snapshot',
        data: params
      })
    })

    it('fetchRestoreLatexSnapshot 调用 POST /api/latex/snapshot/{id}/restore', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.post).mockResolvedValue(undefined)

      await fetchRestoreLatexSnapshot('s1')

      expect(mockHttp.post).toHaveBeenCalledTimes(1)
      expect(mockHttp.post).toHaveBeenCalledWith({ url: '/api/latex/snapshot/s1/restore' })
    })

    it('fetchDeleteLatexSnapshot 调用 DELETE /api/latex/snapshot/{id}', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.del).mockResolvedValue(undefined)

      await fetchDeleteLatexSnapshot('s1')

      expect(mockHttp.del).toHaveBeenCalledTimes(1)
      expect(mockHttp.del).toHaveBeenCalledWith({ url: '/api/latex/snapshot/s1' })
    })
  })

  describe('编译接口', () => {
    it('fetchCleanLatexCompileCache 调用 DELETE /api/latex/compile/cache/{projectId}', async () => {
      const mockHttp = (await import('@/utils/http')).default
      vi.mocked(mockHttp.del).mockResolvedValue({ deletedCount: 1 })

      await fetchCleanLatexCompileCache('p1')

      expect(mockHttp.del).toHaveBeenCalledTimes(1)
      expect(mockHttp.del).toHaveBeenCalledWith({ url: '/api/latex/compile/cache/p1' })
    })
  })
})
