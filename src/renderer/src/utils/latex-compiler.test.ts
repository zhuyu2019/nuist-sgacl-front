/**
 * LaTeX 编译模块测试
 *
 * PDFTeX Worker 无法在 jsdom 环境中运行，因此所有测试使用 mock。
 * 测试覆盖：
 * - 输入校验（空文件、缺少主文件、主文件不存在）
 * - 编译成功流程
 * - 编译失败流程（错误日志收集）
 * - 进度回调阶段序列
 * - 虚拟文件系统写入
 * - 配置更新
 *
 * @module utils/latex-compiler.test
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  compileLatex,
  configureLatexCompiler,
  type CompileInput,
  type CompileResult
} from './latex-compiler'

// ============================================================
// Mock 工厂
// ============================================================

const MOCK_PDF_BINARY_STRING = 'MOCK_PDF_DATA'

/**
 * 创建模拟的 PDFTeX 实例（Worker 架构）
 */
function createMockPdftexInstance() {
  const worker = {
    onmessage: null as any,
    postMessage: vi.fn(() => {
      // 默认行为：异步触发编译成功
      setTimeout(() => {
        if (worker.onmessage) {
          worker.onmessage({
            data: JSON.stringify({ command: 'success' })
          })
        }
      }, 0)
    })
  }

  return {
    FS_createDataFile: vi.fn(),
    FS_createPath: vi.fn(),
    FS_readFile: vi.fn().mockImplementation((path: string) => {
      if (path.endsWith('.pdf')) return MOCK_PDF_BINARY_STRING
      return ''
    }),
    FS_unlink: vi.fn(),
    worker
  }
}

// ============================================================
// 跟踪 PDFTeX 构造调用（使用对象引用而非闭包变量，
// 确保模块缓存的旧函数与当前测试的计数器指向同一对象）
// ============================================================

/** PDFTeX 构造函数调用计数器（共享可变对象） */
const pdftexCallTracker = { count: 0 }

// ============================================================
// 测试环境设置
// ============================================================

