import { describe, it, expect } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import AnnotationToolbar from '@/components/core/media/nuist-pdf-viewer/modules/annotation-toolbar.vue'

// 辅助函数：挂载组件
const createWrapper = (props: Record<string, unknown> = {}) => {
  return mount(AnnotationToolbar, {
    props: {
      collapsed: false,
      drawingTool: 'select',
      penWidth: 3,
      penColor: '#ffeb3b',
      ...props
    },
    global: {
      stubs: {
        // NuistIconButton: 使用 v-bind="$attrs" 透传 class（is-active）和原生 click 事件
        NuistIconButton: {
          name: 'NuistIconButton',
          template:
            '<div class="nuist-icon-button-stub" v-bind="$attrs"><slot />{{ icon }}</div>',
          props: ['icon', 'circle']
        },
        NuistSvgIcon: {
          name: 'NuistSvgIcon',
          template: '<span class="nuist-svg-icon-stub">{{ icon }}</span>',
          props: ['icon']
        },
        ElTooltip: {
          name: 'ElTooltip',
          template: '<div class="el-tooltip-stub"><slot /></div>',
          props: ['content', 'placement', 'effect', 'show-after']
        },
        ElDropdown: {
          name: 'ElDropdown',
          template:
            '<div class="el-dropdown-stub"><slot /><div class="dropdown-content"><slot name="dropdown" /></div></div>',
          props: ['trigger', 'placement'],
          emits: ['command', 'visible-change']
        },
        ElDropdownMenu: {
          name: 'ElDropdownMenu',
          template: '<div class="el-dropdown-menu-stub"><slot /></div>'
        },
        ElDropdownItem: {
          name: 'ElDropdownItem',
          template:
            '<div class="el-dropdown-item-stub"><slot /></div>',
          props: ['command']
        },
        ElSlider: {
          name: 'ElSlider',
          template:
            '<div class="el-slider-stub"><input type="range" /></div>',
          props: ['modelValue', 'min', 'max', 'step'],
          emits: ['update:modelValue']
        }
      }
    }
  })
}

