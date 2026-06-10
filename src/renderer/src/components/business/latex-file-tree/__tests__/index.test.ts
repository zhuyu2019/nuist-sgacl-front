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
import { flushPromises, mount } from '@vue/test-utils'

// 全局模拟 ElMessage，测试环境不会自动导入
const mockElMessage = {
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn()
}
;(globalThis as any).ElMessage = mockElMessage
const mockMenuShow = vi.fn()
const mockMenuHide = vi.fn()

// 模拟 API 函数
vi.mock('@/api/latex-manage', () => ({
  fetchGetLatexFileTree: vi.fn(),
  fetchCreateLatexFile: vi.fn(),
  fetchUpdateLatexFile: vi.fn(),
  fetchDeleteLatexFile: vi.fn(),
  fetchUploadLatexFile: vi.fn()
}))

// 模拟 element-plus 的 ElMessageBox
vi.mock('element-plus', () => ({
  ElMessageBox: {
    confirm: vi.fn().mockResolvedValue(undefined),
    prompt: vi.fn()
  }
}))

const mockFiles: Api.LatexManage.LatexFileTreeNode[] = [
  {
    id: '1',
    name: 'src',
    fileType: 'dir',
    filePath: 'src',
    children: [
      {
        id: '2',
        parentId: '1',
        name: 'main.tex',
        fileType: 'latex',
        filePath: 'src/main.tex',
        children: []
      }
    ]
  },
  {
    id: '3',
    name: 'ref.bib',
    fileType: 'bib',
    filePath: 'ref.bib',
    children: []
  },
  {
    id: '4',
    name: 'logo.png',
    fileType: 'figure',
    filePath: 'figures/logo.png',
    fileUrl: '/files/user/1/latex/proj-1/figures/logo.png',
    projectPath: 'figures/logo.png',
    children: []
  }
]

function mountFileTree(projectId = 'proj-1', props: Record<string, unknown> = {}) {
  return mount(LatexFileTree, {
    props: { projectId, ...props },
    global: {
      stubs: {
        ElTree: {
          props: ['data'],
          emits: ['node-click', 'node-dblclick', 'node-contextmenu', 'current-change'],
          template: `
            <div class="el-tree-stub">
              <div
                v-for="node in flatten(data)"
                :key="node.id"
                class="el-tree-node-stub"
                @click="$emit('node-click', node)"
                @dblclick="$emit('node-dblclick', node)"
                @contextmenu="$emit('node-contextmenu', $event, node, null, null)"
              >
                <slot :data="node" />
              </div>
            </div>
          `,
          methods: {
            flatten(nodes: any[]) {
              const result: any[] = []
              const walk = (items: any[]) => {
                items.forEach((item) => {
                  result.push(item)
                  if (item.children?.length) walk(item.children)
                })
              }
              walk(nodes || [])
              return result
            },
            setCurrentKey: vi.fn()
          }
        },
        ElScrollbar: { template: '<div class="el-scrollbar-stub"><slot /></div>' },
        ElIcon: { template: '<span class="el-icon-stub"><slot /></span>' },
        ElInput: true,
        ElButton: true,
        ElImageViewer: { template: '<div class="el-image-viewer-stub" />' },
        ElTooltip: { template: '<span class="el-tooltip-stub"><slot /></span>' },
        ElDropdown: true,
        ElDropdownMenu: true,
        ElDropdownItem: true,
        NuistIconButton: true,
        NuistSvgIcon: true,
        NuistMenuRight: {
          name: 'NuistMenuRight',
          props: ['menuItems'],
          emits: ['select'],
          template: `
            <div class="nuist-menu-right-stub context-menu">
              <button
                v-for="item in menuItems"
                :key="item.key"
                class="menu-item"
                :disabled="item.disabled"
                @click="$emit('select', item)"
              >
                {{ item.label }}
              </button>
            </div>
          `,
          methods: {
            show: mockMenuShow,
            hide: mockMenuHide
          }
        },
        Teleport: true
      }
    }
  })
}

