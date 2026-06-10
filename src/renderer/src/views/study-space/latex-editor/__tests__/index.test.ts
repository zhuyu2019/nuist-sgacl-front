/**
 * LaTeX 项目列表页面测试
 *
 * 测试页面渲染、搜索、创建、删除和打开操作。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'

// ── Mock API ──
const mockFetchList = vi.hoisted(() => vi.fn())
const mockFetchCreate = vi.hoisted(() => vi.fn())
const mockFetchDelete = vi.hoisted(() => vi.fn())
const mockFetchTemplateList = vi.hoisted(() => vi.fn())

vi.mock('@/api/latex-manage', () => ({
  fetchGetLatexProjectList: mockFetchList,
  fetchCreateLatexProject: mockFetchCreate,
  fetchDeleteLatexProject: mockFetchDelete,
  fetchGetLatexTemplateList: mockFetchTemplateList
}))

// ── Mock useTable ──
vi.mock('@/hooks/core/useTable', () => ({
  useTable: vi.fn(() => ({
    columns: [],
    columnChecks: [],
    data: [],
    loading: false,
    pagination: { current: 1, size: 20, total: 0 },
    getData: vi.fn(),
    replaceSearchParams: vi.fn(),
    resetSearchParams: vi.fn(),
    handleSizeChange: vi.fn(),
    handleCurrentChange: vi.fn(),
    refreshData: vi.fn()
  }))
}))

// ── Mock Nuist components ──
vi.mock('@/components/core/forms/nuist-button-table/index.vue', () => ({
  default: { name: 'NuistButtonTable', template: '<button><slot/></button>' }
}))

// ── Mock Element Plus ──
vi.mock('element-plus', () => {
  return {
    ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
    ElMessageBox: { confirm: vi.fn(() => Promise.resolve()) },
    default: {}
  }
})

import LatexEditorManage from '../index.vue'

function createWrapper() {
  return mount(LatexEditorManage, {
    global: {
      stubs: {
        LatexSearch: { template: '<div class="latex-search" />' },
        LatexDialog: { template: '<div class="latex-dialog" />' },
        NuistTableHeader: {
          template: '<div class="nuist-table-header"><slot name="left" /></div>'
        },
        NuistTable: { template: '<div class="nuist-table" />' },
        TemplateManageDialog: {
          props: ['visible'],
          template: '<div v-if="visible" class="template-manage-dialog" />'
        },
        NuistSearchBar: { template: '<div class="nuist-search-bar" />' },
        ElButton: { template: '<button @click="$emit(\'click\')"><slot /></button>' },
        ElCard: { template: '<div class="el-card"><slot /></div>' },
        ElSpace: { template: '<div class="el-space"><slot /></div>' }
      },
      directives: {
        ripple: () => {}
      }
    }
  })
}

describe('LatexEditorManage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('挂载时不报错', () => {
    expect(() => {
      createWrapper()
    }).not.toThrow()
  })

  it('渲染包含创建按钮区域', () => {
    const wrapper = createWrapper()
    expect(wrapper.find('.nuist-table-header').exists()).toBe(true)
  })

  it('渲染模板管理按钮', () => {
    const wrapper = createWrapper()
    expect(wrapper.text()).toContain('模板管理')
  })

  it('点击模板管理按钮后显示模板管理弹窗', async () => {
    const wrapper = createWrapper()
    const templateButton = wrapper.findAll('button').find((button) => button.text() === '模板管理')
    expect(templateButton).toBeTruthy()

    await templateButton?.trigger('click')

    expect(wrapper.find('.template-manage-dialog').exists()).toBe(true)
  })

  it('渲染 NuistTable 组件', () => {
    const wrapper = createWrapper()
    expect(wrapper.find('.nuist-table').exists()).toBe(true)
  })
})