describe('AnnotationToolbar - 笔工具', () => {
  it('点击笔按钮触发 toolChange(pen) 当当前工具不是 pen', async () => {
    const wrapper = createWrapper({ drawingTool: 'select' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    await buttons[0].trigger('click')
    expect(wrapper.emitted('toolChange')).toBeTruthy()
    expect(wrapper.emitted('toolChange')![0]).toEqual(['pen'])
  })

  it('点击已激活的笔按钮触发 toolChange(select) 取消激活', async () => {
    const wrapper = createWrapper({ drawingTool: 'pen' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    await buttons[0].trigger('click')
    expect(wrapper.emitted('toolChange')![0]).toEqual(['select'])
  })

  it('当 drawingTool 为 pen 时笔按钮有 is-active 类', () => {
    const wrapper = createWrapper({ drawingTool: 'pen' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    expect(buttons[0].classes()).toContain('is-active')
  })

  it('笔工具区域包含 ElDropdown 和粗细/颜色设置', () => {
    const wrapper = createWrapper()
    const dropdown = wrapper.find('.el-dropdown-stub')
    expect(dropdown.exists()).toBe(true)
    const dropdownContent = wrapper.find('.dropdown-content')
    expect(dropdownContent.text()).toContain('粗细')
    expect(dropdownContent.text()).toContain('颜色')
    expect(dropdown.find('.el-slider-stub').exists()).toBe(true)
  })

  it('笔下拉面板包含颜色网格', () => {
    const wrapper = createWrapper({ penColor: '#ff0000' })
    const dropdownContent = wrapper.find('.dropdown-content')
    expect(dropdownContent.find('.color-grid').exists()).toBe(true)
  })
})

describe('AnnotationToolbar - 图形工具', () => {
  it('点击图形按钮触发 toolChange(rectangle) 当没有形状激活时（默认形状为矩形）', async () => {
    const wrapper = createWrapper({ drawingTool: 'select' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    await buttons[2].trigger('click')
    expect(wrapper.emitted('toolChange')).toBeTruthy()
    expect(wrapper.emitted('toolChange')![0]).toEqual(['rectangle'])
  })

  it('点击已激活的形状按钮触发 toolChange(select) 取消激活', async () => {
    const wrapper = createWrapper({ drawingTool: 'rectangle' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    await buttons[2].trigger('click')
    expect(wrapper.emitted('toolChange')![0]).toEqual(['select'])
  })

  it('当任何形状激活时图形按钮有 is-active 类', () => {
    const wrapper = createWrapper({ drawingTool: 'ellipse' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    expect(buttons[2].classes()).toContain('is-active')
  })

  it('图形工具区域包含 ElDropdown 和形状网格面板', () => {
    const wrapper = createWrapper()
    const dropdowns = wrapper.findAll('.el-dropdown-stub')
    expect(dropdowns.length).toBe(4)
    const shapeDropdown = dropdowns[2]
    expect(shapeDropdown.find('.shape-grid-panel').exists()).toBe(true)
  })

  it('点击形状网格项触发 toolChange', async () => {
    const wrapper = createWrapper({ drawingTool: 'select' })
    const gridItem = wrapper.find('.shape-grid-item')
    expect(gridItem.exists()).toBe(true)
    await gridItem.trigger('click')
    expect(wrapper.emitted('toolChange')).toBeTruthy()
  })

  it('默认图标为矩形图标（currentShape 初始值为 rectangle）', () => {
    const wrapper = createWrapper({ drawingTool: 'select' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    expect(buttons[2].text()).toContain('ri:rectangle-line')
  })
})

describe('AnnotationToolbar - 固定布局和位置', () => {
  it('工具栏应定位在 left: 20px; top: 120px', () => {
    const wrapper = createWrapper()
    const toolbar = wrapper.find('.annotation-toolbar')
    expect(toolbar.exists()).toBe(true)
    expect(toolbar.attributes('style')).toContain('left: 20px')
    expect(toolbar.attributes('style')).toContain('top: 120px')
  })

  it('按钮容器应为竖排布局（flex-col）', () => {
    const wrapper = createWrapper()
    const buttons = wrapper.find('.toolbar-buttons')
    expect(buttons.exists()).toBe(true)
    expect(buttons.classes()).toContain('flex-col')
  })

  it('不存在横竖切换按钮', () => {
    const wrapper = createWrapper()
    expect(wrapper.text()).not.toContain('横向布局')
    expect(wrapper.text()).not.toContain('竖直布局')
    // 图标关键字也不应出现
    expect(wrapper.html()).not.toContain('ri:layout-column-line')
    expect(wrapper.html()).not.toContain('ri:layout-row-line')
  })

  it('不存在拖动区域（.toolbar-drag-area）', () => {
    const wrapper = createWrapper()
    expect(wrapper.find('.toolbar-drag-area').exists()).toBe(false)
  })

  it('工具栏不可拖拽（无 drag/grab 相关类名）', () => {
    const wrapper = createWrapper()
    const toolbar = wrapper.find('.annotation-toolbar')
    expect(toolbar.find('[class*="drag"]').exists()).toBe(false)
    expect(toolbar.find('[class*="grab"]').exists()).toBe(false)
  })

  it('collapsed=true 时工具栏应隐藏', () => {
    const wrapper = createWrapper({ collapsed: true })
    // v-show 隐藏时 display: none
    expect(wrapper.find('.annotation-toolbar').attributes('style')).toContain('display: none')
  })

  it('collapsed=false 时工具栏应显示', () => {
    const wrapper = createWrapper({ collapsed: false })
    // v-show 显示时没有 display: none
    expect(wrapper.find('.annotation-toolbar').attributes('style')).not.toContain('display: none')
  })
})