import LatexFileTree from '../index.vue'

describe('LatexFileTree 组件', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    mockMenuShow.mockClear()
    mockMenuHide.mockClear()
    const api = await import('@/api/latex-manage')
    vi.mocked(api.fetchGetLatexFileTree).mockResolvedValue(mockFiles)
  })

  it('挂载时加载文件列表', async () => {
    const api = await import('@/api/latex-manage')
    const wrapper = mountFileTree()

    await flushPromises()

    expect(api.fetchGetLatexFileTree).toHaveBeenCalledWith('proj-1')
    expect(wrapper.find('.latex-file-tree').exists()).toBe(true)
    expect(wrapper.find('.tree-title').text()).toBe('文件')

    wrapper.unmount()
  })

  it('projectId 变化时重新加载', async () => {
    const api = await import('@/api/latex-manage')
    const wrapper = mountFileTree()

    await flushPromises()
    expect(api.fetchGetLatexFileTree).toHaveBeenCalledTimes(1)

    await wrapper.setProps({ projectId: 'proj-2' })
    await flushPromises()

    expect(api.fetchGetLatexFileTree).toHaveBeenCalledWith('proj-2')
    expect(api.fetchGetLatexFileTree).toHaveBeenCalledTimes(2)

    wrapper.unmount()
  })

  it('加载失败时静默处理', async () => {
    const api = await import('@/api/latex-manage')
    vi.mocked(api.fetchGetLatexFileTree).mockRejectedValue(new Error('Network error'))
    const wrapper = mountFileTree()

    await flushPromises()

    expect(api.fetchGetLatexFileTree).toHaveBeenCalledWith('proj-1')

    wrapper.unmount()
  })

  it('无 projectId 时不加载', async () => {
    const api = await import('@/api/latex-manage')
    const wrapper = mountFileTree('')

    await flushPromises()

    expect(api.fetchGetLatexFileTree).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('暴露的 LaTeX 文件条目只包含可编译的 tex 文件', async () => {
    const wrapper = mountFileTree()
    await flushPromises()

    expect(wrapper.vm.getLatexFileEntries()).toEqual([
      { id: '2', name: 'main.tex', path: 'src/main.tex' }
    ])

    wrapper.unmount()
  })

  it('暴露的项目文件条目包含图片相对路径', async () => {
    const wrapper = mountFileTree()
    await flushPromises()

    expect(wrapper.vm.getProjectFileEntries()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: '4',
          name: 'logo.png',
          path: 'figures/logo.png',
          fileType: 'figure'
        })
      ])
    )

    wrapper.unmount()
  })

  it('主文件路径匹配时显示“主文件”标记', async () => {
    const wrapper = mountFileTree('proj-1', { mainFile: 'src/main.tex' })
    await flushPromises()

    expect(wrapper.find('.main-file-badge').exists()).toBe(true)
    expect(wrapper.find('.main-file-badge').text()).toBe('主文件')

    wrapper.unmount()
  })

  it('主文件只给文件名时可唯一匹配嵌套文件', async () => {
    const wrapper = mountFileTree('proj-1', { mainFile: 'main.tex' })
    await flushPromises()

    expect(wrapper.find('.main-file-badge').exists()).toBe(true)
    expect(wrapper.find('.main-file-badge').text()).toBe('主文件')

    wrapper.unmount()
  })

  it('右键非主 .tex 文件可设置为主文件', async () => {
    const wrapper = mountFileTree('proj-1', { mainFile: 'other.tex' })
    await flushPromises()

    const mainNode = wrapper.findAll('.el-tree-node-stub').find((node) => node.text().includes('main.tex'))
    expect(mainNode).toBeTruthy()
    await mainNode!.trigger('contextmenu')
    await flushPromises()

    expect(wrapper.text()).toContain('设为主文件')
    await wrapper.findAll('.menu-item').find((item) => item.text().includes('设为主文件'))!.trigger('click')

    expect(wrapper.emitted('set-main-file')?.[0]).toEqual(['src/main.tex'])

    wrapper.unmount()
  })

  it('图片节点单击不预览，双击时打开图片预览', async () => {
    const wrapper = mountFileTree()
    await flushPromises()

    const imageNode = wrapper.findAll('.el-tree-node-stub').find((node) => node.text().includes('logo.png'))
    expect(imageNode).toBeTruthy()

    await imageNode!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.el-image-viewer-stub').exists()).toBe(false)

    await imageNode!.trigger('dblclick')
    await flushPromises()
    expect(wrapper.find('.el-image-viewer-stub').exists()).toBe(true)

    wrapper.unmount()
  })

  it('右键图片节点可插入图片引用路径', async () => {
    const wrapper = mountFileTree()
    await flushPromises()

    const imageNode = wrapper.findAll('.el-tree-node-stub').find((node) => node.text().includes('logo.png'))
    expect(imageNode).toBeTruthy()
    await imageNode!.trigger('contextmenu')
    await flushPromises()

    expect(wrapper.text()).toContain('插入图片引用')
    await wrapper.findAll('.menu-item').find((item) => item.text().includes('插入图片引用'))!.trigger('click')

    expect(wrapper.emitted('insert-image-reference')?.[0]).toEqual(['figures/logo.png'])

    wrapper.unmount()
  })

  it('右键菜单打开后点击文件树非菜单区域会关闭', async () => {
    const wrapper = mountFileTree()
    await flushPromises()

    const mainNode = wrapper.findAll('.el-tree-node-stub').find((node) => node.text().includes('main.tex'))
    expect(mainNode).toBeTruthy()
    await mainNode!.trigger('contextmenu')
    await flushPromises()

    expect(mockMenuShow).toHaveBeenCalledTimes(1)

    await wrapper.find('.latex-file-tree').trigger('click')

    expect(mockMenuHide).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('右键文件树空白区域只启用根目录级操作', async () => {
    const wrapper = mountFileTree()
    await flushPromises()

    await wrapper.find('.tree-scrollbar').trigger('contextmenu')
    await flushPromises()

    expect(mockMenuShow).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('新建文件')
    expect(wrapper.text()).toContain('新建文件夹')
    expect(wrapper.text()).toContain('上传图片')
    expect(wrapper.text()).toContain('刷新')
    expect(wrapper.text()).not.toContain('设为主文件')

    const renameItem = wrapper.findAll('.menu-item').find((item) => item.text().includes('重命名'))
    const deleteItem = wrapper.findAll('.menu-item').find((item) => item.text().includes('删除'))
    expect(renameItem?.attributes('disabled')).toBeDefined()
    expect(deleteItem?.attributes('disabled')).toBeDefined()

    wrapper.unmount()
  })

  it('空白区域右键新建文件时不使用当前选中目录', async () => {
    const api = await import('@/api/latex-manage')
    const { ElMessageBox } = await import('element-plus')
    vi.mocked(ElMessageBox.prompt).mockResolvedValue({ value: 'root-file' } as any)
    vi.mocked(api.fetchCreateLatexFile).mockResolvedValue({} as any)

    const wrapper = mountFileTree()
    await flushPromises()

    const folderNode = wrapper.findAll('.el-tree-node-stub').find((node) => node.text().includes('src'))
    expect(folderNode).toBeTruthy()
    await folderNode!.trigger('click')

    await wrapper.find('.tree-scrollbar').trigger('contextmenu')
    await flushPromises()
    await wrapper.findAll('.menu-item').find((item) => item.text().includes('新建文件'))!.trigger('click')
    await flushPromises()

    expect(api.fetchCreateLatexFile).toHaveBeenCalledWith({
      projectId: 'proj-1',
      parentId: undefined,
      name: 'root-file.tex',
      fileType: 'latex'
    })

    wrapper.unmount()
  })
})
