/**
 * LaTeX 快照历史面板组件测试
 *
 * 测试快照列表加载、创建快照、查看差异、回退操作等核心交互。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

// ── Mock monaco-editor ──
// vi.hoisted is required because vi.mock factories are hoisted above all code
const monacoMocks = vi.hoisted(() => {
  const mockDispose = vi.fn()
  const mockGetModel = vi.fn(() => null)
  const mockSetModel = vi.fn()
  const mockUpdateOptions = vi.fn()
  const mockCreateModel = vi.fn(() => ({ dispose: vi.fn() }))
  const mockCreateDiffEditor = vi.fn(() => ({
    dispose: mockDispose,
    getModel: mockGetModel,
    setModel: mockSetModel,
    getOriginalEditor: vi.fn(() => ({ updateOptions: mockUpdateOptions })),
    getModifiedEditor: vi.fn(() => ({ updateOptions: mockUpdateOptions }))
  }))
  return { mockDispose, mockGetModel, mockSetModel, mockUpdateOptions, mockCreateModel, mockCreateDiffEditor }
})

vi.mock('monaco-editor', () => ({
  default: {
    editor: {
      createDiffEditor: monacoMocks.mockCreateDiffEditor,
      createModel: monacoMocks.mockCreateModel
    }
  },
  editor: {
    createDiffEditor: monacoMocks.mockCreateDiffEditor,
    createModel: monacoMocks.mockCreateModel
  }
}))

// ── Mock API ──
const apiMocks = vi.hoisted(() => ({
  mockFetchSnapshotList: vi.fn(),
  mockFetchSnapshotDetail: vi.fn(),
  mockCreateSnapshot: vi.fn(),
  mockRestoreSnapshot: vi.fn()
}))

vi.mock('@/api/latex-manage', () => ({
  fetchGetLatexSnapshotList: (...args: unknown[]) => apiMocks.mockFetchSnapshotList(...args),
  fetchGetLatexSnapshotDetail: (...args: unknown[]) => apiMocks.mockFetchSnapshotDetail(...args),
  fetchCreateLatexSnapshot: (...args: unknown[]) => apiMocks.mockCreateSnapshot(...args),
  fetchRestoreLatexSnapshot: (...args: unknown[]) => apiMocks.mockRestoreSnapshot(...args)
}))

// ── Mock formatTime ──
vi.mock('@/utils/time-format', () => ({
  formatTime: vi.fn(() => '1/15 16:00')
}))

// ── Mock element-plus ──
const elMocks = vi.hoisted(() => ({
  mockElMessageSuccess: vi.fn(),
  mockElMessageError: vi.fn(),
  mockElMessageWarning: vi.fn(),
  mockMessageBoxPrompt: vi.fn(),
  mockMessageBoxConfirm: vi.fn()
}))

vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    ElMessage: {
      success: elMocks.mockElMessageSuccess,
      error: elMocks.mockElMessageError,
      warning: elMocks.mockElMessageWarning
    },
    ElMessageBox: {
      prompt: elMocks.mockMessageBoxPrompt,
      confirm: elMocks.mockMessageBoxConfirm
    }
  }
})

import LatexSnapshotPanel from '../index.vue'

/** 构造默认的快照列表 */
function makeSnapshots(): Api.LatexManage.LatexSnapshotItem[] {
  return [
    {
      id: 's1',
      projectId: 'p1',
      snapshotName: 'v1.0',
      description: '完成初稿',
      fileCount: 2,
      createdAt: '2024-01-15T08:00:00Z'
    },
    {
      id: 's2',
      projectId: 'p1',
      snapshotName: '自动快照 2024-01-16',
      fileCount: 2,
      createdAt: '2024-01-16T08:00:00Z'
    }
  ]
}

