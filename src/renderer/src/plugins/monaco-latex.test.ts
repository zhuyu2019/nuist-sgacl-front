/**
 * Monaco LaTeX Monarch Tokenizer 测试
 *
 * 测试 LaTeX 语言定义的 tokenizer 结构、关键词分类、环境列表
 * 和自动补全逻辑。Monarch 运行时集成测试需要浏览器环境，
 * 因此本测试聚焦于纯数据结构和逻辑验证。
 */
import { describe, it, expect, vi } from 'vitest'

// 模拟 monaco-editor（jsdom 环境不支持其 Web Worker API）
vi.mock('monaco-editor', () => {
  const mockDisposable = { dispose: vi.fn() }
  return {
    default: {
      languages: {
        register: vi.fn(),
        setMonarchTokensProvider: vi.fn().mockReturnValue(mockDisposable),
        registerCompletionItemProvider: vi.fn().mockReturnValue(mockDisposable),
        CompletionItemKind: { Module: 8 },
        CompletionItemInsertTextRule: { KeepWhitespace: 1, InsertAsSnippet: 4 }
      },
      editor: {
        defineTheme: vi.fn(),
        setTheme: vi.fn()
      },
      IDisposable: class {}
    },
    languages: {
      register: vi.fn(),
      setMonarchTokensProvider: vi.fn().mockReturnValue(mockDisposable),
      registerCompletionItemProvider: vi.fn().mockReturnValue(mockDisposable),
      CompletionItemKind: { Module: 8 },
      CompletionItemInsertTextRule: { KeepWhitespace: 1, InsertAsSnippet: 4 }
    },
    editor: {
      defineTheme: vi.fn(),
      setTheme: vi.fn()
    }
  }
})

import {
  latexLanguage,
  LATEX_ENVIRONMENTS,
  registerLatexLanguage,
  unregisterLatexLanguage
} from './monaco-latex'

// ── 语言定义结构测试 ──

describe('latexLanguage 定义结构', () => {
  it('应具有 defaultToken 字段', () => {
    expect(latexLanguage).toHaveProperty('defaultToken')
  })

  it('应具有 tokenizer 字段且包含 root 状态', () => {
    expect(latexLanguage.tokenizer).toHaveProperty('root')
    expect(Array.isArray(latexLanguage.tokenizer.root)).toBe(true)
    expect(latexLanguage.tokenizer.root.length).toBeGreaterThan(0)
  })

  it('root tokenizer 规则应为 [regex, action] 或 [regex, action, next] 格式', () => {
    for (const rule of latexLanguage.tokenizer.root) {
      expect(Array.isArray(rule)).toBe(true)
      expect(rule.length).toBeGreaterThanOrEqual(2)
      // 第一个元素为字符串或 RegExp（模式匹配）
      expect(typeof rule[0] === 'string' || rule[0] instanceof RegExp).toBe(
        true
      )
      // 第二个元素为字符串或对象（action）
      expect(
        typeof rule[1] === 'string' || typeof rule[1] === 'object'
      ).toBe(true)
    }
  })

  it('tokenizer 应包含 math 状态', () => {
    expect(latexLanguage.tokenizer).toHaveProperty('math')
    expect(Array.isArray(latexLanguage.tokenizer.math)).toBe(true)
  })

  it('tokenizer 应包含 mathdisplay 状态', () => {
    expect(latexLanguage.tokenizer).toHaveProperty('mathdisplay')
    expect(Array.isArray(latexLanguage.tokenizer.mathdisplay)).toBe(true)
  })

  it('tokenizer 应包含 mathdisplaybracket 状态', () => {
    expect(latexLanguage.tokenizer).toHaveProperty('mathdisplaybracket')
    expect(Array.isArray(latexLanguage.tokenizer.mathdisplaybracket)).toBe(true)
  })
})

// ── 关键词分类测试 ──

describe('关键词分类', () => {
  it('sectioning 应包含文档结构命令', () => {
    expect(latexLanguage.sectioning).toContain('section')
    expect(latexLanguage.sectioning).toContain('subsection')
    expect(latexLanguage.sectioning).toContain('chapter')
    expect(latexLanguage.sectioning).toContain('part')
    expect(latexLanguage.sectioning).toContain('author')
    expect(latexLanguage.sectioning).toContain('title')
    expect(latexLanguage.sectioning).toContain('maketitle')
  })

  it('beginEnd 应包含 begin 和 end', () => {
    expect(latexLanguage.beginEnd).toContain('begin')
    expect(latexLanguage.beginEnd).toContain('end')
  })

  it('declarations 应包含文档声明命令', () => {
    expect(latexLanguage.declarations).toContain('documentclass')
    expect(latexLanguage.declarations).toContain('usepackage')
    expect(latexLanguage.declarations).toContain('newcommand')
    expect(latexLanguage.declarations).toContain('newenvironment')
  })

  it('conditionals 应包含条件命令', () => {
    expect(latexLanguage.conditionals).toContain('if')
    expect(latexLanguage.conditionals).toContain('fi')
    expect(latexLanguage.conditionals).toContain('else')
  })

  it('references 应包含引用命令', () => {
    expect(latexLanguage.references).toContain('label')
    expect(latexLanguage.references).toContain('ref')
    expect(latexLanguage.references).toContain('cite')
    expect(latexLanguage.references).toContain('bibitem')
  })
})

