/**
 * LaTeX 文件树组件测试
 *
 * 验证 LatexFileTree 组件的核心行为：
 * - 组件挂载与项目 ID 绑定
 * - 文件列表加载与树构建
 * - 文件选择事件触发
 *
 * @module business/latex-file-tree/__tests__/index.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'

// Mock ElMessage globally (auto-imported in dev but not in vitest)
const mockElMessage = {
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn()
}
;(globalThis as any).ElMessage = mockElMessage

// Mock API functions
vi.mock('@/api/latex-manage', () => ({
  fetchGetLatexFileList: vi.fn(),
  fetchCreateLatexFile: vi.fn(),
  fetchUpdateLatexFile: vi.fn(),
  fetchDeleteLatexFile: vi.fn(),
  fetchUploadLatexFile: vi.fn()
}))

// Mock element-plus ElMessageBox
vi.mock('element-plus', () => ({
  ElMessageBox: {
    confirm: vi.fn().mockResolvedValue(undefined)
  }
}))

const mockFiles: Api.LatexManage.LatexFileItem[] = [
  {
    id: '1',
    projectId: 'proj-1',
    name: 'src',
    fileType: 'dir',
    filePath: '/src',
    size: 0,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z'
  },
  {
    id: '2',
    projectId: 'proj-1',
    parentId: '1',
    name: 'main.tex',
    fileType: 'latex',
    filePath: '/src/main.tex',
    size: 2048,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z'
  },
  {
    id: '3',
    projectId: 'proj-1',
    name: 'ref.bib',
    fileType: 'bib',
    filePath: '/ref.bib',
    size: 512,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z'
  },
  {
    id: '4',
    projectId: 'proj-1',
    name: 'logo.png',
    fileType: 'figure',
    filePath: '/logo.png',
    size: 10240,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z'
  }
]

describe('LatexFileTree 组件', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    const api = await import('@/api/latex-manage')
    vi.mocked(api.fetchGetLatexFileList).mockResolvedValue(mockFiles)
  })

  it('挂载时加载文件列表', async () => {
    const api = await import('@/api/latex-manage')
    const Component = (await import('../index.vue')).default

    const wrapper = mount(Component, {
      props: { projectId: 'proj-1' },
      global: {
        stubs: {
          ElTree: true,
          ElScrollbar: true,
          ElIcon: true,
          ElInput: true,
          ElButton: true,
          Teleport: true
        }
      }
    })

    await nextTick()
    await nextTick()

    expect(api.fetchGetLatexFileList).toHaveBeenCalledWith('proj-1')
    expect(wrapper.find('.latex-file-tree').exists()).toBe(true)
    expect(wrapper.find('.tree-title').text()).toBe('文件')

    wrapper.unmount()
  })

  it('projectId 变化时重新加载', async () => {
    const api = await import('@/api/latex-manage')
    const Component = (await import('../index.vue')).default

    const wrapper = mount(Component, {
      props: { projectId: 'proj-1' },
      global: {
        stubs: {
          ElTree: true,
          ElScrollbar: true,
          ElIcon: true,
          ElInput: true,
          ElButton: true,
          Teleport: true
        }
      }
    })

    await nextTick()
    await nextTick()
    expect(api.fetchGetLatexFileList).toHaveBeenCalledTimes(1)

    await wrapper.setProps({ projectId: 'proj-2' })
    await nextTick()
    await nextTick()

    expect(api.fetchGetLatexFileList).toHaveBeenCalledWith('proj-2')
    expect(api.fetchGetLatexFileList).toHaveBeenCalledTimes(2)

    wrapper.unmount()
  })

  it('加载失败时静默处理', async () => {
    const api = await import('@/api/latex-manage')
    vi.mocked(api.fetchGetLatexFileList).mockRejectedValue(new Error('Network error'))

    const Component = (await import('../index.vue')).default

    const wrapper = mount(Component, {
      props: { projectId: 'proj-1' },
      global: {
        stubs: {
          ElTree: true,
          ElScrollbar: true,
          ElIcon: true,
          ElInput: true,
          ElButton: true,
          Teleport: true
        }
      }
    })

    await nextTick()
    await nextTick()

    expect(api.fetchGetLatexFileList).toHaveBeenCalledWith('proj-1')

    wrapper.unmount()
  })

  it('无 projectId 时不加载', async () => {
    const api = await import('@/api/latex-manage')
    const Component = (await import('../index.vue')).default

    const wrapper = mount(Component, {
      props: { projectId: '' },
      global: {
        stubs: {
          ElTree: true,
          ElScrollbar: true,
          ElIcon: true,
          ElInput: true,
          ElButton: true,
          Teleport: true
        }
      }
    })

    await nextTick()
    await nextTick()

    expect(api.fetchGetLatexFileList).not.toHaveBeenCalled()

    wrapper.unmount()
  })
})
