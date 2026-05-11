import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'

// pdfjs-dist 在 JSDOM 环境中需要 DOMMatrix（不存在），在模块加载前 mock 掉
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' }
}))
vi.mock('pdfjs-dist/web/pdf_viewer.mjs', () => ({
  TextLayerBuilder: class {}
}))
// changeLog.ts 缺少 ref 导入，在 mount 加载依赖链时 mock 掉
vi.mock('@/mock/upgrade/changeLog', () => ({
  upgradeLogList: []
}))
// 组合式函数依赖链中存在多处缺少导入的 bug，在此 mock 掉以隔离被测试组件
vi.mock('@/components/core/media/nuist-pdf-viewer/composables/usePdfViewer', () => ({
  usePdfViewer: () => ({
    currentScale: { value: 1 },
    totalPages: { value: 5 },
    jumpToPage: { value: 1 },
    cursorMode: { value: 'select' },
    setCurrentScale: vi.fn(),
    setJumpToPage: vi.fn()
  })
}))
vi.mock('@/components/core/media/nuist-pdf-viewer/composables/usePdfControls', () => ({
  usePdfControls: () => ({
    handleScaleChange: vi.fn(),
    quickScaleUpdate: vi.fn(),
    jumpToPage: vi.fn(),
    resetScale: vi.fn(),
    setPanMode: vi.fn(),
    setSelectMode: vi.fn()
  })
}))

import Toolbar from '../src/components/core/media/nuist-pdf-viewer/modules/pdf-toolbar.vue'

const defaultToolbarConfig = {
  isShowPdfToolBar: true,
  isShowZoomControls: true,
  isShowTableOfContents: true,
  isShowThumbnails: true,
  isShowPageNavigation: true,
  isEnableTextSelection: true,
  isOnlyRenderFirstPage: false
}

/**
 * 挂载组件辅助函数
 * 使用真实组件（mount 而非 shallowMount），通过 stubs 替代子组件
 */
const createWrapper = (props: Record<string, unknown> = {}) => {
  return mount(Toolbar, {
    props: {
      toolbarConfig: defaultToolbarConfig,
      ...props
    },
    global: {
      plugins: [createPinia()],
      stubs: {
        NuistIconButton: {
          template: '<div class="nuist-icon-button-stub"><slot /></div>',
          props: ['icon', 'circle']
        },
        NuistSvgIcon: true,
        ElTooltip: {
          template: '<div class="el-tooltip-stub"><slot />{{ content }}</div>',
          props: ['content']
        },
        ElDropdown: {
          template: '<div class="el-dropdown-stub"><slot /></div>'
        },
        ElDropdownMenu: {
          template: '<div class="el-dropdown-menu-stub"><slot /></div>'
        },
        ElDropdownItem: {
          template: '<div class="el-dropdown-item-stub"><slot /></div>'
        },
        ElSlider: {
          template: '<div class="el-slider-stub"><slot /></div>'
        },
        ElSelect: {
          template: '<div class="el-select-stub"><slot /></div>'
        },
        ElOption: true,
        ElInput: {
          template: '<div class="el-input-stub"><slot /></div>'
        },
        ElDivider: {
          template: '<div class="el-divider-stub"></div>'
        }
      }
    }
  })
}

/**
 * 辅助函数：通过 tooltip 文本找到对应的按钮
 */
const findButtonByTooltipText = (wrapper: ReturnType<typeof mount>, text: string) => {
  const tooltips = wrapper.findAll('.el-tooltip-stub')
  const matched = tooltips.filter((w) => w.text().includes(text))
  if (matched.length === 0) return null
  return matched[0].find('.nuist-icon-button-stub')
}

describe('PdfToolbar - 撤销/重做按钮', () => {
  it('annotationOpen=false 时不应渲染撤销/重做按钮', () => {
    const wrapper = createWrapper({ annotationOpen: false })
    expect(wrapper.text()).not.toContain('撤销')
    expect(wrapper.text()).not.toContain('重做')
  })

  it('annotationOpen=true 时应渲染撤销/重做按钮', () => {
    const wrapper = createWrapper({ annotationOpen: true, canUndo: true, canRedo: true })
    expect(wrapper.text()).toContain('撤销')
    expect(wrapper.text()).toContain('重做')
  })

  it('canUndo=false 时撤销按钮应有 .is-disabled 类', () => {
    const wrapper = createWrapper({ annotationOpen: true, canUndo: false, canRedo: true })
    const undoBtn = findButtonByTooltipText(wrapper, '撤销')
    expect(undoBtn).not.toBeNull()
    expect(undoBtn!.classes()).toContain('is-disabled')
  })

  it('canUndo=true 时撤销按钮不应有 .is-disabled 类', () => {
    const wrapper = createWrapper({ annotationOpen: true, canUndo: true, canRedo: true })
    const undoBtn = findButtonByTooltipText(wrapper, '撤销')
    expect(undoBtn).not.toBeNull()
    expect(undoBtn!.classes()).not.toContain('is-disabled')
  })

  it('canRedo=false 时重做按钮应有 .is-disabled 类', () => {
    const wrapper = createWrapper({ annotationOpen: true, canUndo: true, canRedo: false })
    const redoBtn = findButtonByTooltipText(wrapper, '重做')
    expect(redoBtn).not.toBeNull()
    expect(redoBtn!.classes()).toContain('is-disabled')
  })

  it('点击撤销按钮应触发 undo 事件', async () => {
    const wrapper = createWrapper({ annotationOpen: true, canUndo: true, canRedo: true })
    const undoBtn = findButtonByTooltipText(wrapper, '撤销')
    expect(undoBtn).not.toBeNull()
    await undoBtn!.trigger('click')
    expect(wrapper.emitted('undo')).toBeTruthy()
    expect(wrapper.emitted('undo')!.length).toBe(1)
  })

  it('点击重做按钮应触发 redo 事件', async () => {
    const wrapper = createWrapper({ annotationOpen: true, canUndo: true, canRedo: true })
    const redoBtn = findButtonByTooltipText(wrapper, '重做')
    expect(redoBtn).not.toBeNull()
    await redoBtn!.trigger('click')
    expect(wrapper.emitted('redo')).toBeTruthy()
    expect(wrapper.emitted('redo')!.length).toBe(1)
  })
})