function mountPanel(props?: Record<string, unknown>) {
  return mount(LatexSnapshotPanel, {
    props: {
      projectId: 'p1',
      currentFileId: 'f1',
      currentFileContent: '\\current{}',
      visible: true,
      ...props
    },
    global: {
      stubs: {
        ElDrawer: {
          template: '<div class="el-drawer-stub"><slot /></div>',
          props: ['modelValue']
        },
        ElButton: {
          template: '<button class="el-button-stub" @click="$emit(\'click\', $event)"><slot /></button>',
          emits: ['click']
        },
        ElTooltip: { template: '<span class="el-tooltip-stub"><slot /></span>' },
        ElIcon: { template: '<span class="el-icon-stub"><slot /></span>' },
        ElTag: { template: '<span class="el-tag-stub"><slot /></span>' },
        ElSelect: { template: '<div class="el-select-stub"><slot /></div>' },
        ElOption: { template: '<div class="el-option-stub"><slot /></div>' },
        ElRadioGroup: { template: '<div class="el-radio-group-stub"><slot /></div>' },
        ElRadioButton: { template: '<button class="el-radio-button-stub"><slot /></button>' },
        NuistIconButton: {
          template: '<button class="nuist-icon-button-stub" @click="$emit(\'click\', $event)">{{ icon }}</button>',
          props: ['icon'],
          emits: ['click']
        },
        NuistSvgIcon: {
          template: '<span class="nuist-svg-icon-stub">{{ icon }}</span>',
          props: ['icon']
        }
      }
    }
  })
}

function findCreateSnapshotButton(wrapper: ReturnType<typeof mount>) {
  return wrapper.find('.snapshot-create-button')
}

function findSnapshotActionButtons(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('.snapshot-actions .nuist-icon-button-stub')
}

