import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NuistMenuRight, { type MenuItemType } from './index.vue'

const originalInnerWidth = window.innerWidth
const originalInnerHeight = window.innerHeight

const menuItems: MenuItemType[] = [
  {
    key: 'provider',
    label: 'opencode',
    children: [
      {
        key: 'model',
        label: 'mimo-v2.5-pro',
        children: [
          { key: 'low', label: 'low' },
          { key: 'medium', label: 'medium' },
          { key: 'high', label: 'high' },
          { key: 'max', label: 'max' }
        ]
      }
    ]
  }
]

function setViewport(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height })
}

function setRect(el: Element, rect: Partial<DOMRect>): void {
  const fullRect = {
    x: rect.left ?? 0,
    y: rect.top ?? 0,
    width: (rect.right ?? 0) - (rect.left ?? 0),
    height: (rect.bottom ?? 0) - (rect.top ?? 0),
    top: rect.top ?? 0,
    right: rect.right ?? 0,
    bottom: rect.bottom ?? 0,
    left: rect.left ?? 0,
    toJSON: () => ({})
  } as DOMRect

  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(fullRect)
}

describe('NuistMenuRight 级联菜单定位', () => {
  beforeEach(() => {
    setViewport(900, 600)
  })

  afterEach(() => {
    setViewport(originalInnerWidth, originalInnerHeight)
    vi.restoreAllMocks()
  })

  it('在右下方空间不足时，子菜单向左上方展开', async () => {
    const wrapper = mount(NuistMenuRight, {
      props: {
        menuItems,
        menuWidth: 132,
        submenuWidth: 188,
        itemHeight: 30,
        borderRadius: 10
      },
      global: {
        stubs: {
          NuistSvgIcon: { template: '<span class="nuist-svg-icon-stub" />' }
        }
      }
    })

    const exposed = wrapper.vm as unknown as {
      show: (event: MouseEvent) => void
    }

    exposed.show(
      new MouseEvent('click', {
        clientX: 760,
        clientY: 520,
        bubbles: true,
        cancelable: true
      })
    )
    await wrapper.vm.$nextTick()

    const parentSubmenu = wrapper.find('.menu-item.submenu')
    setRect(parentSubmenu.element, {
      left: 760,
      right: 892,
      top: 520,
      bottom: 550
    })
    await parentSubmenu.trigger('mouseenter')
    await wrapper.vm.$nextTick()

    const nestedSubmenu = wrapper.findAll('.menu-item.submenu')[1]
    setRect(nestedSubmenu.element, {
      left: 572,
      right: 760,
      top: 520,
      bottom: 550
    })
    await nestedSubmenu.trigger('mouseenter')
    await wrapper.vm.$nextTick()

    const nestedSubmenuList = wrapper.findAll('.submenu-list')[1]
    expect(nestedSubmenuList.classes()).toContain('open-left')
    expect(nestedSubmenuList.classes()).toContain('open-up')

    wrapper.unmount()
  })
})
