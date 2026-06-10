/**
 * LaTeX 编辑器类型测试
 *
 * 验证 Api.LatexManage 命名空间下的类型定义正确性
 *
 * @module types/latex.test
 */

import { describe, it, expect } from 'vitest'

describe('Api.LatexManage 类型定义', () => {
  it('LatexProjectItem 完整字段', () => {
    const item: Api.LatexManage.LatexProjectItem = {
      id: '1853020188851841',
      name: '毕业论文',
      description: '2024届毕业论文',
      templateName: 'article',
      status: 'active',
      fileCount: 12,
      snapshotCount: 3,
      createdAt: '2024-01-15T08:00:00Z',
      updatedAt: '2024-06-01T10:30:00Z'
    }
    expect(item.name).toBe('毕业论文')
    expect(item.description).toBe('2024届毕业论文')
    expect(item.fileCount).toBe(12)
  })

  it('LatexProjectItem 可选字段可省略', () => {
    const item: Api.LatexManage.LatexProjectItem = {
      id: '1853020188851842',
      name: '简单项目',
      status: 'active',
      fileCount: 1,
      snapshotCount: 0,
      createdAt: '2024-01-15T08:00:00Z',
      updatedAt: '2024-01-15T08:00:00Z'
    }
    expect(item.description).toBeUndefined()
    expect(item.templateName).toBeUndefined()
  })

  it('LatexProjectCreate 只含必填字段', () => {
    const params: Api.LatexManage.LatexProjectCreate = {
      name: '新项目'
    }
    expect(params.name).toBe('新项目')
  })

  it('LatexProjectCreate 包含可选字段', () => {
    const params: Api.LatexManage.LatexProjectCreate = {
      name: '新项目',
      description: '项目描述',
      templateName: 'book'
    }
    expect(params.templateName).toBe('book')
  })

  it('LatexProjectUpdate 全部可选', () => {
    const empty: Api.LatexManage.LatexProjectUpdate = {}
    expect(empty).toEqual({})

    const partial: Api.LatexManage.LatexProjectUpdate = { name: '重命名' }
    expect(partial.name).toBe('重命名')
  })

  it('LatexFileItem 各种 fileType 枚举值', () => {
    const dir: Api.LatexManage.LatexFileItem = {
      id: 'f1',
      projectId: 'p1',
      name: 'src',
      fileType: 'dir',
      filePath: '/src',
      size: 0,
      createdAt: '',
      updatedAt: ''
    }
    expect(dir.fileType).toBe('dir')

    const latex: Api.LatexManage.LatexFileItem = {
      id: 'f2',
      projectId: 'p1',
      name: 'main.tex',
      fileType: 'latex',
      filePath: '/main.tex',
      size: 2048,
      createdAt: '',
      updatedAt: ''
    }
    expect(latex.fileType).toBe('latex')

    const bib: Api.LatexManage.LatexFileItem = {
      id: 'f3',
      projectId: 'p1',
      name: 'ref.bib',
      fileType: 'bib',
      filePath: '/ref.bib',
      size: 512,
      createdAt: '',
      updatedAt: ''
    }
    expect(bib.fileType).toBe('bib')
  })

  it('LatexFileItem parentId 可选', () => {
    const rootFile: Api.LatexManage.LatexFileItem = {
      id: 'f4',
      projectId: 'p1',
      name: 'main.tex',
      fileType: 'latex',
      filePath: '/main.tex',
      size: 1024,
      createdAt: '',
      updatedAt: ''
    }
    expect(rootFile.parentId).toBeUndefined()

    const nestedFile: Api.LatexManage.LatexFileItem = {
      id: 'f5',
      projectId: 'p1',
      parentId: 'f1',
      name: 'chapter1.tex',
      fileType: 'latex',
      filePath: '/src/chapter1.tex',
      size: 4096,
      createdAt: '',
      updatedAt: ''
    }
    expect(nestedFile.parentId).toBe('f1')
  })

  it('LatexSnapshotItem 必填字段', () => {
    const snapshot: Api.LatexManage.LatexSnapshotItem = {
      id: 's1',
      projectId: 'p1',
      snapshotName: 'v1.0',
      fileCount: 10,
      createdAt: '2024-01-15T08:00:00Z'
    }
    expect(snapshot.snapshotName).toBe('v1.0')
  })

  it('LatexSnapshotItem 可含 description', () => {
    const snapshot: Api.LatexManage.LatexSnapshotItem = {
      id: 's2',
      projectId: 'p1',
      snapshotName: 'v2.0',
      description: '完成初稿',
      fileCount: 12,
      createdAt: '2024-03-01T08:00:00Z'
    }
    expect(snapshot.description).toBe('完成初稿')
  })

  it('LatexSearchParams 包含分页参数', () => {
    const params: Api.LatexManage.LatexSearchParams = {
      page: 1,
      pageSize: 20
    }
    expect(params.page).toBe(1)
    expect(params.pageSize).toBe(20)
  })

  it('LatexSearchParams 可含搜索关键字', () => {
    const params: Api.LatexManage.LatexSearchParams = {
      name: '论文',
      page: 2,
      pageSize: 10
    }
    expect(params.name).toBe('论文')
  })

  it('LatexTemplateItem 完整字段', () => {
    const template: Api.LatexManage.LatexTemplateItem = {
      name: 'article',
      title: 'Article',
      description: 'Standard LaTeX article template',
      fileCount: 3
    }
    expect(template.name).toBe('article')
    expect(template.title).toBe('Article')
    expect(template.description).toBe('Standard LaTeX article template')
    expect(template.fileCount).toBe(3)
  })

  it('LatexSnapshotFileItem 完整字段', () => {
    const file: Api.LatexManage.LatexSnapshotFileItem = {
      id: 'sf1',
      snapshotId: 's1',
      fileId: 'f1',
      fileName: 'main.tex',
      fileType: 'latex',
      content: '\\documentclass{article}',
      createdAt: '2024-01-15T08:00:00Z'
    }
    expect(file.fileName).toBe('main.tex')
    expect(file.content).toBe('\\documentclass{article}')
    expect(file.filePath).toBeUndefined()
  })

  it('LatexSnapshotFileItem 图片文件无 content', () => {
    const fig: Api.LatexManage.LatexSnapshotFileItem = {
      id: 'sf2',
      snapshotId: 's1',
      fileId: 'f2',
      fileName: 'fig1.png',
      fileType: 'figure',
      filePath: '/figures/fig1.png',
      createdAt: '2024-01-15T08:00:00Z'
    }
    expect(fig.content).toBeUndefined()
    expect(fig.filePath).toBe('/figures/fig1.png')
  })

  it('LatexSnapshotDetailItem 含文件列表', () => {
    const detail: Api.LatexManage.LatexSnapshotDetailItem = {
      id: 's1',
      projectId: 'p1',
      snapshotName: 'v1.0',
      description: '完成初稿',
      fileCount: 2,
      files: [
        {
          id: 'sf1',
          snapshotId: 's1',
          fileId: 'f1',
          fileName: 'main.tex',
          fileType: 'latex',
          content: '\\documentclass{article}',
          createdAt: '2024-01-15T08:00:00Z'
        },
        {
          id: 'sf2',
          snapshotId: 's1',
          fileId: 'f2',
          fileName: 'ref.bib',
          fileType: 'bib',
          content: '@article{key}',
          createdAt: '2024-01-15T08:00:00Z'
        }
      ],
      createdAt: '2024-01-15T08:00:00Z'
    }
    expect(detail.files.length).toBe(2)
    expect(detail.files[1].fileName).toBe('ref.bib')
  })

  it('LatexSnapshotDetailItem files 默认空数组', () => {
    const detail: Api.LatexManage.LatexSnapshotDetailItem = {
      id: 's2',
      projectId: 'p1',
      snapshotName: 'v2.0',
      fileCount: 0,
      files: [],
      createdAt: '2024-03-01T08:00:00Z'
    }
    expect(detail.files).toEqual([])
  })
})