describe('LatexSnapshotPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiMocks.mockFetchSnapshotList.mockResolvedValue(makeSnapshots())
    apiMocks.mockFetchSnapshotDetail.mockResolvedValue({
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
          content: '\\old{}',
          createdAt: '2024-01-15T08:00:00Z'
        },
        {
          id: 'sf2',
          snapshotId: 's1',
          fileId: 'f2',
          fileName: 'ref.bib',
          fileType: 'bib',
          content: '@article{old}',
          createdAt: '2024-01-15T08:00:00Z'
        }
      ],
      createdAt: '2024-01-15T08:00:00Z'
    })
  })

  describe('加载快照列表', () => {
    it('visible=true 时自动加载快照列表', async () => {
      mountPanel()

      expect(apiMocks.mockFetchSnapshotList).toHaveBeenCalledTimes(1)
      expect(apiMocks.mockFetchSnapshotList).toHaveBeenCalledWith('p1')

      await flushPromises()
    })

    it('加载完成后渲染快照条目', async () => {
      const wrapper = mountPanel()
      await flushPromises()

      const items = wrapper.findAll('.snapshot-item')
      expect(items.length).toBe(2)
      expect(items[0].text()).toContain('v1.0')
      expect(items[1].text()).toContain('自动快照')
    })

    it('空快照列表显示空状态', async () => {
      apiMocks.mockFetchSnapshotList.mockResolvedValue([])
      const wrapper = mountPanel()
      await flushPromises()

      expect(wrapper.text()).toContain('暂无快照记录')
    })

    it('加载失败显示错误提示', async () => {
      apiMocks.mockFetchSnapshotList.mockRejectedValue(new Error('network error'))
      mountPanel()
      await flushPromises()

      expect(elMocks.mockElMessageError).toHaveBeenCalledWith('获取快照列表失败')
    })
  })

  describe('创建快照', () => {
    it('点击创建快照按钮弹出名称输入框', async () => {
      elMocks.mockMessageBoxPrompt.mockResolvedValue({ value: 'my-snapshot', action: 'confirm' })
      apiMocks.mockCreateSnapshot.mockResolvedValue({ id: 's3' })

      const wrapper = mountPanel()
      await flushPromises()

      const createBtn = findCreateSnapshotButton(wrapper)
      await createBtn.trigger('click')

      expect(elMocks.mockMessageBoxPrompt).toHaveBeenCalled()
      await flushPromises()

      expect(apiMocks.mockCreateSnapshot).toHaveBeenCalledWith({
        projectId: 'p1',
        snapshotName: 'my-snapshot'
      })
    })

    it('取消创建时不做任何操作', async () => {
      elMocks.mockMessageBoxPrompt.mockRejectedValue(new Error('cancel'))

      const wrapper = mountPanel()
      await flushPromises()

      const createBtn = findCreateSnapshotButton(wrapper)
      await createBtn.trigger('click')

      await flushPromises()
      expect(apiMocks.mockCreateSnapshot).not.toHaveBeenCalled()
    })

    it('创建快照前调用保存准备钩子', async () => {
      const beforeCreateSnapshot = vi.fn().mockResolvedValue(true)
      elMocks.mockMessageBoxPrompt.mockResolvedValue({ value: 'safe-point', action: 'confirm' })
      apiMocks.mockCreateSnapshot.mockResolvedValue({ id: 's3' })

      const wrapper = mountPanel({ beforeCreateSnapshot })
      await flushPromises()

      await findCreateSnapshotButton(wrapper).trigger('click')
      await flushPromises()

      expect(beforeCreateSnapshot).toHaveBeenCalledTimes(1)
      expect(apiMocks.mockCreateSnapshot).toHaveBeenCalledWith({
        projectId: 'p1',
        snapshotName: 'safe-point'
      })
    })

    it('保存准备钩子返回 false 时取消创建', async () => {
      const beforeCreateSnapshot = vi.fn().mockResolvedValue(false)
      elMocks.mockMessageBoxPrompt.mockResolvedValue({ value: 'unsafe-point', action: 'confirm' })

      const wrapper = mountPanel({ beforeCreateSnapshot })
      await flushPromises()

      await findCreateSnapshotButton(wrapper).trigger('click')
      await flushPromises()

      expect(apiMocks.mockCreateSnapshot).not.toHaveBeenCalled()
    })
  })

  describe('查看快照差异', () => {
    it('点击查看加载快照详情并进入 diff 视图', async () => {
      const wrapper = mountPanel()
      await flushPromises()

      const viewBtns = findSnapshotActionButtons(wrapper)
      await viewBtns[0].trigger('click')

      await flushPromises()

      expect(apiMocks.mockFetchSnapshotDetail).toHaveBeenCalledWith('s1')
      expect(wrapper.text()).toContain('v1.0')
    })

    it('diff 视图中创建 Monaco DiffEditor', async () => {
      const wrapper = mountPanel()
      await flushPromises()

      const viewBtns = findSnapshotActionButtons(wrapper)
      await viewBtns[0].trigger('click')
      await flushPromises()

      expect(monacoMocks.mockCreateDiffEditor).toHaveBeenCalledTimes(1)
      expect(monacoMocks.mockCreateDiffEditor).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          originalEditable: false,
          readOnly: true
        })
      )
      expect(monacoMocks.mockSetModel).toHaveBeenCalled()
    })

    it('返回按钮回到列表视图并销毁 DiffEditor', async () => {
      monacoMocks.mockDispose.mockClear()

      const wrapper = mountPanel()
      await flushPromises()

      const viewBtns = findSnapshotActionButtons(wrapper)
      await viewBtns[0].trigger('click')
      await flushPromises()

      const backBtn = wrapper.find('.diff-header button')
      await backBtn.trigger('click')

      expect(monacoMocks.mockDispose).toHaveBeenCalled()
      expect(wrapper.find('.snapshot-list').exists()).toBe(true)
    })

    it('快照含多个文件时显示文件选择器', async () => {
      const wrapper = mountPanel()
      await flushPromises()

      const viewBtns = findSnapshotActionButtons(wrapper)
      await viewBtns[0].trigger('click')
      await flushPromises()

      expect(wrapper.find('.file-selector').exists()).toBe(true)
    })

    it('fileId 失效时优先按 relativePath 选中当前文件', async () => {
      apiMocks.mockFetchSnapshotDetail.mockResolvedValue({
        id: 's1',
        projectId: 'p1',
        snapshotName: 'v1.0',
        fileCount: 2,
        files: [
          {
            id: 'sf-main',
            snapshotId: 's1',
            fileId: 'old-main-id',
            fileName: 'main.tex',
            fileType: 'latex',
            relativePath: 'main.tex',
            content: '\\old-main{}',
            createdAt: '2024-01-15T08:00:00Z'
          },
          {
            id: 'sf-intro',
            snapshotId: 's1',
            fileId: 'old-intro-id',
            fileName: 'intro.tex',
            fileType: 'latex',
            relativePath: 'chapters/intro.tex',
            content: '\\old-intro{}',
            createdAt: '2024-01-15T08:00:00Z'
          }
        ],
        createdAt: '2024-01-15T08:00:00Z'
      })
      const getCurrentFileContentBySnapshotFile = vi.fn().mockResolvedValue('\\current-intro{}')
      const wrapper = mountPanel({
        currentFileId: 'new-intro-id',
        currentFilePath: 'chapters/intro.tex',
        getCurrentFileContentBySnapshotFile
      })
      await flushPromises()

      const viewBtns = findSnapshotActionButtons(wrapper)
      await viewBtns[0].trigger('click')
      await flushPromises()

      expect(getCurrentFileContentBySnapshotFile).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'sf-intro' })
      )
    })
  })

  describe('回退快照', () => {
    it('回退按钮弹出确认对话框', async () => {
      elMocks.mockMessageBoxConfirm.mockResolvedValue({ action: 'confirm' })

      const wrapper = mountPanel()
      await flushPromises()

      const restoreBtns = findSnapshotActionButtons(wrapper)
      await restoreBtns[1].trigger('click')

      expect(elMocks.mockMessageBoxConfirm).toHaveBeenCalled()
    })

    it('确认后调用恢复 API 并发射 restore-complete', async () => {
      elMocks.mockMessageBoxConfirm.mockResolvedValue({ action: 'confirm' })
      apiMocks.mockRestoreSnapshot.mockResolvedValue(undefined)

      const wrapper = mountPanel()
      await flushPromises()

      const restoreBtns = findSnapshotActionButtons(wrapper)
      await restoreBtns[1].trigger('click')
      await flushPromises()

      expect(apiMocks.mockRestoreSnapshot).toHaveBeenCalledWith('s1')
      expect(wrapper.emitted('restore-complete')).toBeTruthy()
    })

    it('回退前调用备份钩子', async () => {
      const beforeRestoreSnapshot = vi.fn().mockResolvedValue(true)
      elMocks.mockMessageBoxConfirm.mockResolvedValue({ action: 'confirm' })
      apiMocks.mockRestoreSnapshot.mockResolvedValue(undefined)

      const wrapper = mountPanel({ beforeRestoreSnapshot })
      await flushPromises()

      const restoreBtns = findSnapshotActionButtons(wrapper)
      await restoreBtns[1].trigger('click')
      await flushPromises()

      expect(beforeRestoreSnapshot).toHaveBeenCalledTimes(1)
      expect(apiMocks.mockRestoreSnapshot).toHaveBeenCalledWith('s1')
    })

    it('备份钩子返回 false 时取消回退', async () => {
      const beforeRestoreSnapshot = vi.fn().mockResolvedValue(false)
      elMocks.mockMessageBoxConfirm.mockResolvedValue({ action: 'confirm' })

      const wrapper = mountPanel({ beforeRestoreSnapshot })
      await flushPromises()

      const restoreBtns = findSnapshotActionButtons(wrapper)
      await restoreBtns[1].trigger('click')
      await flushPromises()

      expect(apiMocks.mockRestoreSnapshot).not.toHaveBeenCalled()
    })

    it('取消回退不调用恢复 API', async () => {
      elMocks.mockMessageBoxConfirm.mockRejectedValue(new Error('cancel'))

      const wrapper = mountPanel()
      await flushPromises()

      const restoreBtns = findSnapshotActionButtons(wrapper)
      await restoreBtns[1].trigger('click')
      await flushPromises()

      expect(apiMocks.mockRestoreSnapshot).not.toHaveBeenCalled()
    })
  })

  describe('关闭抽屉', () => {
    it('关闭时清理 DiffEditor', async () => {
      monacoMocks.mockDispose.mockClear()

      const wrapper = mountPanel()
      await flushPromises()

      const viewBtns = findSnapshotActionButtons(wrapper)
      await viewBtns[0].trigger('click')
      await flushPromises()

      expect(monacoMocks.mockCreateDiffEditor).toHaveBeenCalled()

      await wrapper.setProps({ visible: false })
      await flushPromises()

      expect(monacoMocks.mockDispose).toHaveBeenCalled()
    })
  })
})
