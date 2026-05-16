/**
 * KaTeX 数学公式悬停预览组件测试
 *
 * 测试 hover provider 注册/销毁，数学模式检测逻辑，
 * 以及 KaTeX 渲染和异常降级行为。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'

// ── Mock monaco-editor ──
const mockDisposable = vi.hoisted(() => ({ dispose: vi.fn() }))
const mockRegisterHoverProvider = vi.hoisted(
  () => vi.fn(() => mockDisposable)
)

vi.mock('monaco-editor', () => {
  return {
    default: {
      languages: {
        registerHoverProvider: mockRegisterHoverProvider
      }
    },
    languages: {
      registerHoverProvider: mockRegisterHoverProvider
    }
  }
})

// ── Mock katex ──
const mockRenderToString = vi.hoisted(() => vi.fn())
vi.mock('katex', () => ({
  default: { renderToString: mockRenderToString }
}))

import LatexKatexPreview from '../index.vue'

/** 挂载组件并获取注册的 hover provider */
function mountAndGetProvider(): { provideHover: Function } {
  mount(LatexKatexPreview, {
    props: { editor: {} as any }
  })
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return (mockRegisterHoverProvider.mock.calls[0] as any)[1]
}

/** 创建一个简单的单行 Monaco 模型 mock */
function makeModel(text: string) {
  return {
    getValue: vi.fn(() => text),
    getOffsetAt: vi.fn((pos: { lineNumber: number; column: number }) => {
      // 单行模型：offset = column - 1
      return pos.column - 1
    }),
    getPositionAt: vi.fn((offset: number) => ({
      lineNumber: 1,
      column: offset + 1
    }))
  }
}

describe('LatexKatexPreview', () => {
  beforeEach(() => {
    mockRegisterHoverProvider.mockClear()
    mockDisposable.dispose.mockClear()
    mockRenderToString.mockReset()
  })

  describe('挂载/卸载', () => {
    it('挂载时注册 LaTeX hover provider', () => {
      mount(LatexKatexPreview, {
        props: { editor: {} as any }
      })

      expect(mockRegisterHoverProvider).toHaveBeenCalledTimes(1)
      expect(mockRegisterHoverProvider).toHaveBeenCalledWith(
        'latex',
        expect.objectContaining({
          provideHover: expect.any(Function)
        })
      )
    })

    it('卸载时销毁 hover provider', () => {
      const wrapper = mount(LatexKatexPreview, {
        props: { editor: {} as any }
      })

      wrapper.unmount()

      expect(mockDisposable.dispose).toHaveBeenCalledTimes(1)
    })

    it('传入 null editor 时不报错', () => {
      expect(() => {
        mount(LatexKatexPreview, {
          props: { editor: null }
        })
      }).not.toThrow()
    })
  })

  describe('provideHover - 数学模式检测', () => {
    it('不在数学表达式中时返回 null', () => {
      const provider = mountAndGetProvider()
      const model = makeModel('Hello world')
      const result = provider.provideHover(model, {
        lineNumber: 1,
        column: 4
      })
      expect(result).toBeNull()
    })

    it('检测到行内数学 $...$', () => {
      const provider = mountAndGetProvider()
      const model = makeModel('行内公式 $E=mc^2$ 结束')
      mockRenderToString.mockReturnValue('<span class="katex">rendered</span>')

      const result = provider.provideHover(model, {
        lineNumber: 1,
        column: 8
      })

      expect(result).not.toBeNull()
      expect(mockRenderToString).toHaveBeenCalledWith(
        'E=mc^2',
        expect.objectContaining({ displayMode: false, throwOnError: false })
      )
      expect(result!.contents[0].value).toBe(
        '<span class="katex">rendered</span>'
      )
      expect(result!.contents[0].isTrusted).toBe(true)
    })

    it('检测到显示数学 $$...$$', () => {
      const provider = mountAndGetProvider()
      const model = makeModel('展示公式 $$\\int_a^b f(x)dx$$ 结束')
      mockRenderToString.mockReturnValue('<span class="katex">int</span>')

      const result = provider.provideHover(model, {
        lineNumber: 1,
        column: 10
      })

      expect(result).not.toBeNull()
      expect(mockRenderToString).toHaveBeenCalledWith(
        '\\int_a^b f(x)dx',
        expect.objectContaining({ displayMode: true })
      )
    })

    it('检测到显示数学 \\[...\\]', () => {
      const provider = mountAndGetProvider()
      const model = makeModel('展示公式 \\[\\sum_{i=1}^n i\\] 结束')
      mockRenderToString.mockReturnValue('<span class="katex">sum</span>')

      const result = provider.provideHover(model, {
        lineNumber: 1,
        column: 10
      })

      expect(result).not.toBeNull()
      expect(mockRenderToString).toHaveBeenCalledWith(
        '\\sum_{i=1}^n i',
        expect.objectContaining({ displayMode: true })
      )
    })

    it('光标在数学表达式边界时仍然匹配', () => {
      const provider = mountAndGetProvider()
      const model = makeModel('$a+b$')
      mockRenderToString.mockReturnValue('<span>ok</span>')

      // 光标在 $a 处（列 1 = 第一个 $）
      const result = provider.provideHover(model, {
        lineNumber: 1,
        column: 1
      })

      expect(result).not.toBeNull()
      expect(result!.range).toBeDefined()
    })

    it('返回的 range 覆盖整个数学表达式', () => {
      const provider = mountAndGetProvider()
      // $ 位于列 4, 表达式结束于列 13（$E=mc^2$ = 9 个字符，偏移 3 开始到 12）
      const model = makeModel('前文 $E=mc^2$ 后文')
      mockRenderToString.mockReturnValue('<span>ok</span>')

      const result = provider.provideHover(model, {
        lineNumber: 1,
        column: 6
      })

      expect(result!.range).toEqual({
        startLineNumber: 1,
        startColumn: 4,
        endLineNumber: 1,
        endColumn: 12
      })
    })

    it('$$ 优先级高于 $，不会将 $$ 误认为 $', () => {
      const provider = mountAndGetProvider()
      const model = makeModel('$$a+b$$ 和 $c+d$')
      mockRenderToString.mockReturnValue('<span>display</span>')

      const result = provider.provideHover(model, {
        lineNumber: 1,
        column: 3
      })

      expect(result).not.toBeNull()
      expect(mockRenderToString).toHaveBeenCalledWith(
        'a+b',
        expect.objectContaining({ displayMode: true })
      )
    })
  })

  describe('KaTeX 渲染异常降级', () => {
    it('KaTeX 渲染异常时显示转义后的原始文本', () => {
      mockRenderToString.mockImplementation(() => {
        throw new Error('KaTeX parse error')
      })

      mount(LatexKatexPreview, {
        props: { editor: {} as any }
      })
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      const provider = (mockRegisterHoverProvider.mock.calls[0] as any)[1] as {
        provideHover: Function
      }
      const model = {
        getValue: vi.fn(() => '错误公式 $\\invalid$'),
        getOffsetAt: vi.fn(() => 6),
        getPositionAt: vi.fn((offset: number) => ({
          lineNumber: 1,
          column: offset + 1
        }))
      }

      const result = provider.provideHover(model, {
        lineNumber: 1,
        column: 8
      })

      expect(result).not.toBeNull()
      // 降级 HTML 应包含 katex-error class 和原始 LaTeX 文本
      expect(result!.contents[0].value).toContain('katex-error')
      expect(result!.contents[0].value).toContain('\\invalid')
    })
  })
})
