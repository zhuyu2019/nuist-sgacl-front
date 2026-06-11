import { defineComponent, h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AiComposer from './AiComposer.vue'

vi.mock('../../composables/core/useApiKeys', () => ({
  useApiKeys: () => ({
    keys: ref([]),
    selectedKeyId: ref('')
  })
}))

const completionItems = vi.hoisted(() =>
  Array.from({ length: 12 }, (_, index) => ({
    key: `path:item-${index}`,
    kind: 'file' as const,
    title: `@file-${index}.ts`,
    insertText: `@file-${index}.ts `,
    description: '工作区文件',
    meta: `${index + 1} KB`
  }))
)

vi.mock('../../composables/features/input-completions', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    loadAtCompletionItems: vi.fn().mockResolvedValue(completionItems),
    loadSlashCompletionItems: vi.fn().mockResolvedValue([])
  }
})

const setElementMetric = (
  el: HTMLElement,
  key: 'offsetTop' | 'offsetHeight' | 'clientHeight',
  value: number
): void => {
  Object.defineProperty(el, key, { value, configurable: true })
}

const ScrollbarStub = defineComponent({
  name: 'ElScrollbar',
  props: {
    maxHeight: {
      type: [String, Number],
      default: undefined
    },
    viewClass: {
      type: String,
      default: ''
    },
    always: Boolean
  },
  setup(props, { slots, expose }) {
    const wrapRef = ref<HTMLElement | null>(null)
    const update = vi.fn()
    const setScrollTop = vi.fn((top: number) => {
      if (wrapRef.value) wrapRef.value.scrollTop = top
    })

    expose({ wrapRef, update, setScrollTop })

    return () =>
      h(
        'div',
        {
          ref: wrapRef,
          class: 'el-scrollbar-stub'
        },
        [h('div', { class: props.viewClass }, slots.default?.())]
      )
  }
})

const InputStub = defineComponent({
  name: 'ElInput',
  props: {
    modelValue: {
      type: String,
      default: ''
    }
  },
  emits: [
    'update:modelValue',
    'keydown',
    'input',
    'click',
    'keyup',
    'compositionstart',
    'compositionend'
  ],
  setup(props, { emit, expose }) {
    const textarea = ref<HTMLTextAreaElement | null>(null)
    expose({ textarea })

    return () =>
      h('textarea', {
        ref: textarea,
        class: 'el-input-stub',
        value: props.modelValue,
        onInput: (event: Event) => {
          emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
          emit('input')
        },
        onKeydown: (event: KeyboardEvent) => emit('keydown', event),
        onKeyup: (event: KeyboardEvent) => emit('keyup', event),
        onClick: (event: MouseEvent) => emit('click', event),
        onCompositionstart: (event: CompositionEvent) => emit('compositionstart', event),
        onCompositionend: (event: CompositionEvent) => emit('compositionend', event)
      })
  }
})

const mountComposer = (): VueWrapper =>
  mount(AiComposer, {
    global: {
      plugins: [createPinia()],
      stubs: {
        ElScrollbar: ScrollbarStub,
        ElInput: InputStub,
        ElDropdown: {
          template: '<div class="el-dropdown-stub"><slot /><slot name="dropdown" /></div>'
        },
        ElDropdownMenu: { template: '<div class="el-dropdown-menu-stub"><slot /></div>' },
        ElDropdownItem: { template: '<button class="el-dropdown-item-stub"><slot /></button>' },
        NuistActionButton: {
          template: '<button class="nuist-action-button-stub"><slot /></button>'
        },
        NuistSvgIcon: { template: '<span class="nuist-svg-icon-stub" />' }
      }
    }
  })

const prepareCompletionItemMetrics = async (wrapper: VueWrapper): Promise<HTMLElement> => {
  await nextTick()
  const wrap = wrapper.find('.el-scrollbar-stub').element as HTMLElement
  setElementMetric(wrap, 'clientHeight', 72)

  wrapper.findAll('.completion-item').forEach((item, index) => {
    const el = item.element as HTMLElement
    setElementMetric(el, 'offsetTop', index * 36)
    setElementMetric(el, 'offsetHeight', 36)
  })

  return wrap
}

describe('AiComposer 补全面板', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('使用 ElScrollbar 承载补全列表', async () => {
    const wrapper = mountComposer()
    const input = wrapper.find('textarea')
    await input.setValue('@')
    await flushPromises()
    await nextTick()

    expect(wrapper.find('.el-scrollbar-stub.completion-panel').exists()).toBe(true)
    expect(wrapper.findAll('.completion-item')).toHaveLength(12)

    wrapper.unmount()
  })

  it('键盘下移选中底部条目时自动滚动到可视区域', async () => {
    const wrapper = mountComposer()
    const input = wrapper.find('textarea')
    await input.setValue('@')
    await flushPromises()
    await nextTick()
    const wrap = await prepareCompletionItemMetrics(wrapper)

    for (let index = 0; index < 3; index++) {
      await input.trigger('keydown', { key: 'ArrowDown' })
      await nextTick()
    }

    expect(wrap.scrollTop).toBe(78)
    expect(wrapper.findAll('.completion-item')[3].classes()).toContain('active')

    wrapper.unmount()
  })
})