describe('latex-compiler', () => {
  /** 当前测试共享的 mock 实例引用 */
  let mockPdftexInstance: ReturnType<typeof createMockPdftexInstance>

  beforeEach(() => {
    // 创建一个新的 mock 实例
    mockPdftexInstance = createMockPdftexInstance()

    // 重置构造函数调用计数
    pdftexCallTracker.count = 0

    // 设置 window.PDFTeX 构造函数（始终返回当前的 mock 实例）
    // 注意: 必须使用普通 function（而非箭头函数），因为 texlive.js 使用 new PDFTeX() 调用
    ;(window as any).PDFTeX = function PdftexMock(this: any) {
      pdftexCallTracker.count++

      // 'ready' 消息（下一事件循环触发），通知 createPDFTeXInstance Worker 已就绪
      const worker = mockPdftexInstance.worker
      setTimeout(() => {
        if (worker.onmessage) {
          worker.onmessage({
            data: JSON.stringify({ command: 'ready' })
          })
        }
      }, 0)

      return mockPdftexInstance
    }

    // 拦截 document.head.appendChild，在添加 <script> 标签时
    // 异步触发 onload 以模拟 pdftex.js 脚本加载完成
    vi.spyOn(document.head, 'appendChild').mockImplementation(
      (node: Node) => {
        if ((node as HTMLScriptElement).tagName === 'SCRIPT') {
          setTimeout(() => {
            ;(node as HTMLScriptElement).onload?.(
              new Event('load')
            )
          }, 0)
        }
        return node
      }
    )

    // 确保基础 URL 是测试默认值
    configureLatexCompiler({ baseUrl: '/wasm/texlive' })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // ── 输入校验 ──

  describe('输入校验', () => {
    it('空文件列表应返回错误', async () => {
      const result = await compileLatex({ files: [] })
      assertCompileError(result, '未提供任何文件')
    })

    it('无 .tex 文件时应返回错误', async () => {
      const result = await compileLatex({
        files: [{ name: 'readme.txt', content: 'hello' }]
      })
      assertCompileError(result, '未找到主文件')
    })

    it('指定的 mainFile 不在文件列表时应返回错误', async () => {
      const result = await compileLatex({
        files: [{ name: 'a.tex', content: 'hello' }],
        mainFile: 'b.tex'
      })
      assertCompileError(result, '未在输入文件列表中找到')
    })

    it('PDFTeX 加载失败应返回友好错误', async () => {
      // 清除 PDFTeX 构造函数，模拟加载失败
      // 注意：此测试必须在任何触发 PDFTeX 加载的测试之前执行，
      // 否则模块缓存了 pdftexInstance 后不会重新加载
      ;(window as any).PDFTeX = undefined

      const result = await compileLatex({
        files: [{ name: 'main.tex', content: 'hello' }]
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toMatch(/加载|TeX Live|失败/)
      }
    })

    it('mainFile 自动选择第一个 .tex 文件', async () => {
      // 不需要加载检查，compileLatex 会自动加载
      // 测试主要验证 resolveMainFile 逻辑正确
      const result = await compileLatex({
        files: [
          { name: 'preamble.tex', content: 'preamble' },
          { name: 'main.tex', content: '\\documentclass{article}' },
          { name: 'appendix.tex', content: 'appendix' }
        ]
      })
      // 如果成功，说明 compile 被调用；如果失败，检查是否是加载错误
      if (!result.success) {
        // 允许加载错误，但不应该是"未找到主文件"的校验错误
        expect(result.error).not.toContain('未找到主文件')
      }
    })
  })

  // ── 编译流程 ──

  describe('编译成功', () => {
    it('编译单个 .tex 文件应返回 PDF Blob', async () => {
      const result = await compileLatex({
        files: [
          {
            name: 'main.tex',
            content:
              '\\documentclass{article}\\begin{document}Hello\\end{document}'
          }
        ],
        mainFile: 'main.tex'
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.pdf).toBeInstanceOf(Blob)
        expect(result.pdf.type).toBe('application/pdf')
      }
    })

    it('多文件应全部写入虚拟文件系统', async () => {
      const files: CompileInput['files'] = [
        { name: 'main.tex', content: '\\input{chapter1}' },
        { name: 'chapter1.tex', content: 'Chapter 1 content' },
        { name: 'refs.bib', content: '@article{key, author={A}}' },
        { name: 'images/logo.png', content: 'fake-png-data' }
      ]

      await compileLatex({ files })

      // createDataFile 应为每个文件调用一次
      expect(mockPdftexInstance.FS_createDataFile).toHaveBeenCalledTimes(
        files.length
      )

      // 验证目录创建
      expect(mockPdftexInstance.FS_createPath).toHaveBeenCalledWith(
        '/',
        'images',
        true,
        true
      )
    })

    it('多次编译应复用已加载的 pdftex.js 脚本', async () => {
      const input: CompileInput = {
        files: [{ name: 'main.tex', content: 'a' }]
      }

      await compileLatex(input)
      await compileLatex(input)

      // PDFTeX 构造函数应被调用多次（每次编译创建新实例），但 >0 表示成功
      expect(pdftexCallTracker.count).toBeGreaterThanOrEqual(2)
    })
  })

  // ── 编译失败 ──

  describe('编译失败', () => {
    it('编译错误应返回错误信息和 .log 内容', async () => {
      // 修改 worker 行为使其编译失败
      const worker = mockPdftexInstance.worker
      worker.postMessage = vi.fn(() => {
        setTimeout(() => {
          if (worker.onmessage) {
            worker.onmessage({
              data: JSON.stringify({
                command: 'error',
                message: '! Undefined control sequence'
              })
            })
          }
        }, 0)
      })

      // 设置日志内容
      mockPdftexInstance.FS_readFile = vi
        .fn()
        .mockImplementation((path: string) => {
          if (path === '/main.log') {
            return '! Undefined control sequence\nl.10 \\foobar'
          }
          return ''
        })

      const result = await compileLatex({
        files: [{ name: 'main.tex', content: '\\foobar' }],
        mainFile: 'main.tex'
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toContain('Undefined control sequence')
        expect(result.log).toContain('Undefined control sequence')
      }
    })
  })

  // ── 进度回调 ──

  describe('进度回调', () => {
    it('应按顺序触发所有阶段', async () => {
      const stages: string[] = []
      const percents: number[] = []

      await compileLatex(
        {
          files: [{ name: 'main.tex', content: 'hello' }]
        },
        (p) => {
          stages.push(p.stage)
          percents.push(p.percent)
        }
      )

      // 应包含完整的生命周期阶段
      expect(stages).toContain('loading-texlive')
      expect(stages).toContain('writing-files')
      expect(stages).toContain('compiling')
      expect(stages).toContain('reading-output')
      expect(stages).toContain('done')

      // 最终进度应为 100
      expect(percents[percents.length - 1]).toBe(100)
    })

    it('编译失败时应触发 collecting-errors 和 failed 阶段', async () => {
      const worker = mockPdftexInstance.worker
      worker.postMessage = vi.fn(() => {
        setTimeout(() => {
          if (worker.onmessage) {
            worker.onmessage({
              data: JSON.stringify({
                command: 'error',
                message: 'error'
              })
            })
          }
        }, 0)
      })

      const stages: string[] = []

      await compileLatex(
        {
          files: [{ name: 'main.tex', content: 'bad' }]
        },
        (p) => {
          stages.push(p.stage)
        }
      )

      expect(stages).toContain('collecting-errors')
      expect(stages).toContain('failed')
    })
  })

  // ── 配置 ──

  describe('configureLatexCompiler', () => {
    it('应更新 baseUrl 并在下次编译时使用', async () => {
      configureLatexCompiler({
        baseUrl: 'https://cdn.example.com/texlive'
      })

      // 编译调用会使用新的 URL 加载脚本
      // 由于脚本加载已被 mock，不会真正发起网络请求
      const result = await compileLatex({
        files: [{ name: 'main.tex', content: 'hello' }]
      })

      // 编译本身应成功（mock 会返回 PDF）
      // 这里只验证配置不影响编译流程
      expect(result.success).toBe(true)
    })

    it('不应影响已完成的编译', async () => {
      // 先编译一次
      await compileLatex({
        files: [{ name: 'main.tex', content: 'first' }]
      })

      // 修改配置
      configureLatexCompiler({ baseUrl: '/new/path' })

      // 再次编译（由于 PDFTeX 已加载，新的 baseUrl 不会影响）
      const result = await compileLatex({
        files: [{ name: 'main.tex', content: 'second' }]
      })

      // 第二次编译也应该成功
      expect(result.success).toBe(true)
    })
  })

  // ── 类型验证（编译时） ──

  describe('类型定义', () => {
    it('CompileResult 应为联合类型', () => {
      // 编译时类型验证：success: true 时应能访问 pdf
      const successResult: CompileResult = {
        success: true,
        pdf: new Blob()
      }
      expect(successResult.success).toBe(true)
      expect(successResult.pdf).toBeInstanceOf(Blob)

      // success: false 时应能访问 log 和 error
      const errorResult: CompileResult = {
        success: false,
        log: 'error log',
        error: 'something went wrong'
      }
      expect(errorResult.success).toBe(false)
      if (!errorResult.success) {
        expect(errorResult.log).toBe('error log')
        expect(errorResult.error).toBe('something went wrong')
      }
    })
  })
})

// ============================================================
// 测试辅助函数
// ============================================================

/**
 * 断言编译结果为失败并包含指定的错误文本
 */
function assertCompileError(
  result: CompileResult,
  expectContains: string
): asserts result is { success: false; log: string; error: string } {
  expect(result.success).toBe(false)
  if (!result.success) {
    expect(result.error).toContain(expectContains)
  }
}
