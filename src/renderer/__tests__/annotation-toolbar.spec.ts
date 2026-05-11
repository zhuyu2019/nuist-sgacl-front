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
    await buttons[1].trigger('click')
    expect(wrapper.emitted('toolChange')).toBeTruthy()
    expect(wrapper.emitted('toolChange')![0]).toEqual(['rectangle'])
  })

  it('点击已激活的形状按钮触发 toolChange(select) 取消激活', async () => {
    const wrapper = createWrapper({ drawingTool: 'rectangle' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    await buttons[1].trigger('click')
    expect(wrapper.emitted('toolChange')![0]).toEqual(['select'])
  })

  it('当任何形状激活时图形按钮有 is-active 类', () => {
    const wrapper = createWrapper({ drawingTool: 'ellipse' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    expect(buttons[1].classes()).toContain('is-active')
  })

  it('图形工具区域包含 ElDropdown 和形状选择菜单', () => {
    const wrapper = createWrapper()
    const dropdowns = wrapper.findAll('.el-dropdown-stub')
    expect(dropdowns.length).toBe(2)
    const shapeDropdown = dropdowns[1]
    expect(shapeDropdown.find('.el-dropdown-menu-stub').exists()).toBe(true)
  })

  it('从下拉菜单选择矩形触发 toolChange(rectangle)', async () => {
    const wrapper = createWrapper({ drawingTool: 'select' })
    const dropdowns = wrapper.findAllComponents('.el-dropdown-stub') as unknown as VueWrapper[]
    const shapeDropdown = dropdowns[1]
    await shapeDropdown.vm.$emit('command', 'rectangle')
    expect(wrapper.emitted('toolChange')).toBeTruthy()
  })

  it('默认图标为矩形图标（currentShape 初始值为 rectangle）', () => {
    const wrapper = createWrapper({ drawingTool: 'select' })
    const buttons = wrapper.findAll('.nuist-icon-button-stub')
    expect(buttons[1].text()).toContain('ri:rectangle-line')
  })
})