// ── 环境列表测试 ──

describe('LATEX_ENVIRONMENTS', () => {
  it('应包含常用文档环境', () => {
    expect(LATEX_ENVIRONMENTS).toContain('document')
    expect(LATEX_ENVIRONMENTS).toContain('figure')
    expect(LATEX_ENVIRONMENTS).toContain('table')
    expect(LATEX_ENVIRONMENTS).toContain('equation')
    expect(LATEX_ENVIRONMENTS).toContain('align')
    expect(LATEX_ENVIRONMENTS).toContain('itemize')
    expect(LATEX_ENVIRONMENTS).toContain('enumerate')
    expect(LATEX_ENVIRONMENTS).toContain('tabular')
    expect(LATEX_ENVIRONMENTS).toContain('verbatim')
    expect(LATEX_ENVIRONMENTS).toContain('abstract')
    expect(LATEX_ENVIRONMENTS).toContain('proof')
    expect(LATEX_ENVIRONMENTS).toContain('theorem')
  })

  it('应包含带星号变体', () => {
    expect(LATEX_ENVIRONMENTS).toContain('figure*')
    expect(LATEX_ENVIRONMENTS).toContain('equation*')
    expect(LATEX_ENVIRONMENTS).toContain('align*')
  })

  it('应包含所有元素为字符串', () => {
    for (const env of LATEX_ENVIRONMENTS) {
      expect(typeof env).toBe('string')
    }
  })

  it('环境名称不应包含反斜杠', () => {
    for (const env of LATEX_ENVIRONMENTS) {
      expect(env).not.toMatch(/\\/)
    }
  })
})

// ── Token 类型约定测试 ──

describe('token 类型约定', () => {
  it('注释规则应产出 comment token', () => {
    const commentRule = latexLanguage.tokenizer.root.find(
      (r) => String(r[0]) === '/%.*$/'
    )
    expect(commentRule).toBeDefined()
    expect(commentRule![1]).toBe('comment')
  })

  it('root 状态包含括号匹配规则', () => {
    const curlyRules = latexLanguage.tokenizer.root.filter(
      (r) =>
        typeof r[1] === 'object' &&
        r[1] !== null &&
        'bracket' in (r[1] as object)
    )
    expect(curlyRules.length).toBeGreaterThanOrEqual(4)
  })
})

// ── 数学模式状态测试 ──

describe('数学模式状态', () => {
  it('math 状态应有 $ 作为退出标记', () => {
    const exitRule = latexLanguage.tokenizer.math.find(
      (r) => String(r[0]) === '/\\$/'
    )
    expect(exitRule).toBeDefined()
  })

  it('mathdisplay 状态应有 $$ 作为退出标记', () => {
    const exitRule = latexLanguage.tokenizer.mathdisplay.find(
      (r) => String(r[0]) === '/\\$\\$/'
    )
    expect(exitRule).toBeDefined()
  })

  it('mathdisplaybracket 状态应有 \\] 作为退出标记', () => {
    const exitRule = latexLanguage.tokenizer.mathdisplaybracket.find(
      (r) => String(r[0]) === '/\\\\\\]/'
    )
    expect(exitRule).toBeDefined()
  })

  it('数学状态应包含命令高亮规则', () => {
    for (const state of ['math', 'mathdisplay', 'mathdisplaybracket'] as const) {
      const cmdRule = latexLanguage.tokenizer[state].find(
        (r) => String(r[0]) === '/\\\\[a-zA-Z@]+/'
      )
      expect(cmdRule, `${state} 应包含命令匹配规则`).toBeDefined()
    }
  })
})

// ── 注册函数测试 ──

describe('registerLatexLanguage', () => {
  it('应为函数', () => {
    expect(typeof registerLatexLanguage).toBe('function')
  })

  it('unregisterLatexLanguage 应为函数', () => {
    expect(typeof unregisterLatexLanguage).toBe('function')
  })

  it('调用 registerLatexLanguage 不抛出异常', () => {
    // 验证注册代码无运行时错误
    expect(() => registerLatexLanguage()).not.toThrow()
  })
})
